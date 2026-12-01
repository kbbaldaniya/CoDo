import { equalTo, orderByChild, query, ref, increment } from 'firebase/database';
import { db } from '../firebase/app';
import {
  ApiError,
  cachedRead,
  entries,
  newId,
  paginate,
  read,
  registerOperation,
  requireUid,
  sendOrQueue,
  write,
} from './client';
import { useAuthStore } from '../store/authStore';
import { addCommentToTask, addTaskToList, patchTaskEverywhere } from '../offline/patches';
import type {
  Activity,
  Comment,
  ReactionSummary,
  Task,
  TaskFilters,
  TaskList,
  TaskPriority,
  TaskStatus,
} from '../types/api';
import type { ActivityRec, CommentRec, ListRec, MemberRec, TaskRec } from '../firebase/model';
import {
  knownGroupOfList,
  loadBundle,
  loadMyBundles,
  mapList,
  mapTask,
  readGroup,
  readList,
  readMembers,
  readTask,
  readTasks,
  requireAdmin,
  sortTasks,
  taskContextFor,
  type GroupBundle,
} from '../firebase/groupData';
import { activityWrite, mapActivity } from '../firebase/activity';
import { displayName, fromIso, loadProfiles, summaryOf, toIso } from '../firebase/people';
import { extractMentions, notify } from '../firebase/notify';
import { uploadImage } from '../utils/upload';

/* --------------------------------- helpers --------------------------------- */

/** The signed-in user, as shown on things they create offline. */
function meSummary() {
  const user = useAuthStore.getState().user;
  return user
    ? { id: user.id, name: user.name, profileImage: user.profileImage, initials: user.initials }
    : null;
}

function myName(): string {
  return useAuthStore.getState().user?.name ?? 'Someone';
}

function viewer() {
  const user = useAuthStore.getState().user;
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

async function mapOne(taskId: string, task: TaskRec): Promise<Task> {
  return mapTask(taskId, task, await taskContextFor(await loadBundle(task.groupId)));
}

function assertAssignee(members: Record<string, MemberRec>, assignee: string | null | undefined) {
  if (assignee && !members[assignee]) {
    throw ApiError.badRequest('You can only assign items to members of this group', 'VALIDATION_ERROR', 'assignedTo');
  }
}

function applyFilters(tasks: Task[], filters: TaskFilters, uid: string): Task[] {
  const search = filters.search?.trim().toLowerCase();
  const assignedTo = filters.assignedTo === 'me' ? uid : filters.assignedTo;
  const createdBy = filters.createdBy === 'me' ? uid : filters.createdBy;
  const filtered = tasks.filter((task) => {
    if (filters.status?.length && !filters.status.includes(task.status)) return false;
    if (filters.priority?.length && !filters.priority.includes(task.priority)) return false;
    if (assignedTo === 'unassigned' && task.assignedTo) return false;
    if (assignedTo && assignedTo !== 'unassigned' && task.assignedTo?.id !== assignedTo) return false;
    if (createdBy && task.createdBy?.id !== createdBy) return false;
    if (filters.overdue && !task.isOverdue) return false;
    if (
      search &&
      !task.title.toLowerCase().includes(search) &&
      !(task.description ?? '').toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });
  return sortTasks(filtered, filters.sort, filters.order);
}

async function tasksOf(bundles: GroupBundle[]): Promise<Task[]> {
  const mapped = await Promise.all(
    bundles.map(async (bundle) => {
      const ctx = await taskContextFor(bundle);
      return bundle.tasks.map(([id, task]) => mapTask(id, task, ctx));
    }),
  );
  return mapped.flat();
}

/* ---------------------------------- lists ---------------------------------- */

export function listLists(groupId: string, page = 1, limit = 50) {
  return cachedRead(`/groups/${groupId}/lists`, { page, limit }, async () => {
    const bundle = await loadBundle(groupId);
    const profiles = await loadProfiles(bundle.lists.map(([, list]) => list.createdBy));
    const lists = bundle.lists
      .map(([id, list]) => mapList(id, list, bundle.tasks, profiles))
      .sort((a, b) => a.position - b.position || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
    return paginate(lists, page, limit);
  });
}

export async function createList(
  groupId: string,
  payload: { title: string; description?: string | null; color?: string },
): Promise<{ list: TaskList }> {
  const uid = requireUid();
  const bundle = await loadBundle(groupId);
  if (!bundle.members[uid]) throw ApiError.notFound('Group not found');
  const listId = newId('lists');
  const now = Date.now();
  const list: ListRec = {
    groupId,
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    color: payload.color ?? '#6366F1',
    position: bundle.lists.length,
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  };
  await write({
    [`lists/${listId}`]: list,
    [`groups/${groupId}/updatedAt`]: now,
    ...activityWrite(groupId, { actorId: uid, action: 'list_created', listId, newValue: list.title }),
  });
  const profiles = await loadProfiles([uid]);
  return { list: mapList(listId, list, [], profiles) };
}

export function getList(listId: string): Promise<{ list: TaskList }> {
  return cachedRead(`/lists/${listId}`, undefined, async () => {
    const list = await readList(listId);
    const [tasks, profiles] = await Promise.all([readTasks(list.groupId), loadProfiles([list.createdBy])]);
    return { list: mapList(listId, list, tasks, profiles) };
  });
}

/** Deletes the list and its items. Group admins only. */
export async function deleteList(listId: string): Promise<{ message: string }> {
  const uid = requireUid();
  const list = await readList(listId);
  const [members, tasks] = await Promise.all([readMembers(list.groupId), readTasks(list.groupId)]);
  requireAdmin(members, uid);
  const updates: Record<string, unknown> = { [`lists/${listId}`]: null };
  for (const [taskId, task] of tasks) {
    if (task.listId !== listId) continue;
    updates[`tasks/${taskId}`] = null;
    updates[`comments/${taskId}`] = null;
    updates[`reactions/${taskId}`] = null;
  }
  await write({
    ...updates,
    ...activityWrite(list.groupId, { actorId: uid, action: 'list_deleted', listId, oldValue: list.title }),
  });
  return { message: 'List deleted' };
}

/* ---------------------------------- tasks ---------------------------------- */

/** Flattens filters into a stable cache key. */
export function toQueryParams(
  filters: TaskFilters,
  page: number,
  limit: number,
): Record<string, unknown> {
  const params: Record<string, unknown> = { page, limit };
  if (filters.status?.length) params.status = filters.status.join(',');
  if (filters.priority?.length) params.priority = filters.priority.join(',');
  if (filters.assignedTo !== undefined) params.assignedTo = filters.assignedTo;
  if (filters.createdBy !== undefined) params.createdBy = filters.createdBy;
  if (filters.overdue) params.overdue = true;
  if (filters.search) params.search = filters.search;
  if (filters.sort) params.sort = filters.sort;
  if (filters.order) params.order = filters.order;
  return params;
}

export function listTasksInList(listId: string, filters: TaskFilters, page = 1, limit = 20) {
  return cachedRead(`/lists/${listId}/tasks`, toQueryParams(filters, page, limit), async () => {
    const list = await readList(listId);
    const all = await tasksOf([await loadBundle(list.groupId)]);
    const own = all.filter((task) => task.listId === listId);
    return paginate(applyFilters(own, filters, requireUid()), page, limit);
  });
}

export function listTasksInGroup(groupId: string, filters: TaskFilters, page = 1, limit = 20) {
  return cachedRead(`/groups/${groupId}/tasks`, toQueryParams(filters, page, limit), async () => {
    const all = await tasksOf([await loadBundle(groupId)]);
    return paginate(applyFilters(all, filters, requireUid()), page, limit);
  });
}

/** Defaults to the items assigned to you; `createdBy: 'me'` shows what you added. */
export function listMyTasks(filters: TaskFilters, page = 1, limit = 20) {
  return cachedRead('/users/me/tasks', toQueryParams(filters, page, limit), async () => {
    const all = await tasksOf(await loadMyBundles());
    const effective: TaskFilters =
      filters.assignedTo === undefined && filters.createdBy === undefined
        ? { ...filters, assignedTo: 'me' }
        : filters;
    return paginate(applyFilters(all, effective, requireUid()), page, limit);
  });
}

export interface TaskInput {
  title: string;
  description?: string | null;
  assignedTo?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  quantity?: string | null;
}

function assignmentNotice(
  task: Pick<TaskRec, 'title'>,
  groupId: string,
  groupTitle: string,
  taskId: string,
  assignee: string,
  reassigned: boolean,
  actorId: string,
) {
  return {
    userIds: [assignee],
    actorId,
    type: reassigned ? ('task_reassigned' as const) : ('task_assigned' as const),
    title: reassigned ? 'A task was reassigned to you' : 'New task assigned to you',
    message: `${myName()} assigned "${task.title}" to you in ${groupTitle}.`,
    pushMessage: `${myName()} assigned you a task in ${groupTitle}.`,
    groupId,
    groupTitle,
    taskId,
  };
}

registerOperation(
  'task.create',
  async (taskId: string, listId: string, payload: TaskInput): Promise<{ task: Task }> => {
    const uid = requireUid();
    // A replay of a create that already reached the database: keep what is there.
    const existing = await read<TaskRec>(`tasks/${taskId}`).catch(() => null);
    if (existing) return { task: await mapOne(taskId, existing) };
    const list = await readList(listId);
    const groupId = list.groupId;
    const [group, members] = await Promise.all([readGroup(groupId), readMembers(groupId)]);
    if (!members[uid]) throw ApiError.notFound('Group not found');
    assertAssignee(members, payload.assignedTo);

    const now = Date.now();
    const task: TaskRec = {
      groupId,
      listId,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      status: 'pending',
      priority: payload.priority ?? 'medium',
      dueDate: fromIso(payload.dueDate),
      quantity: payload.quantity?.trim() || null,
      createdBy: uid,
      assignedTo: payload.assignedTo ?? null,
      assignedBy: payload.assignedTo ? uid : null,
      assignedAt: payload.assignedTo ? now : null,
      commentCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const common = { actorId: uid, taskId, taskTitle: task.title, listId };
    const assigneeName = payload.assignedTo
      ? displayName((await loadProfiles([payload.assignedTo])).get(payload.assignedTo))
      : null;
    await write({
      [`tasks/${taskId}`]: task,
      [`groups/${groupId}/updatedAt`]: now,
      ...activityWrite(groupId, { ...common, action: 'task_created' }),
      ...(payload.assignedTo
        ? activityWrite(groupId, { ...common, action: 'task_assigned', newValue: assigneeName })
        : {}),
    });
    if (payload.assignedTo) {
      void notify(
        assignmentNotice(task, groupId, group.title, taskId, payload.assignedTo, false, uid),
        members,
      );
    }
    return { task: await mapOne(taskId, task) };
  },
);

/** Works offline: the task shows in its list straight away and syncs later. */
export function createTask(listId: string, payload: TaskInput): Promise<{ task: Task }> {
  const taskId = newId('tasks');
  const now = new Date().toISOString();
  const draft: Task = {
    id: taskId,
    listId,
    listTitle: null,
    groupId: knownGroupOfList(listId) ?? '',
    groupTitle: null,
    groupColor: null,
    title: payload.title,
    description: payload.description ?? null,
    status: 'pending',
    priority: payload.priority ?? 'medium',
    dueDate: payload.dueDate ?? null,
    isOverdue: false,
    quantity: payload.quantity ?? null,
    createdBy: meSummary(),
    assignedTo: null,
    assignedBy: null,
    assignedAt: null,
    completedAt: null,
    completionNote: null,
    completionPhoto: null,
    commentCount: 0,
    createdAt: now,
    updatedAt: now,
    unsynced: true,
  };
  return sendOrQueue({
    op: 'task.create',
    args: [taskId, listId, payload],
    label: `Add "${payload.title}"`,
    optimistic: () => ({ task: draft }),
    applyLocally: () => addTaskToList(listId, draft),
  });
}

export function getTask(
  taskId: string,
): Promise<{ task: Task; activity: Activity[]; reactions?: ReactionSummary[] }> {
  return cachedRead(`/tasks/${taskId}`, undefined, async () => {
    const task = await readTask(taskId);
    const [mapped, rows, reactions] = await Promise.all([
      mapOne(taskId, task),
      read<Record<string, ActivityRec>>(
        query(ref(db, `activity/${task.groupId}`), orderByChild('taskId'), equalTo(taskId)),
      ),
      reactionsFor(taskId),
    ]);
    const list = entries(rows)
      .sort(([, a], [, b]) => b.createdAt - a.createdAt)
      .slice(0, 50);
    const profiles = await loadProfiles(list.map(([, row]) => row.actorId));
    return {
      task: mapped,
      activity: list.map(([id, row]) =>
        mapActivity(id, task.groupId, mapped.groupTitle, row, profiles, viewer()),
      ),
      reactions,
    };
  });
}

/** Builds the writes and notifications for a change of assignee. */
async function assignmentChange(
  taskId: string,
  before: TaskRec,
  assignedTo: string | null,
  members: Record<string, MemberRec>,
  uid: string,
): Promise<{ updates: Record<string, unknown>; after: () => void }> {
  const previous = before.assignedTo ?? null;
  if (previous === assignedTo) return { updates: {}, after: () => undefined };
  assertAssignee(members, assignedTo);
  const now = Date.now();
  const common = { actorId: uid, taskId, taskTitle: before.title, listId: before.listId };
  const updates: Record<string, unknown> = {
    [`tasks/${taskId}/assignedTo`]: assignedTo,
    [`tasks/${taskId}/assignedBy`]: assignedTo ? uid : null,
    [`tasks/${taskId}/assignedAt`]: assignedTo ? now : null,
  };
  if (!assignedTo) {
    Object.assign(updates, activityWrite(before.groupId, { ...common, action: 'task_unassigned' }));
    return { updates, after: () => undefined };
  }
  const name = displayName((await loadProfiles([assignedTo])).get(assignedTo));
  Object.assign(
    updates,
    activityWrite(before.groupId, {
      ...common,
      action: 'task_assigned',
      oldValue: previous,
      newValue: name,
    }),
  );
  const group = await readGroup(before.groupId);
  return {
    updates,
    after: () =>
      void notify(
        assignmentNotice(before, before.groupId, group.title, taskId, assignedTo, Boolean(previous), uid),
        members,
      ),
  };
}

export async function updateTask(
  taskId: string,
  payload: Partial<TaskInput> & { listId?: string },
): Promise<{ task: Task }> {
  const uid = requireUid();
  const before = await readTask(taskId);
  const members = await readMembers(before.groupId);
  if (!members[uid]) throw ApiError.notFound('Item not found');

  if (payload.listId !== undefined && payload.listId !== before.listId) {
    const target = await readList(payload.listId).catch(() => null);
    if (!target || target.groupId !== before.groupId) {
      throw ApiError.badRequest('You can only move an item to a list in the same group');
    }
  }

  const now = Date.now();
  const updates: Record<string, unknown> = { [`tasks/${taskId}/updatedAt`]: now };
  const set = (field: keyof TaskRec, value: unknown) => {
    updates[`tasks/${taskId}/${field}`] = value;
  };
  if (payload.title !== undefined) set('title', payload.title.trim());
  if (payload.description !== undefined) set('description', payload.description?.trim() || null);
  if (payload.priority !== undefined) set('priority', payload.priority);
  if (payload.quantity !== undefined) set('quantity', payload.quantity?.trim() || null);
  if (payload.listId !== undefined) set('listId', payload.listId);
  const newDue = payload.dueDate !== undefined ? fromIso(payload.dueDate) : undefined;
  if (newDue !== undefined) set('dueDate', newDue);

  // One audit row per meaningful change (§5 LI-13).
  const title = payload.title?.trim() ?? before.title;
  const common = { actorId: uid, taskId, taskTitle: title, listId: before.listId };
  const audit: Record<string, unknown> = {};
  if (payload.title !== undefined && payload.title.trim() !== before.title) {
    Object.assign(audit, activityWrite(before.groupId, { ...common, action: 'task_updated', oldValue: before.title, newValue: title }));
  }
  if (payload.priority !== undefined && payload.priority !== before.priority) {
    Object.assign(audit, activityWrite(before.groupId, { ...common, action: 'task_priority_changed', oldValue: before.priority, newValue: payload.priority }));
  }
  if (newDue !== undefined && newDue !== (before.dueDate ?? null)) {
    Object.assign(audit, activityWrite(before.groupId, { ...common, action: 'task_due_date_changed', oldValue: toIso(before.dueDate), newValue: toIso(newDue) }));
  }

  const assignment =
    payload.assignedTo !== undefined
      ? await assignmentChange(taskId, { ...before, title }, payload.assignedTo, members, uid)
      : { updates: {}, after: () => undefined };

  if (Object.keys(audit).length === 0 && Object.keys(assignment.updates).length === 0) {
    Object.assign(audit, activityWrite(before.groupId, { ...common, action: 'task_updated', newValue: title }));
  }
  await write({ ...updates, ...audit, ...assignment.updates });
  assignment.after();
  return { task: await mapOne(taskId, await readTask(taskId)) };
}

export async function assignTask(taskId: string, assignedTo: string | null): Promise<{ task: Task }> {
  const uid = requireUid();
  const before = await readTask(taskId);
  const members = await readMembers(before.groupId);
  if (!members[uid]) throw ApiError.notFound('Item not found');
  const change = await assignmentChange(taskId, before, assignedTo, members, uid);
  if (Object.keys(change.updates).length > 0) {
    await write({ ...change.updates, [`tasks/${taskId}/updatedAt`]: Date.now() });
    change.after();
  }
  return { task: await mapOne(taskId, await readTask(taskId)) };
}

registerOperation(
  'task.status',
  async (
    taskId: string,
    status: TaskStatus,
    completionNote: string | null,
    completionPhoto: string | null | undefined,
  ): Promise<{ task: Task }> => {
    const uid = requireUid();
    const before = await readTask(taskId);
    const now = Date.now();

    if (before.status === status) {
      // A photo can still be added to an item that is already done.
      if (status === 'completed' && completionPhoto !== undefined) {
        await write({ [`tasks/${taskId}/completionPhoto`]: completionPhoto });
      }
      return { task: await mapOne(taskId, await readTask(taskId)) };
    }

    const done = status === 'completed';
    await write({
      [`tasks/${taskId}/status`]: status,
      [`tasks/${taskId}/updatedAt`]: now,
      [`tasks/${taskId}/completedAt`]: done ? now : null,
      [`tasks/${taskId}/completedBy`]: done ? uid : null,
      [`tasks/${taskId}/completionNote`]: done ? (completionNote?.trim() || null) : null,
      [`tasks/${taskId}/completionPhoto`]: done ? (completionPhoto ?? before.completionPhoto ?? null) : null,
      [`groups/${before.groupId}/updatedAt`]: now,
      ...activityWrite(before.groupId, {
        actorId: uid,
        action: 'task_status_changed',
        taskId,
        taskTitle: before.title,
        listId: before.listId,
        oldValue: before.status,
        newValue: status,
      }),
    });

    // §7 NT-04: the creator and the assignee hear it is done - not the whole group.
    if (done) {
      const group = await readGroup(before.groupId);
      void notify({
        userIds: [before.createdBy, before.assignedTo],
        actorId: uid,
        type: 'task_completed',
        title: 'Task completed',
        message: `${myName()} completed "${before.title}" in ${group.title}.`,
        groupId: before.groupId,
        groupTitle: group.title,
        taskId,
      });
    }
    return { task: await mapOne(taskId, await readTask(taskId)) };
  },
);

/**
 * Works offline: the task shows as completed straight away and syncs later.
 * `completionPhoto` is the URL returned by uploadTaskPhoto.
 */
export function updateTaskStatus(
  taskId: string,
  status: TaskStatus,
  completionNote?: string | null,
  completionPhoto?: string | null,
  title = 'task',
): Promise<{ task: Task }> {
  const changes: Partial<Task> = {
    status,
    completedAt: status === 'completed' ? new Date().toISOString() : null,
    completionNote: status === 'completed' ? (completionNote ?? null) : null,
    ...(completionPhoto !== undefined ? { completionPhoto } : {}),
  };
  return sendOrQueue({
    op: 'task.status',
    args: [taskId, status, completionNote ?? null, completionPhoto],
    label: status === 'completed' ? `Complete "${title}"` : `Update "${title}"`,
    optimistic: () => ({ task: { id: taskId, ...changes } as Task }),
    applyLocally: () => patchTaskEverywhere(taskId, changes),
  });
}

/** The creator or a group admin may delete an item (§5 LI-07). */
export async function deleteTask(taskId: string): Promise<{ message: string }> {
  const uid = requireUid();
  const before = await readTask(taskId);
  const members = await readMembers(before.groupId);
  if (before.createdBy !== uid && members[uid]?.role !== 'admin') {
    throw ApiError.forbidden('Only the person who added this item, or a group admin, can delete it');
  }
  await write({
    [`tasks/${taskId}`]: null,
    [`comments/${taskId}`]: null,
    [`reactions/${taskId}`]: null,
    ...activityWrite(before.groupId, {
      actorId: uid,
      action: 'task_deleted',
      taskTitle: before.title,
      listId: before.listId,
      oldValue: before.title,
    }),
  });
  return { message: 'Item deleted' };
}

/* --------------------------------- comments -------------------------------- */

export function listComments(taskId: string, page = 1, limit = 50) {
  return cachedRead(`/tasks/${taskId}/comments`, { page, limit }, async () => {
    const rows = entries(await read<Record<string, CommentRec>>(`comments/${taskId}`)).sort(
      ([, a], [, b]) => a.createdAt - b.createdAt,
    );
    const profiles = await loadProfiles(rows.map(([, row]) => row.userId));
    const items: Comment[] = rows.map(([id, row]) => ({
      id,
      taskId,
      comment: row.comment,
      author: summaryOf(row.userId, profiles),
      createdAt: toIso(row.createdAt),
    }));
    return paginate(items, page, limit);
  });
}

registerOperation(
  'comment.add',
  async (taskId: string, commentId: string, text: string): Promise<{ comment: Comment }> => {
    const uid = requireUid();
    const task = await readTask(taskId);
    const already = await read<CommentRec>(`comments/${taskId}/${commentId}`).catch(() => null);
    if (already) {
      return {
        comment: {
          id: commentId,
          taskId,
          comment: already.comment,
          author: summaryOf(already.userId, await loadProfiles([already.userId])),
          createdAt: toIso(already.createdAt),
        },
      };
    }
    const comment = text.trim();
    if (!comment) throw ApiError.badRequest('Write a comment first', 'VALIDATION_ERROR', 'comment');
    const record: CommentRec = { userId: uid, comment, createdAt: Date.now() };
    await write({
      [`comments/${taskId}/${commentId}`]: record,
      [`tasks/${taskId}/commentCount`]: increment(1),
      ...activityWrite(task.groupId, {
        actorId: uid,
        action: 'comment_added',
        taskId,
        taskTitle: task.title,
        listId: task.listId,
        newValue: comment.slice(0, 200),
      }),
    });

    const [group, members] = await Promise.all([readGroup(task.groupId), readMembers(task.groupId)]);
    // §7 NT-05: mentioned members are told; the rest of the group is not.
    const names = extractMentions(comment);
    if (names.length > 0) {
      const profiles = await loadProfiles(Object.keys(members));
      const mentioned = Object.keys(members).filter((id) => {
        const name = displayName(profiles.get(id)).toLowerCase();
        return names.includes(name) || names.includes(name.split(' ')[0] ?? '');
      });
      void notify(
        {
          userIds: mentioned,
          actorId: uid,
          type: 'comment_mention',
          title: 'You were mentioned',
          message: `${myName()} mentioned you on "${task.title}".`,
          pushMessage: `${myName()} mentioned you in a comment.`,
          groupId: task.groupId,
          groupTitle: group.title,
          taskId,
        },
        members,
      );
    }
    // The creator and assignee follow the conversation (off by default).
    void notify(
      {
        userIds: [task.createdBy, task.assignedTo],
        actorId: uid,
        type: 'comment_added',
        title: 'New comment',
        message: `${myName()} commented on "${task.title}".`,
        groupId: task.groupId,
        groupTitle: group.title,
        taskId,
      },
      members,
    );
    return {
      comment: {
        id: commentId,
        taskId,
        comment,
        author: summaryOf(uid, await loadProfiles([uid])),
        createdAt: toIso(record.createdAt),
      },
    };
  },
);

/** Works offline: the comment shows straight away and is posted later. */
export function addComment(taskId: string, comment: string): Promise<{ comment: Comment }> {
  const commentId = newId(`comments/${taskId}`);
  const draft: Comment = {
    id: commentId,
    taskId,
    comment,
    author: meSummary(),
    createdAt: new Date().toISOString(),
  };
  return sendOrQueue({
    op: 'comment.add',
    args: [taskId, commentId, comment],
    label: 'Post a comment',
    optimistic: () => ({ comment: draft }),
    applyLocally: () => addCommentToTask(taskId, draft),
  });
}

/* ----------------------------- completion photo ---------------------------- */

/** Uploads a (resized) JPEG; returns the URL to pass to updateTaskStatus. */
export async function uploadTaskPhoto(taskId: string, base64Jpeg: string): Promise<{ path: string }> {
  void taskId;
  return { path: await uploadImage(base64Jpeg, 'tasks') };
}

/* --------------------------------- reactions ------------------------------- */

export const REACTIONS = ['👏', '❤️', '🎉', '🙏', '😂', '👍'] as const;

async function reactionsFor(taskId: string): Promise<ReactionSummary[]> {
  const uid = requireUid();
  const byUser = await read<Record<string, Record<string, boolean>>>(`reactions/${taskId}`);
  const people = entries(byUser);
  const profiles = await loadProfiles(people.map(([id]) => id));
  const summary = new Map<string, ReactionSummary>();
  for (const [userId, emojis] of people) {
    for (const [emoji] of entries(emojis)) {
      const entry = summary.get(emoji) ?? { emoji, count: 0, mine: false, names: [] };
      entry.count += 1;
      entry.mine ||= userId === uid;
      entry.names.push(userId === uid ? 'You' : displayName(profiles.get(userId)));
      summary.set(emoji, entry);
    }
  }
  return [...summary.values()].sort(
    (a, b) => REACTIONS.indexOf(a.emoji as never) - REACTIONS.indexOf(b.emoji as never),
  );
}

/** The summary as it will look after toggling one emoji (shown while offline). */
export function toggleLocally(
  current: ReactionSummary[],
  emoji: string,
  add: boolean,
  myDisplayName: string,
): ReactionSummary[] {
  const next = current.map((r) => ({ ...r, names: [...r.names] }));
  const existing = next.find((r) => r.emoji === emoji);
  if (add) {
    if (existing && !existing.mine) {
      existing.count += 1;
      existing.mine = true;
      existing.names.push(myDisplayName);
    } else if (!existing) {
      next.push({ emoji, count: 1, mine: true, names: [myDisplayName] });
    }
  } else if (existing?.mine) {
    existing.count -= 1;
    existing.mine = false;
    existing.names = existing.names.filter((name) => name !== myDisplayName);
  }
  return next
    .filter((r) => r.count > 0)
    .sort((a, b) => REACTIONS.indexOf(a.emoji as never) - REACTIONS.indexOf(b.emoji as never));
}

registerOperation(
  'reaction.set',
  async (taskId: string, emoji: string, add: boolean): Promise<{ reactions: ReactionSummary[] }> => {
    const uid = requireUid();
    if (!REACTIONS.includes(emoji as never)) throw ApiError.badRequest('Unknown reaction');
    const task = await readTask(taskId);
    await write({ [`reactions/${taskId}/${uid}/${emoji}`]: add ? true : null });
    if (add) {
      const group = await readGroup(task.groupId);
      void notify({
        userIds: [task.createdBy],
        actorId: uid,
        type: 'task_reaction',
        title: 'New reaction',
        message: `${myName()} reacted ${emoji} to "${task.title}".`,
        groupId: task.groupId,
        groupTitle: group.title,
        taskId,
      });
    }
    return { reactions: await reactionsFor(taskId) };
  },
);

/** Works offline: the reaction shows straight away and syncs later. */
export function setReaction(
  taskId: string,
  emoji: string,
  add: boolean,
  current: ReactionSummary[],
): Promise<{ reactions: ReactionSummary[] }> {
  const next = toggleLocally(current, emoji, add, 'You');
  return sendOrQueue({
    op: 'reaction.set',
    args: [taskId, emoji, add],
    label: `React ${emoji}`,
    optimistic: () => ({ reactions: next }),
  });
}
