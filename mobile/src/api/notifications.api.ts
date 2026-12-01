import { limitToLast, orderByKey, query, ref } from 'firebase/database';
import { db } from '../firebase/app';
import { ApiError, cachedRead, entries, paginate, read, requireUid, write } from './client';
import type {
  Activity,
  AppNotification,
  DashboardPayload,
  NotificationPreference,
  NotificationType,
} from '../types/api';
import type { ActivityRec, NotificationRec, PreferenceRec, PrivateUserRec } from '../firebase/model';
import { DEFAULT_PREFERENCES, preferenceFor } from '../firebase/notify';
import { loadMyBundles } from '../firebase/groupData';
import { dashboardFor } from '../firebase/analytics';
import { mapActivity } from '../firebase/activity';
import { loadProfiles, summaryOf, toIso } from '../firebase/people';
import { hasToken, syncMemberExtras, tokenKey } from '../firebase/me';
import { useAuthStore } from '../store/authStore';

/** The inbox keeps the newest notifications; older ones fall off the end. */
const INBOX_SIZE = 200;

async function readInbox(): Promise<[string, NotificationRec][]> {
  const uid = requireUid();
  const rows = await read<Record<string, NotificationRec>>(
    query(ref(db, `notifications/${uid}`), orderByKey(), limitToLast(INBOX_SIZE)),
  );
  return entries(rows).reverse(); // newest first
}

export function listNotifications(page = 1, limit = 20, unreadOnly = false) {
  return cachedRead('/notifications', { page, limit, unreadOnly }, async () => {
    const inbox = await readInbox();
    const unread = inbox.filter(([, row]) => !row.isRead).length;
    const rows = unreadOnly ? inbox.filter(([, row]) => !row.isRead) : inbox;
    const profiles = await loadProfiles(rows.map(([, row]) => row.actorId));
    const items: AppNotification[] = rows.map(([id, row]) => ({
      id,
      type: row.type,
      title: row.title,
      message: row.message,
      isRead: row.isRead,
      readAt: toIso(row.readAt),
      groupId: row.groupId ?? null,
      groupTitle: row.groupTitle ?? null,
      taskId: row.taskId ?? null,
      invitationId: row.invitationId ?? null,
      actor: summaryOf(row.actorId, profiles),
      createdAt: toIso(row.createdAt),
    }));
    const paged = paginate(items, page, limit);
    return { items: paged.items, meta: { ...paged.meta, unread } };
  });
}

export async function unreadCount(): Promise<{ unread: number }> {
  const inbox = await readInbox();
  return { unread: inbox.filter(([, row]) => !row.isRead).length };
}

export async function markRead(notificationId: string): Promise<{ unread: number }> {
  const uid = requireUid();
  try {
    await write({
      [`notifications/${uid}/${notificationId}/isRead`]: true,
      [`notifications/${uid}/${notificationId}/readAt`]: Date.now(),
    });
  } catch (err) {
    // Already removed (e.g. on another phone): nothing to mark.
    if (!(err instanceof ApiError) || err.status !== 403) throw err;
  }
  return unreadCount();
}

export async function markAllRead(): Promise<{ message: string; unread: number }> {
  const uid = requireUid();
  const unread = (await readInbox()).filter(([, row]) => !row.isRead);
  if (unread.length > 0) {
    const now = Date.now();
    const updates: Record<string, unknown> = {};
    for (const [id] of unread) {
      updates[`notifications/${uid}/${id}/isRead`] = true;
      updates[`notifications/${uid}/${id}/readAt`] = now;
    }
    await write(updates);
  }
  return { message: `Marked ${unread.length} notification(s) as read`, unread: 0 };
}

export async function getPreferences(): Promise<{ preferences: NotificationPreference[] }> {
  const uid = requireUid();
  const prefs = await read<PrivateUserRec['prefs']>(`users/${uid}/prefs`);
  const types = Object.keys(DEFAULT_PREFERENCES) as NotificationType[];
  return {
    preferences: types.map((type) => ({ type, ...preferenceFor(prefs ?? undefined, type) })),
  };
}

export async function updatePreferences(
  preferences: NotificationPreference[],
): Promise<{ preferences: NotificationPreference[] }> {
  const uid = requireUid();
  const updates: Record<string, unknown> = {};
  for (const pref of preferences) {
    const value: PreferenceRec = { inApp: pref.inApp, push: pref.push };
    updates[`users/${uid}/prefs/${pref.type}`] = value;
  }
  await write(updates);
  // Group members read these copies when deciding whether to notify you.
  await syncMemberExtras().catch(() => undefined);
  return getPreferences();
}

/** Saves this phone's Expo push token and shares it with your groups. */
export async function registerDevice(payload: {
  token: string;
  platform: 'android' | 'ios' | 'web';
  deviceName?: string | null;
  appVersion?: string | null;
}): Promise<{ deviceId: string }> {
  const uid = requireUid();
  const key = tokenKey(payload.token);
  const devices = await read<Record<string, string>>(`users/${uid}/devices`);
  if (!hasToken(devices ?? undefined, payload.token)) {
    await write({ [`users/${uid}/devices/${key}`]: payload.token });
  }
  await syncMemberExtras();
  return { deviceId: key };
}

/** Called on sign-out, so this phone stops getting that person's notifications. */
export async function unregisterDevice(token: string): Promise<void> {
  const uid = requireUid();
  await write({ [`users/${uid}/devices/${tokenKey(token)}`]: null });
  await syncMemberExtras();
}

export function dashboardSummary(days = 14): Promise<DashboardPayload> {
  return cachedRead('/dashboard/summary', { days }, async () => {
    const uid = requireUid();
    const bundles = await loadMyBundles();

    // The newest few entries of every group, merged into one timeline.
    const perGroup = await Promise.all(
      bundles.map(async (bundle) => {
        const rows = await read<Record<string, ActivityRec>>(
          query(ref(db, `activity/${bundle.id}`), orderByKey(), limitToLast(10)),
        ).catch(() => null);
        return entries(rows).map(([id, row]) => ({ id, row, bundle }));
      }),
    );
    const recent = perGroup
      .flat()
      .sort((a, b) => b.row.createdAt - a.row.createdAt)
      .slice(0, 10);
    const profiles = await loadProfiles(recent.map(({ row }) => row.actorId));
    const user = useAuthStore.getState().user;
    const viewer = user ? { id: user.id, name: user.name, email: user.email } : null;
    const recentActivity: Activity[] = recent.map(({ id, row, bundle }) =>
      mapActivity(id, bundle.id, bundle.group.title, row, profiles, viewer),
    );

    return { ...dashboardFor(bundles, uid, days), recentActivity };
  });
}
