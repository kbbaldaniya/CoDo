import { equalTo, limitToLast, orderByChild, orderByKey, query, ref } from 'firebase/database';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { auth, db } from '../firebase/app';
import {
  ApiError,
  cachedRead,
  entries,
  newId,
  paginate,
  read,
  requireUid,
  write,
} from './client';
import type {
  Activity,
  Group,
  GroupAnalyticsPayload,
  GroupRole,
  Invitation,
  JoinLink,
  JoinPreview,
  Member,
} from '../types/api';
import type {
  ActivityRec,
  GroupRec,
  InvitationRec,
  JoinCodeRec,
  MemberRec,
  TaskRec,
} from '../firebase/model';
import {
  loadBundle,
  loadMyBundles,
  mapGroup,
  mapMembers,
  readGroup,
  readMembers,
  readTasks,
  requireAdmin,
} from '../firebase/groupData';
import { activityWrite, mapActivity } from '../firebase/activity';
import { displayName, loadProfiles, toIso } from '../firebase/people';
import { notify, prepareNotification, sendPushes } from '../firebase/notify';
import { myMemberExtras } from '../firebase/me';
import { analyticsFor } from '../firebase/analytics';
import { useAuthStore } from '../store/authStore';
import * as authApi from './auth.api';

export interface GroupInput {
  title: string;
  description?: string | null;
  color?: string;
  icon?: string;
  image?: string | null;
}

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const JOIN_CODE_LENGTH = 8;

function myName(): string {
  return useAuthStore.getState().user?.name ?? auth.currentUser?.displayName ?? 'Someone';
}

function myEmail(): string {
  return (auth.currentUser?.email ?? '').toLowerCase();
}

function viewer() {
  const user = useAuthStore.getState().user;
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

/* --------------------------------- groups --------------------------------- */

export function listGroups(page = 1, limit = 20) {
  return cachedRead('/groups', { page, limit }, async () => {
    const uid = requireUid();
    const bundles = await loadMyBundles();
    const groups = bundles
      .map((bundle) => mapGroup(bundle, uid))
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    return paginate(groups, page, limit);
  });
}

export async function createGroup(payload: GroupInput): Promise<{ group: Group }> {
  const uid = requireUid();
  const groupId = newId('groups');
  const now = Date.now();
  const group: GroupRec = {
    title: payload.title.trim(),
    description: payload.description?.trim() || null,
    image: payload.image ?? null,
    color: payload.color ?? '#4F46E5',
    icon: payload.icon ?? 'home',
    createdBy: uid,
    createdAt: now,
    updatedAt: now,
  };
  const member: MemberRec = {
    role: 'admin',
    joinedAt: now,
    email: myEmail(),
    via: 'creator',
    ...(await myMemberExtras()),
  };
  await write({
    [`groups/${groupId}`]: group,
    [`members/${groupId}/${uid}`]: member,
    [`userGroups/${uid}/${groupId}`]: true,
    ...activityWrite(groupId, { actorId: uid, action: 'group_created' }),
  });
  return {
    group: mapGroup({ id: groupId, group, members: { [uid]: member }, lists: [], tasks: [] }, uid),
  };
}

export function getGroup(groupId: string): Promise<{ group: Group }> {
  return cachedRead(`/groups/${groupId}`, undefined, async () => ({
    group: mapGroup(await loadBundle(groupId)),
  }));
}

export async function updateGroup(
  groupId: string,
  payload: Partial<GroupInput>,
): Promise<{ group: Group }> {
  const uid = requireUid();
  const [group, members] = await Promise.all([readGroup(groupId), readMembers(groupId)]);
  requireAdmin(members, uid);

  const updates: Record<string, unknown> = { [`groups/${groupId}/updatedAt`]: Date.now() };
  const fields: (keyof GroupInput)[] = ['title', 'description', 'color', 'icon', 'image'];
  for (const field of fields) {
    if (payload[field] === undefined) continue;
    const value = typeof payload[field] === 'string' ? payload[field].trim() || null : payload[field];
    updates[`groups/${groupId}/${field}`] = value;
    // The join-link preview shows these too.
    if (group.joinCode && field !== 'image') updates[`joinCodes/${group.joinCode}/${field}`] = value;
  }
  await write({
    ...updates,
    ...activityWrite(groupId, { actorId: uid, action: 'group_updated' }),
  });
  return { group: mapGroup(await loadBundle(groupId), uid) };
}

/** Deletes the group and everything in it. Admins only. */
export async function deleteGroup(groupId: string): Promise<{ message: string }> {
  const uid = requireUid();
  const [group, members, tasks] = await Promise.all([
    readGroup(groupId),
    readMembers(groupId),
    readTasks(groupId),
  ]);
  requireAdmin(members, uid);
  const [lists, invitations] = await Promise.all([
    read<Record<string, unknown>>(query(ref(db, 'lists'), orderByChild('groupId'), equalTo(groupId))),
    read<Record<string, InvitationRec>>(
      query(ref(db, 'invitations'), orderByChild('groupId'), equalTo(groupId)),
    ),
  ]);

  const updates: Record<string, unknown> = {
    [`groups/${groupId}`]: null,
    [`members/${groupId}`]: null,
    [`activity/${groupId}`]: null,
    [`bans/${groupId}`]: null,
  };
  if (group.joinCode) updates[`joinCodes/${group.joinCode}`] = null;
  for (const memberId of Object.keys(members)) updates[`userGroups/${memberId}/${groupId}`] = null;
  for (const [listId] of entries(lists)) updates[`lists/${listId}`] = null;
  for (const [taskId] of tasks) {
    updates[`tasks/${taskId}`] = null;
    updates[`comments/${taskId}`] = null;
    updates[`reactions/${taskId}`] = null;
  }
  for (const [invitationId] of entries(invitations)) updates[`invitations/${invitationId}`] = null;
  await write(updates);
  return { message: 'Group deleted' };
}

/* --------------------------------- members -------------------------------- */

export function listMembers(groupId: string): Promise<{ members: Member[] }> {
  return cachedRead(`/groups/${groupId}/members`, undefined, async () => ({
    members: await mapMembers(await readMembers(groupId)),
  }));
}

export async function updateMemberRole(
  groupId: string,
  userId: string,
  role: GroupRole,
): Promise<{ members: Member[] }> {
  const uid = requireUid();
  const members = await readMembers(groupId);
  requireAdmin(members, uid);
  const target = members[userId];
  if (!target) throw ApiError.notFound('That person is not in this group');
  if (target.role === role) return { members: await mapMembers(members) };

  const admins = Object.values(members).filter((member) => member.role === 'admin').length;
  if (target.role === 'admin' && role === 'member' && admins <= 1) {
    throw ApiError.conflict('A group needs at least one admin.', 'LAST_ADMIN');
  }
  const profiles = await loadProfiles([userId]);
  await write({
    [`members/${groupId}/${userId}/role`]: role,
    ...activityWrite(groupId, {
      actorId: uid,
      action: 'member_role_changed',
      newValue: displayName(profiles.get(userId)),
    }),
  });
  return { members: await mapMembers(await readMembers(groupId)) };
}

/** Takes the person off every item assigned to them in this group. */
function unassignWrites(tasks: [string, TaskRec][], userId: string): Record<string, unknown> {
  const updates: Record<string, unknown> = {};
  for (const [taskId, task] of tasks) {
    if (task.assignedTo === userId && task.status !== 'completed') {
      updates[`tasks/${taskId}/assignedTo`] = null;
      updates[`tasks/${taskId}/assignedBy`] = null;
      updates[`tasks/${taskId}/assignedAt`] = null;
    }
  }
  return updates;
}

export async function removeMember(groupId: string, userId: string): Promise<{ message: string }> {
  const uid = requireUid();
  if (userId === uid) return leaveGroup(groupId);
  const [group, members, tasks] = await Promise.all([
    readGroup(groupId),
    readMembers(groupId),
    readTasks(groupId),
  ]);
  requireAdmin(members, uid);
  if (!members[userId]) throw ApiError.notFound('That person is not in this group');

  const profiles = await loadProfiles([userId]);
  // Told in the same write, while they can still receive it.
  const { updates: notice, pushes } = prepareNotification(
    {
      userIds: [userId],
      actorId: uid,
      type: 'member_removed',
      title: 'Removed from a group',
      message: `${myName()} removed you from "${group.title}".`,
      groupId,
      groupTitle: group.title,
    },
    members,
  );
  await write({
    ...notice,
    ...unassignWrites(tasks, userId),
    [`members/${groupId}/${userId}`]: null,
    [`userGroups/${userId}/${groupId}`]: null,
    // Stops them rejoining with the join link; an admin can still re-invite them.
    [`bans/${groupId}/${userId}`]: true,
    ...activityWrite(groupId, {
      actorId: uid,
      action: 'member_removed',
      newValue: displayName(profiles.get(userId)),
    }),
  });
  await sendPushes(pushes);
  return { message: 'Member removed' };
}

export async function leaveGroup(groupId: string): Promise<{ message: string }> {
  const uid = requireUid();
  const [members, tasks] = await Promise.all([readMembers(groupId), readTasks(groupId)]);
  if (!members[uid]) return { message: 'You have left the group' };

  const others = Object.keys(members).filter((id) => id !== uid);
  if (others.length === 0) {
    await deleteGroup(groupId); // last one out: nothing left to keep
    return { message: 'You have left the group' };
  }
  const otherAdmins = others.filter((id) => members[id]?.role === 'admin');
  if (members[uid]?.role === 'admin' && otherAdmins.length === 0) {
    throw ApiError.conflict(
      'You are the only admin. Make someone else an admin before you leave.',
      'SOLE_ADMIN',
    );
  }
  await write({
    ...activityWrite(groupId, { actorId: uid, action: 'member_left' }),
    ...unassignWrites(tasks, uid),
    [`members/${groupId}/${uid}`]: null,
    [`userGroups/${uid}/${groupId}`]: null,
  });
  return { message: 'You have left the group' };
}

/* -------------------------------- activity --------------------------------- */

export function groupActivity(groupId: string, page = 1, limit = 20) {
  return cachedRead(`/groups/${groupId}/activity`, { page, limit }, async () => {
    const [group, rows] = await Promise.all([
      readGroup(groupId),
      read<Record<string, ActivityRec>>(
        query(ref(db, `activity/${groupId}`), orderByKey(), limitToLast(page * limit + 1)),
      ),
    ]);
    const list = entries(rows).reverse(); // newest first
    const profiles = await loadProfiles(list.map(([, row]) => row.actorId));
    const items: Activity[] = list.map(([id, row]) =>
      mapActivity(id, groupId, group.title, row, profiles, viewer()),
    );
    const paged = paginate(items, page, limit);
    // We fetched one extra row only to know whether there is another page.
    return { items: paged.items, meta: { ...paged.meta, hasNext: list.length > page * limit } };
  });
}

export function groupAnalytics(groupId: string, days = 14): Promise<GroupAnalyticsPayload> {
  return cachedRead(`/groups/${groupId}/analytics`, { days }, async () => {
    const bundle = await loadBundle(groupId);
    return analyticsFor(bundle, days);
  });
}

/* ------------------------------- invitations ------------------------------- */

function mapInvitation(id: string, rec: InvitationRec): Invitation {
  const expired = rec.status === 'pending' && rec.expiresAt < Date.now();
  return {
    id,
    groupId: rec.groupId,
    groupTitle: rec.groupTitle ?? null,
    groupImage: rec.groupImage ?? null,
    groupColor: rec.groupColor ?? null,
    email: rec.email,
    phone: null,
    role: rec.role,
    status: expired ? 'expired' : rec.status,
    invitedBy: rec.invitedBy,
    inviterName: rec.inviterName ?? null,
    expiresAt: toIso(rec.expiresAt),
    respondedAt: toIso(rec.respondedAt),
    createdAt: toIso(rec.createdAt),
  };
}

/**
 * Invites someone by email. Nothing is emailed (that needs a paid server);
 * the invitation appears in the app as soon as they sign in with that email.
 * Share the join link to reach people who are not on CoDo yet.
 */
export async function inviteMember(
  groupId: string,
  to: { email: string } | { phone: string },
  role: GroupRole = 'member',
): Promise<{ invitation: Invitation }> {
  if (!('email' in to)) {
    throw ApiError.badRequest(
      'Invitations go by email. To invite by phone, share the group’s join link instead.',
      'VALIDATION_ERROR',
      'phone',
    );
  }
  const uid = requireUid();
  const email = to.email.trim().toLowerCase();
  const [group, members, existing] = await Promise.all([
    readGroup(groupId),
    readMembers(groupId),
    read<Record<string, InvitationRec>>(
      query(ref(db, 'invitations'), orderByChild('groupId'), equalTo(groupId)),
    ),
  ]);
  requireAdmin(members, uid);

  if (Object.values(members).some((member) => member.email === email)) {
    throw ApiError.conflict('This person is already in the group.', 'ALREADY_MEMBER');
  }
  const now = Date.now();
  const pending = entries(existing).find(
    ([, inv]) => inv.email === email && inv.status === 'pending' && inv.expiresAt > now,
  );
  if (pending) {
    throw ApiError.conflict('This person already has a pending invitation.', 'INVITATION_EXISTS');
  }

  const invitationId = newId('invitations');
  const invitation: InvitationRec = {
    groupId,
    email,
    role,
    status: 'pending',
    invitedBy: uid,
    inviterName: myName(),
    groupTitle: group.title,
    groupColor: group.color,
    groupImage: group.image ?? null,
    createdAt: now,
    expiresAt: now + INVITATION_TTL_MS,
  };
  await write({
    [`invitations/${invitationId}`]: invitation,
    ...activityWrite(groupId, { actorId: uid, action: 'invitation_sent', newValue: email }),
  });
  return { invitation: mapInvitation(invitationId, invitation) };
}

export function listGroupInvitations(groupId: string, page = 1) {
  return cachedRead(`/groups/${groupId}/invitations`, { page }, async () => {
    const rows = await read<Record<string, InvitationRec>>(
      query(ref(db, 'invitations'), orderByChild('groupId'), equalTo(groupId)),
    );
    const items = entries(rows)
      .map(([id, rec]) => mapInvitation(id, rec))
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    return paginate(items, page, 20);
  });
}

export async function cancelInvitation(
  groupId: string,
  invitationId: string,
): Promise<{ message: string }> {
  requireAdmin(await readMembers(groupId));
  await write({
    [`invitations/${invitationId}/status`]: 'cancelled',
    [`invitations/${invitationId}/respondedAt`]: Date.now(),
  });
  return { message: 'Invitation cancelled' };
}

export function listMyInvitations(status: 'pending' | 'all' = 'pending', page = 1) {
  return cachedRead('/invitations', { status, page }, async () => {
    const email = myEmail();
    // Invitations are matched by email, so they show once the email is confirmed.
    const verified = auth.currentUser?.emailVerified || (await authApi.refreshEmailVerified());
    if (!email || !verified) return paginate<Invitation>([], page, 20);
    const rows = await read<Record<string, InvitationRec>>(
      query(ref(db, 'invitations'), orderByChild('email'), equalTo(email)),
    );
    const items = entries(rows)
      .map(([id, rec]) => mapInvitation(id, rec))
      .filter((inv) => status === 'all' || inv.status === 'pending')
      .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    return paginate(items, page, 20);
  });
}

async function requireVerifiedEmail(): Promise<void> {
  if (await authApi.refreshEmailVerified()) return;
  void authApi.resendVerificationEmail().catch(() => undefined);
  throw ApiError.forbidden(
    `Please confirm your email first - we've sent a link to ${myEmail()}. Tap it, then try again.`,
    'EMAIL_NOT_VERIFIED',
  );
}

export async function acceptInvitation(
  invitationId: string,
): Promise<{ message: string; groupId: string }> {
  const uid = requireUid();
  await requireVerifiedEmail();
  const invitation = await read<InvitationRec>(`invitations/${invitationId}`);
  if (!invitation || invitation.email !== myEmail()) {
    throw ApiError.notFound('Invitation not found');
  }
  if (invitation.status !== 'pending' || invitation.expiresAt < Date.now()) {
    throw ApiError.conflict('This invitation is no longer valid.', 'INVITATION_INVALID');
  }
  const { groupId } = invitation;
  const already = await read<boolean>(`userGroups/${uid}/${groupId}`);
  const now = Date.now();
  if (!already) {
    const member: MemberRec = {
      role: invitation.role,
      joinedAt: now,
      email: myEmail(),
      via: 'invite',
      inviteId: invitationId,
      ...(await myMemberExtras()),
    };
    await write({
      [`members/${groupId}/${uid}`]: member,
      [`userGroups/${uid}/${groupId}`]: true,
      [`invitations/${invitationId}/status`]: 'accepted',
      [`invitations/${invitationId}/respondedAt`]: now,
      ...activityWrite(groupId, { actorId: uid, action: 'member_joined', newValue: myName() }),
    });
    void notify({
      userIds: [invitation.invitedBy],
      actorId: uid,
      type: 'invitation_accepted',
      title: 'Invitation accepted',
      message: `${myName()} joined "${invitation.groupTitle}".`,
      groupId,
      groupTitle: invitation.groupTitle,
      invitationId,
    });
  } else {
    await write({
      [`invitations/${invitationId}/status`]: 'accepted',
      [`invitations/${invitationId}/respondedAt`]: now,
    });
  }
  return { message: `You joined "${invitation.groupTitle}"`, groupId };
}

export async function rejectInvitation(invitationId: string): Promise<{ message: string }> {
  await write({
    [`invitations/${invitationId}/status`]: 'rejected',
    [`invitations/${invitationId}/respondedAt`]: Date.now(),
  });
  return { message: 'Invitation rejected' };
}

/* ------------------------------ join by link ------------------------------- */

/**
 * The shareable join link. It points at the web app (expo.extra.webUrl, or the
 * address the web app is open at), so it opens on any phone, with or without
 * the app installed. Falls back to the app's own codo:// link.
 */
function joinUrl(code: string): string {
  const configured = (Constants.expoConfig?.extra as { webUrl?: string } | undefined)?.webUrl;
  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : configured;
  return origin ? `${origin.replace(/\/+$/, '')}/join/${code}` : `codo://join/${code}`;
}

function normaliseCode(raw: string): string | null {
  const code = raw.replace(/[\s-]/g, '').toUpperCase();
  return new RegExp(`^[${JOIN_CODE_ALPHABET}]{${JOIN_CODE_LENGTH}}$`).test(code) ? code : null;
}

function generateCode(): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
    code += JOIN_CODE_ALPHABET[Math.floor(Math.random() * JOIN_CODE_ALPHABET.length)];
  }
  return code;
}

export async function getJoinLink(groupId: string): Promise<JoinLink> {
  const group = await readGroup(groupId);
  return group.joinCode ? { code: group.joinCode, url: joinUrl(group.joinCode) } : { code: null, url: null };
}

/** Creates a link, or replaces it (the old link stops working). Admins only. */
export async function createJoinLink(groupId: string): Promise<JoinLink> {
  const uid = requireUid();
  const [group, members] = await Promise.all([readGroup(groupId), readMembers(groupId)]);
  requireAdmin(members, uid);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateCode();
    const preview: JoinCodeRec = {
      groupId,
      title: group.title,
      color: group.color,
      icon: group.icon,
      description: group.description ?? null,
      createdBy: uid,
      createdAt: Date.now(),
    };
    try {
      await write({
        [`joinCodes/${code}`]: preview,
        [`groups/${groupId}/joinCode`]: code,
        ...(group.joinCode ? { [`joinCodes/${group.joinCode}`]: null } : {}),
      });
      return { code, url: joinUrl(code) };
    } catch (err) {
      // The rules refuse a code that is already taken; try another.
      if (!(err instanceof ApiError) || err.status !== 403) throw err;
    }
  }
  throw new ApiError('Could not create a link. Please try again.', 'UNKNOWN', 500);
}

export async function disableJoinLink(groupId: string): Promise<JoinLink> {
  const [group, members] = await Promise.all([readGroup(groupId), readMembers(groupId)]);
  requireAdmin(members);
  await write({
    [`groups/${groupId}/joinCode`]: null,
    ...(group.joinCode ? { [`joinCodes/${group.joinCode}`]: null } : {}),
  });
  return { code: null, url: null };
}

async function resolveCode(raw: string): Promise<{ code: string; preview: JoinCodeRec }> {
  const code = normaliseCode(raw);
  const preview = code ? await read<JoinCodeRec>(`joinCodes/${code}`) : null;
  if (!code || !preview) {
    throw ApiError.notFound('This invite link is no longer valid. Ask a group admin for a new one.');
  }
  return { code, preview };
}

export async function previewJoin(rawCode: string): Promise<JoinPreview> {
  const uid = requireUid();
  const { preview } = await resolveCode(rawCode);
  const already = await read<boolean>(`userGroups/${uid}/${preview.groupId}`);
  return {
    group: {
      id: preview.groupId,
      title: preview.title,
      color: preview.color,
      icon: preview.icon,
      description: preview.description ?? null,
      memberCount: 0,
    },
    alreadyMember: Boolean(already),
  };
}

export async function joinByCode(
  rawCode: string,
): Promise<{ groupId: string; alreadyMember: boolean }> {
  const uid = requireUid();
  const { code, preview } = await resolveCode(rawCode);
  const { groupId } = preview;
  if (await read<boolean>(`userGroups/${uid}/${groupId}`)) return { groupId, alreadyMember: true };

  const member: MemberRec = {
    role: 'member',
    joinedAt: Date.now(),
    email: myEmail(),
    via: 'code',
    code,
    ...(await myMemberExtras()),
  };
  try {
    await write({
      [`members/${groupId}/${uid}`]: member,
      [`userGroups/${uid}/${groupId}`]: true,
      ...activityWrite(groupId, { actorId: uid, action: 'member_joined', newValue: myName() }),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      throw ApiError.forbidden('You can’t join this group with the link. Ask an admin to invite you.');
    }
    throw err;
  }

  // Now a member, we can see who the admins are and tell them.
  const members = await readMembers(groupId).catch(() => null);
  if (members) {
    void notify(
      {
        userIds: Object.keys(members).filter((id) => members[id]?.role === 'admin'),
        actorId: uid,
        type: 'invitation_accepted',
        title: 'New member joined',
        message: `${myName()} joined "${preview.title}" with the invite link.`,
        groupId,
        groupTitle: preview.title,
      },
      members,
    );
  }
  return { groupId, alreadyMember: false };
}
