import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

/**
 * Offline write queue. Changes made without a connection (complete a task,
 * add a task, comment, react) are saved here and replayed in order once the
 * phone is back online.
 */

/** v2: changes are Firebase operations (name + arguments), not HTTP requests. */
const STORAGE_KEY = 'codo.offline.queue.v2';

export interface PendingChange {
  id: string;
  /** Name of a registered operation, e.g. "task.status". */
  op: string;
  /** Its arguments; ids are made on the phone, so replays hit the same records. */
  args: unknown[];
  /** Shown to people, e.g. 'Complete "Milk"'. */
  label: string;
  createdAt: number;
}

/** Runs one change; resolves on success, throws ApiError otherwise. */
type Sender = (change: PendingChange) => Promise<void>;
type ErrorKind = 'network' | 'rejected';

interface OfflineState {
  online: boolean;
  pending: PendingChange[];
  syncing: boolean;
  /** Changes the server refused when they were finally sent (e.g. task deleted meanwhile). */
  failed: { label: string; reason: string }[];
  enqueue: (change: Omit<PendingChange, 'id' | 'createdAt'>) => void;
  flush: () => Promise<void>;
  dismissFailed: () => void;
  clear: () => Promise<void>;
}

let sender: Sender | null = null;
let classify: (err: unknown) => { kind: ErrorKind; message: string } = () => ({
  kind: 'network',
  message: '',
});
let afterSync: (() => void) | null = null;

/** Wired up by the API client (avoids an import cycle). */
export function configureOfflineQueue(options: {
  send: Sender;
  classify: typeof classify;
  onSynced: () => void;
}): void {
  sender = options.send;
  classify = options.classify;
  afterSync = options.onSynced;
}

function persist(pending: PendingChange[]): void {
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending)).catch(() => undefined);
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  online: true,
  pending: [],
  syncing: false,
  failed: [],

  enqueue: (change) => {
    const next = [
      ...get().pending,
      {
        ...change,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: Date.now(),
      },
    ];
    set({ pending: next });
    persist(next);
  },

  flush: async () => {
    if (get().syncing || !sender || get().pending.length === 0) return;
    set({ syncing: true });
    let sentAny = false;
    try {
      // One at a time, oldest first, so "add task" lands before "complete it".
      while (get().pending.length > 0) {
        const change = get().pending[0]!;
        try {
          await sender(change);
          sentAny = true;
        } catch (err) {
          const { kind, message } = classify(err);
          if (kind === 'network') break; // still offline: keep it for later
          set({ failed: [...get().failed, { label: change.label, reason: message }] });
        }
        const rest = get().pending.slice(1);
        set({ pending: rest });
        persist(rest);
      }
    } finally {
      set({ syncing: false });
      if (sentAny) afterSync?.();
    }
  },

  dismissFailed: () => set({ failed: [] }),

  clear: async () => {
    set({ pending: [], failed: [] });
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
  },
}));

let started = false;

/**
 * Loads saved changes and starts watching the connection: whenever the phone
 * comes back online, the queue is sent.
 */
export async function startOfflineSync(): Promise<void> {
  if (started) return;
  started = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) useOfflineStore.setState({ pending: JSON.parse(raw) as PendingChange[] });
  } catch {
    /* nothing saved */
  }
  NetInfo.addEventListener((state) => {
    // `isInternetReachable` is null while unknown; only a definite false is offline.
    const online = Boolean(state.isConnected) && state.isInternetReachable !== false;
    const wasOnline = useOfflineStore.getState().online;
    useOfflineStore.setState({ online });
    if (online && !wasOnline) void useOfflineStore.getState().flush();
  });
  void useOfflineStore.getState().flush();
}

/** Lets the API client report a failed request as "we're offline". */
export function markOffline(): void {
  if (useOfflineStore.getState().online) useOfflineStore.setState({ online: false });
}

export function markOnline(): void {
  if (!useOfflineStore.getState().online) {
    useOfflineStore.setState({ online: true });
    void useOfflineStore.getState().flush();
  }
}
