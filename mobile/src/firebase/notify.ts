import { entries, newId, read, write } from '../api/client';
import type { NotificationType } from '../types/api';
import type { MemberRec, NotificationRec, PreferenceRec } from './model';

/**
 * Notifications without a server: the person who causes an event writes the
 * in-app notification into each recipient's inbox (the security rules only
 * allow that between members of the same group) and sends the push through
 * Expo's free push service, using tokens the recipient published to the group.
 */

/** Same defaults as before: comment follow-ups and group edits are opt-in. */
export const DEFAULT_PREFERENCES: Record<NotificationType, boolean> = {
  task_assigned: true,
  task_reassigned: true,
  task_completed: true,
  task_due_soon: true,
  task_overdue: true,
  comment_mention: true,
  comment_added: false,
  group_invitation: true,
  invitation_accepted: true,
  member_removed: true,
  group_updated: false,
  task_reaction: true,
};

export function preferenceFor(
  prefs: Partial<Record<NotificationType, PreferenceRec>> | undefined,
  type: NotificationType,
): PreferenceRec {
  const stored = prefs?.[type];
  const fallback = DEFAULT_PREFERENCES[type];
  return { inApp: stored?.inApp ?? fallback, push: stored?.push ?? fallback };
}

export interface NotifyInput {
  /** Recipients. The caller decides who is relevant - never "everyone" (§7). */
  userIds: (string | null | undefined)[];
  actorId: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Shown on the lock screen instead of `message` when the detail is private (§7 NT-10). */
  pushMessage?: string;
  groupId: string;
  groupTitle?: string | null;
  taskId?: string | null;
  invitationId?: string | null;
}

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, string>;
  sound: 'default';
  channelId: string;
}

function recipientsOf(input: NotifyInput): string[] {
  return [...new Set(input.userIds.filter((id): id is string => Boolean(id)))].filter(
    (id) => id !== input.actorId,
  );
}

/**
 * The inbox writes for one event, to merge into a larger atomic write, plus
 * the push messages to send once that write has succeeded.
 */
export function prepareNotification(
  input: NotifyInput,
  members: Record<string, MemberRec> | null,
): { updates: Record<string, unknown>; pushes: PushMessage[] } {
  const updates: Record<string, unknown> = {};
  const pushes: PushMessage[] = [];
  const now = Date.now();

  for (const uid of recipientsOf(input)) {
    const member = members?.[uid];
    if (!member) continue; // only people in the group can be notified
    const pref = preferenceFor(member.prefs, input.type);

    if (pref.inApp) {
      const record: NotificationRec = {
        type: input.type,
        title: input.title,
        message: input.message,
        actorId: input.actorId,
        groupId: input.groupId,
        groupTitle: input.groupTitle ?? null,
        taskId: input.taskId ?? null,
        invitationId: input.invitationId ?? null,
        isRead: false,
        createdAt: now,
      };
      updates[`notifications/${uid}/${newId(`notifications/${uid}`)}`] = record;
    }

    if (pref.push) {
      for (const [, token] of entries(member.tokens)) {
        pushes.push({
          to: token,
          title: input.title,
          body: input.pushMessage ?? input.message,
          data: {
            type: input.type,
            groupId: input.groupId,
            ...(input.taskId ? { taskId: input.taskId } : {}),
            ...(input.invitationId ? { invitationId: input.invitationId } : {}),
          },
          sound: 'default',
          channelId: 'codo_default',
        });
      }
    }
  }
  return { updates, pushes };
}

/** Sends push messages through Expo (free); failures are ignored. */
export async function sendPushes(pushes: PushMessage[]): Promise<void> {
  for (let i = 0; i < pushes.length; i += 100) {
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(pushes.slice(i, i + 100)),
      });
    } catch {
      /* push is best-effort; the in-app notification is already saved */
    }
  }
}

/**
 * Notifies people after an action has already been saved. Never throws: a
 * failed notification must not undo or fail the action that caused it.
 */
export async function notify(input: NotifyInput, members?: Record<string, MemberRec> | null) {
  try {
    if (recipientsOf(input).length === 0) return;
    const groupMembers =
      members ?? (await read<Record<string, MemberRec>>(`members/${input.groupId}`));
    const { updates, pushes } = prepareNotification(input, groupMembers);
    if (Object.keys(updates).length > 0) await write(updates);
    await sendPushes(pushes);
  } catch {
    /* best-effort */
  }
}

/** Extracts @mentions from a comment (§10.4): single words like @john. */
export function extractMentions(comment: string): string[] {
  const matches = comment.matchAll(/@([\p{L}][\p{L}\p{N}_.'-]{0,48})/gu);
  const names = new Set<string>();
  for (const match of matches) {
    const name = (match[1] ?? '').trim().replace(/[.'-]+$/, '').toLowerCase();
    if (name.length >= 2) names.add(name);
  }
  return [...names];
}
