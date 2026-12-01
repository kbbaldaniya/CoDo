import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { ApiError, entries, read, requireUid } from '../api/client';
import { db } from './app';
import type {
  Group,
  GroupStats,
  Member,
  Task,
  TaskList,
  TaskPriority,
  TaskStatus,
} from '../types/api';
import type { GroupRec, ListRec, MemberRec, ProfileRec, TaskRec } from './model';
import { loadProfiles, initialsOf, displayName, presenceOf, summaryOf, toIso } from './people';

/**
 * Reading a group means reading a few small nodes: the group, its members,
 * its lists and its tasks. Everything the screens show (counts, progress,
 * charts) is worked out from those on the phone.
 */

export interface GroupBundle {
  id: string;
  group: GroupRec;
  members: Record<string, MemberRec>;
  lists: [string, ListRec][];
  tasks: [string, TaskRec][];
}

/** Lists and tasks remember their group, so a later call with only an id is quick. */
const listGroup = new Map<string, string>();
const taskGroup = new Map<string, string>();

export function rememberList(listId: string, groupId: string): void {
  listGroup.set(listId, groupId);
}
export function rememberTask(taskId: string, groupId: string): void {
  taskGroup.set(taskId, groupId);
}
export function knownGroupOfList(listId: string): string | undefined {
  return listGroup.get(listId);
}

export async function myGroupIds(): Promise<string[]> {
  const uid = requireUid();
  const map = await read<Record<string, boolean>>(`userGroups/${uid}`);
  return entries(map).map(([id]) => id);
}

export async function readGroup(groupId: string): Promise<GroupRec> {
  try {
    const group = await read<GroupRec>(`groups/${groupId}`);
    if (group) return group;
  } catch (err) {
    // Non-members are refused; to them the group simply does not exist (§4 GR-12).
    if (!(err instanceof ApiError) || err.status !== 403) throw err;
  }
  throw ApiError.notFound('Group not found');
}

export async function readMembers(groupId: string): Promise<Record<string, MemberRec>> {
  return (await read<Record<string, MemberRec>>(`members/${groupId}`)) ?? {};
}

export async function readLists(groupId: string): Promise<[string, ListRec][]> {
  const map = await read<Record<string, ListRec>>(
    query(ref(db, 'lists'), orderByChild('groupId'), equalTo(groupId)),
  );
  const rows = entries(map);
  for (const [id] of rows) rememberList(id, groupId);
  return rows;
}

export async function readTasks(groupId: string): Promise<[string, TaskRec][]> {
  const map = await read<Record<string, TaskRec>>(
    query(ref(db, 'tasks'), orderByChild('groupId'), equalTo(groupId)),
  );
  const rows = entries(map);
  for (const [id] of rows) rememberTask(id, groupId);
  return rows;
}

export async function loadBundle(groupId: string): Promise<GroupBundle> {
  const [group, members, lists, tasks] = await Promise.all([
    readGroup(groupId),
    readMembers(groupId),
    readLists(groupId),
    readTasks(groupId),
  ]);
  return { id: groupId, group, members, lists, tasks };
}

/** Every group the signed-in person belongs to (groups that fail to load are skipped). */
export async function loadMyBundles(): Promise<GroupBundle[]> {
  const ids = await myGroupIds();
  const results = await Promise.all(
    ids.map((id) =>
      loadBundle(id).catch((err: unknown) => {
        if (err instanceof ApiError && err.isNetworkError) throw err;
        return null;
      }),
    ),
  );
  return results.filter((bundle): bundle is GroupBundle => bundle !== null);
}

export async function readList(listId: string): Promise<ListRec> {
  try {
    const list = await read<ListRec>(`lists/${listId}`);
    if (list) {
      rememberList(listId, list.groupId);
      return list;
    }
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 403) throw err;
  }
  throw ApiError.notFound('List not found');
}

export async function readTask(taskId: string): Promise<TaskRec> {
  try {
    const task = await read<TaskRec>(`tasks/${taskId}`);
    if (task) {
      rememberTask(taskId, task.groupId);
      return task;
    }
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 403) throw err;
  }
  throw ApiError.notFound('Item not found');
}

/** The signed-in person's role in a group, or an error if they are not in it. */
export function myRole(bundle: Pick<GroupBundle, 'members'>, uid = requireUid()) {
  const role = bundle.members[uid]?.role;
  if (!role) throw ApiError.notFound('Group not found');
  return role;
}

export function requireAdmin(members: Record<string, MemberRec>, uid = requireUid()): void {
  if (members[uid]?.role !== 'admin') {
    throw ApiError.forbidden('Only group admins can do this', 'NOT_GROUP_ADMIN');
  }
}

/* --------------------------------- mapping --------------------------------- */

export function isOverdue(task: Pick<TaskRec, 'dueDate' | 'status'>, now = Date.now()): boolean {
  return task.status !== 'completed' && typeof task.dueDate === 'number' && task.dueDate < now;
}

export function statsOf(tasks: TaskRec[]): GroupStats {
  const now = Date.now();
  const stats: GroupStats = { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 };
  for (const task of tasks) {
    stats.total += 1;
    if (task.status === 'pending') stats.pending += 1;
    else if (task.status === 'in_progress') stats.inProgress += 1;
    else if (task.status === 'completed') stats.completed += 1;
    if (isOverdue(task, now)) stats.overdue += 1;
  }
  return stats;
}

export function mapGroup(bundle: GroupBundle, uid = requireUid()): Group {
  const { group } = bundle;
  return {
    id: bundle.id,
    title: group.title,
    description: group.description ?? null,
    image: group.image ?? null,
    color: group.color,
    icon: group.icon,
    createdBy: group.createdBy,
    myRole: bundle.members[uid]?.role ?? null,
    memberCount: Object.keys(bundle.members).length,
    stats: statsOf(bundle.tasks.map(([, task]) => task)),
    createdAt: toIso(group.createdAt),
    updatedAt: toIso(group.updatedAt),
  };
}

export function mapList(
  id: string,
  list: ListRec,
  tasks: [string, TaskRec][],
  profiles: Map<string, ProfileRec | null>,
): TaskList {
  const own = tasks.filter(([, task]) => task.listId === id);
  const completed = own.filter(([, task]) => task.status === 'completed').length;
  return {
    id,
    groupId: list.groupId,
    title: list.title,
    description: list.description ?? null,
    color: list.color,
    position: list.position ?? 0,
    createdBy: list.createdBy,
    creatorName: profiles.has(list.createdBy) ? displayName(profiles.get(list.createdBy)) : null,
    taskCount: own.length,
    completedCount: completed,
    progress: own.length > 0 ? Math.round((completed / own.length) * 100) : 0,
    createdAt: toIso(list.createdAt),
    updatedAt: toIso(list.updatedAt),
  };
}

export interface TaskContext {
  groupTitle: string | null;
  groupColor: string | null;
  listTitles: Map<string, string>;
  profiles: Map<string, ProfileRec | null>;
}

export function mapTask(id: string, task: TaskRec, ctx: TaskContext): Task {
  const assignedBy = task.assignedBy ? summaryOf(task.assignedBy, ctx.profiles) : null;
  return {
    id,
    listId: task.listId,
    listTitle: ctx.listTitles.get(task.listId) ?? null,
    groupId: task.groupId,
    groupTitle: ctx.groupTitle,
    groupColor: ctx.groupColor,
    title: task.title,
    description: task.description ?? null,
    status: task.status,
    priority: task.priority,
    dueDate: toIso(task.dueDate),
    isOverdue: isOverdue(task),
    quantity: task.quantity ?? null,
    createdBy: summaryOf(task.createdBy, ctx.profiles),
    assignedTo: summaryOf(task.assignedTo, ctx.profiles),
    assignedBy: assignedBy ? { id: assignedBy.id, name: assignedBy.name } : null,
    assignedAt: toIso(task.assignedAt),
    completedAt: toIso(task.completedAt),
    completionNote: task.completionNote ?? null,
    completionPhoto: task.completionPhoto ?? null,
    commentCount: task.commentCount ?? 0,
    createdAt: toIso(task.createdAt),
    updatedAt: toIso(task.updatedAt),
  };
}

/** Everything needed to show the tasks of these groups. */
export async function taskContextFor(bundle: GroupBundle): Promise<TaskContext> {
  const people = new Set<string>(Object.keys(bundle.members));
  for (const [, task] of bundle.tasks) {
    people.add(task.createdBy);
    if (task.assignedTo) people.add(task.assignedTo);
    if (task.assignedBy) people.add(task.assignedBy);
  }
  return {
    groupTitle: bundle.group.title,
    groupColor: bundle.group.color,
    listTitles: new Map(bundle.lists.map(([id, list]) => [id, list.title])),
    profiles: await loadProfiles(people),
  };
}

export async function mapMembers(members: Record<string, MemberRec>): Promise<Member[]> {
  const profiles = await loadProfiles(Object.keys(members), true);
  return entries(members)
    .map(([uid, member]): Member => {
      const profile = profiles.get(uid) ?? null;
      const name = displayName(profile);
      return {
        id: uid,
        name,
        email: member.email,
        profileImage: profile?.profileImage ?? null,
        initials: initialsOf(name),
        role: member.role,
        presence: presenceOf(profile?.lastActiveAt),
        lastActiveAt: toIso(profile?.lastActiveAt),
        accountActive: !profile?.deleted,
        joinedAt: toIso(member.joinedAt),
      };
    })
    .sort((a, b) =>
      a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'admin' ? -1 : 1,
    );
}

/* -------------------------------- filtering -------------------------------- */

const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 4, high: 3, medium: 2, low: 1 };
const STATUS_RANK: Record<TaskStatus, number> = { pending: 1, in_progress: 2, completed: 3 };

export function sortTasks(
  tasks: Task[],
  sort: 'created_at' | 'updated_at' | 'due_date' | 'priority' | 'status' | 'title' = 'created_at',
  order: 'asc' | 'desc' = sort === 'due_date' || sort === 'title' ? 'asc' : 'desc',
): Task[] {
  const dir = order === 'asc' ? 1 : -1;
  const time = (iso: string | null) => (iso ? new Date(iso).getTime() : null);
  return [...tasks].sort((a, b) => {
    switch (sort) {
      case 'due_date': {
        const da = time(a.dueDate);
        const dbb = time(b.dueDate);
        if (da === null && dbb === null) return 0;
        if (da === null) return 1; // no due date always last
        if (dbb === null) return -1;
        return (da - dbb) * dir;
      }
      case 'priority':
        return (PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]) * dir;
      case 'status':
        return (STATUS_RANK[a.status] - STATUS_RANK[b.status]) * dir;
      case 'title':
        return a.title.localeCompare(b.title) * dir;
      case 'updated_at':
        return ((time(a.updatedAt) ?? 0) - (time(b.updatedAt) ?? 0)) * dir;
      default:
        return ((time(a.createdAt) ?? 0) - (time(b.createdAt) ?? 0)) * dir;
    }
  });
}
