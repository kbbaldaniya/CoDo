import { read } from '../api/client';
import type { Presence, UserSummary } from '../types/api';
import type { ProfileRec } from './model';

/** Seen within this many minutes counts as "active" (same as the old API). */
const PRESENCE_WINDOW_MINUTES = 5;

/** Profiles change rarely; remember them for the session. */
const profileCache = new Map<string, ProfileRec | null>();

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function presenceOf(lastActiveAt: number | null | undefined): Presence {
  if (!lastActiveAt) return 'inactive';
  return Date.now() - lastActiveAt <= PRESENCE_WINDOW_MINUTES * 60_000 ? 'active' : 'inactive';
}

export function toIso(ms: number | null | undefined): string | null {
  return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function fromIso(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Loads the public profiles of these people (cached; `fresh` re-reads them). */
export async function loadProfiles(
  uids: Iterable<string | null | undefined>,
  fresh = false,
): Promise<Map<string, ProfileRec | null>> {
  const wanted = [...new Set([...uids].filter((uid): uid is string => Boolean(uid)))];
  await Promise.all(
    wanted
      .filter((uid) => fresh || !profileCache.has(uid))
      .map(async (uid) => {
        try {
          profileCache.set(uid, await read<ProfileRec>(`profiles/${uid}`));
        } catch {
          if (!profileCache.has(uid)) profileCache.set(uid, null);
        }
      }),
  );
  return new Map(wanted.map((uid) => [uid, profileCache.get(uid) ?? null]));
}

export function rememberProfile(uid: string, profile: ProfileRec | null): void {
  profileCache.set(uid, profile);
}

export function forgetProfiles(): void {
  profileCache.clear();
}

export function displayName(profile: ProfileRec | null | undefined): string {
  if (!profile || profile.deleted) return 'Deleted user';
  return profile.name || 'Someone';
}

export function summaryOf(
  uid: string | null | undefined,
  profiles: Map<string, ProfileRec | null>,
): UserSummary | null {
  if (!uid) return null;
  const profile = profiles.get(uid) ?? null;
  const name = displayName(profile);
  return {
    id: uid,
    name,
    profileImage: profile?.deleted ? null : (profile?.profileImage ?? null),
    initials: initialsOf(name),
  };
}
