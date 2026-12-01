import { ApiError, entries, read, requireUid, write } from '../api/client';
import type { MemberRec, PrivateUserRec } from './model';
import { myGroupIds } from './groupData';

/**
 * A member entry carries copies of the person's push tokens and notification
 * preferences, so other members can notify them without reading private data.
 * These helpers keep those copies in step with the person's own settings.
 */

export async function myMemberExtras(): Promise<Pick<MemberRec, 'tokens' | 'prefs'>> {
  const uid = requireUid();
  const me = await read<PrivateUserRec>(`users/${uid}`).catch(() => null);
  return {
    ...(me?.devices ? { tokens: me.devices } : {}),
    ...(me?.prefs ? { prefs: me.prefs } : {}),
  };
}

/** Copies the current tokens and preferences into every group the person is in. */
export async function syncMemberExtras(): Promise<void> {
  const uid = requireUid();
  const [extras, groupIds] = await Promise.all([myMemberExtras(), myGroupIds()]);
  if (groupIds.length === 0) return;
  // One write per group, so a group you were removed from can't block the rest.
  await Promise.allSettled(
    groupIds.map(async (groupId) => {
      try {
        await write({
          [`members/${groupId}/${uid}/tokens`]: extras.tokens ?? null,
          [`members/${groupId}/${uid}/prefs`]: extras.prefs ?? null,
        });
      } catch (err) {
        // Refused: you are no longer a member, so forget the stale entry.
        if (err instanceof ApiError && err.status === 403) {
          await write({ [`userGroups/${uid}/${groupId}`]: null }).catch(() => undefined);
        }
      }
    }),
  );
}

/** Push token keys must be valid database keys ("ExponentPushToken[...]" is not). */
export function tokenKey(token: string): string {
  return token.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 200);
}

export function hasToken(devices: Record<string, string> | undefined, token: string): boolean {
  return entries(devices).some(([, value]) => value === token);
}
