import {
  get as dbGet,
  onValue,
  push,
  ref,
  update,
  type Query,
} from 'firebase/database';
import { auth, db } from '../firebase/app';
import type { PageMeta } from '../types/api';
import { cacheKey, readCache, writeCache } from '../offline/cache';
import { markOffline, markOnline, useOfflineStore, type PendingChange } from '../offline/queue';

/**
 * The app's data layer talks to Firebase (Authentication + Realtime Database)
 * instead of a REST server. This file keeps the same small toolkit the screens
 * were built on - ApiError, cached reads, paging and the offline queue - so
 * screens did not have to change when the backend did.
 */

/* --------------------------------- errors --------------------------------- */

/** A normalised error every screen can render without knowing about Firebase. */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(
    message: string,
    code: string,
    status: number,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
  get isAuthError(): boolean {
    return this.status === 401;
  }

  static network(): ApiError {
    return new ApiError(
      'Cannot reach CoDo right now. Check your connection and try again.',
      'NETWORK_ERROR',
      0,
    );
  }
  static notFound(message = 'Not found'): ApiError {
    return new ApiError(message, 'NOT_FOUND', 404);
  }
  static forbidden(message: string, code = 'FORBIDDEN'): ApiError {
    return new ApiError(message, code, 403);
  }
  static badRequest(message: string, code = 'BAD_REQUEST', field?: string): ApiError {
    return new ApiError(message, code, 400, field ? { [field]: message } : {});
  }
  static conflict(message: string, code = 'CONFLICT'): ApiError {
    return new ApiError(message, code, 409);
  }
}

/** Firebase Authentication error codes, in plain language. */
const AUTH_MESSAGES: Record<string, [string, string, number, string?]> = {
  'auth/invalid-credential': ['Email or password is incorrect.', 'INVALID_CREDENTIALS', 401],
  'auth/wrong-password': ['Email or password is incorrect.', 'INVALID_CREDENTIALS', 401, 'password'],
  'auth/user-not-found': ['No account uses this email.', 'ACCOUNT_NOT_FOUND', 404, 'email'],
  'auth/invalid-email': ['Enter a valid email address.', 'VALIDATION_ERROR', 400, 'email'],
  'auth/email-already-in-use': ['An account already uses this email.', 'EMAIL_IN_USE', 409, 'email'],
  'auth/weak-password': ['Use at least 8 characters for your password.', 'VALIDATION_ERROR', 400, 'password'],
  'auth/too-many-requests': ['Too many attempts. Please wait a few minutes and try again.', 'RATE_LIMITED', 429],
  'auth/requires-recent-login': ['For your security, please enter your password again.', 'REAUTH_REQUIRED', 401],
  'auth/user-disabled': ['This account has been disabled.', 'ACCOUNT_DISABLED', 403],
  'auth/missing-password': ['Enter your password.', 'VALIDATION_ERROR', 400, 'password'],
};

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const code = (error as { code?: string } | null)?.code ?? '';
  const message = (error as { message?: string } | null)?.message ?? '';

  if (code === 'auth/network-request-failed') return ApiError.network();
  const known = AUTH_MESSAGES[code];
  if (known) {
    const [text, apiCode, status, field] = known;
    return new ApiError(text, apiCode, status, field ? { [field]: text } : {});
  }
  if (/permission.denied/i.test(code) || /permission.denied/i.test(message)) {
    return ApiError.forbidden("You don't have permission to do that.");
  }
  return new ApiError('Something went wrong. Please try again.', 'UNKNOWN', 500);
}

/* ------------------------------ firebase basics ---------------------------- */

/** The signed-in person's id; every data call needs one. */
export function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new ApiError('Please sign in again.', 'UNAUTHORIZED', 401);
  return uid;
}

/** A new database id. Made on the phone, so it works offline too. */
export function newId(path: string): string {
  const key = push(ref(db, path)).key;
  if (!key) throw new ApiError('Something went wrong. Please try again.', 'UNKNOWN', 500);
  return key;
}

const READ_TIMEOUT_MS = 12_000;
const WRITE_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(ApiError.network()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(toApiError(err));
      },
    );
  });
}

/** One read of a path or query; resolves the raw value (null when empty). */
export async function read<T>(target: string | Query): Promise<T | null> {
  const snapshot = await withTimeout(
    dbGet(typeof target === 'string' ? ref(db, target) : target),
    READ_TIMEOUT_MS,
  );
  return snapshot.exists() ? (snapshot.val() as T) : null;
}

/** A Firebase object map as [id, value] pairs, skipping empty entries. */
export function entries<T>(map: Record<string, T> | null | undefined): [string, T][] {
  return map ? Object.entries(map).filter(([, value]) => value != null) : [];
}

/**
 * One atomic multi-path write. Online only: when offline it fails at once
 * with a network error instead of waiting (screens show "you're offline").
 */
export async function write(updates: Record<string, unknown>): Promise<void> {
  if (!useOfflineStore.getState().online) throw ApiError.network();
  await withTimeout(update(ref(db), updates), WRITE_TIMEOUT_MS);
}

/** Keeps the offline banner in step with Firebase's own connection state. */
let watchingConnection = false;
export function watchConnection(): void {
  if (watchingConnection) return;
  watchingConnection = true;
  let first = true;
  onValue(ref(db, '.info/connected'), (snapshot) => {
    const connected = snapshot.val() === true;
    // The first event is always "false" while the socket opens; ignore it.
    if (first && !connected) {
      first = false;
      return;
    }
    first = false;
    if (connected) markOnline();
    else markOffline();
  });
}

/* ------------------------------- cached reads ------------------------------ */

/**
 * Runs a read, remembering the answer. With no connection it serves the last
 * saved answer instead, so screens keep working offline.
 */
export async function cachedRead<R>(
  key: string,
  params: Record<string, unknown> | undefined,
  load: () => Promise<R>,
): Promise<R> {
  const fullKey = cacheKey(key, params);
  try {
    const result = await load();
    writeCache(fullKey, result);
    return result;
  } catch (err) {
    const apiError = toApiError(err);
    if (apiError.isNetworkError) {
      markOffline();
      const saved = readCache<R>(fullKey);
      if (saved !== undefined) return saved;
    }
    throw apiError;
  }
}

export type Paged<T> = { items: T[]; meta: PageMeta & { unread?: number } };

/** Pages through an already-sorted array, in the shape the list screens expect. */
export function paginate<T>(all: T[], page: number, limit: number): Paged<T> {
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * limit;
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items: all.slice(start, start + limit),
    meta: { page: safePage, limit, total, totalPages, hasNext: start + limit < total },
  };
}

/* ------------------------------- offline queue ----------------------------- */

/** A change that can be replayed later; registered by name so it can be saved. */
type Operation = (...args: never[]) => Promise<unknown>;
const operations = new Map<string, Operation>();

export function registerOperation(name: string, run: Operation): void {
  operations.set(name, run);
}

/**
 * A change that can wait for the connection. Online it runs straight away.
 * Offline it is saved and replayed later, `applyLocally` shows it on screen
 * now, and `optimistic` is returned in place of the real result.
 */
export async function sendOrQueue<T>(options: {
  op: string;
  args: unknown[];
  label: string;
  optimistic: () => T;
  applyLocally?: () => void;
}): Promise<T> {
  const run = operations.get(options.op);
  if (!run) throw new Error(`Unknown offline operation ${options.op}`);

  const queueIt = (): T => {
    useOfflineStore.getState().enqueue({
      op: options.op,
      args: options.args,
      label: options.label,
    });
    options.applyLocally?.();
    return options.optimistic();
  };

  // Keep order: if older changes are still waiting, this one waits too.
  if (!useOfflineStore.getState().online || useOfflineStore.getState().pending.length > 0) {
    const result = queueIt();
    void useOfflineStore.getState().flush();
    return result;
  }
  try {
    return (await run(...(options.args as never[]))) as T;
  } catch (err) {
    const apiError = toApiError(err);
    if (apiError.isNetworkError) {
      // Firebase keeps a write it has started and delivers it when the
      // connection returns, so it is not queued a second time.
      markOffline();
      options.applyLocally?.();
      return options.optimistic();
    }
    throw apiError;
  }
}

/** Replays one queued change (used by the offline queue). */
export async function sendPendingChange(change: PendingChange): Promise<void> {
  const run = operations.get(change.op);
  if (!run) return; // from an older app version; nothing to replay
  await run(...(change.args as never[]));
}

/** Tells the queue whether to retry later (network) or give up (refused). */
export function classifyError(err: unknown): { kind: 'network' | 'rejected'; message: string } {
  const apiError = toApiError(err);
  return { kind: apiError.isNetworkError ? 'network' : 'rejected', message: apiError.message };
}

/* ---------------------------------- files ---------------------------------- */

/** Photos are stored on Cloudinary as full https addresses. */
export function fileUrl(path: string | null | undefined): string | null {
  return path || null;
}
