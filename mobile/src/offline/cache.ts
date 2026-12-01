import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Offline read cache: the last successful response of every GET, so screens
 * still open with no connection. Kept in memory for speed and mirrored to
 * AsyncStorage so it survives an app restart.
 */

const STORAGE_KEY = 'codo.offline.cache.v1';
const MAX_ENTRIES = 150;

interface Entry {
  data: unknown;
  savedAt: number;
}

let entries = new Map<string, Entry>();
let hydrated = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

/** Stable key for a request: path plus its query params in sorted order. */
export function cacheKey(url: string, params?: Record<string, unknown>): string {
  if (!params) return url;
  const query = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
    .sort()
    .map((key) => `${key}=${JSON.stringify(params[key])}`)
    .join('&');
  return query ? `${url}?${query}` : url;
}

export async function hydrateCache(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) entries = new Map(JSON.parse(raw) as [string, Entry][]);
  } catch {
    entries = new Map();
  }
}

/** Writes are batched so a screen loading five things saves once. */
function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...entries])).catch(() => undefined);
  }, 800);
}

export function readCache<T>(key: string): T | undefined {
  return entries.get(key)?.data as T | undefined;
}

export function writeCache(key: string, data: unknown): void {
  entries.delete(key);
  entries.set(key, { data, savedAt: Date.now() });
  // Map keeps insertion order, so the first keys are the least recently saved.
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
  schedulePersist();
}

/**
 * Applies an offline change to every cached response it touches, so the
 * screens show it straight away. `update` returns the new data, or undefined
 * to leave an entry alone.
 */
export function patchCache(update: (key: string, data: unknown) => unknown | undefined): void {
  let changed = false;
  for (const [key, entry] of entries) {
    const next = update(key, entry.data);
    if (next !== undefined) {
      entry.data = next;
      changed = true;
    }
  }
  if (changed) schedulePersist();
}

/** Signing out must not leave one person's data on the phone for the next. */
export async function clearCache(): Promise<void> {
  entries = new Map();
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
}
