import { create } from 'zustand';
import { onAuthStateChanged } from '@firebase/auth';
import { auth } from '../firebase/app';
import * as authApi from '../api/auth.api';
import * as notificationsApi from '../api/notifications.api';
import { ApiError, watchConnection } from '../api/client';
import { getItem, removeItem, setItem, StorageKeys } from '../utils/storage';
import type { User } from '../types/api';
import { clearCache } from '../offline/cache';
import { useOfflineStore } from '../offline/queue';

/** Saved screens and unsent changes belong to the person who signed out. */
async function forgetOfflineData(): Promise<void> {
  await Promise.all([clearCache(), useOfflineStore.getState().clear()]);
}

interface AuthState {
  user: User | null;
  status: 'loading' | 'authenticated' | 'unauthenticated';
  /** Set when a session ends in the background, so the login screen can explain why. */
  sessionMessage: string | null;

  bootstrap: () => Promise<void>;
  /** Called after sign-in or sign-up succeeds. */
  signedIn: (user: User) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUser: (user: User) => void;
  clearSessionMessage: () => void;
}

let unsubscribe: (() => void) | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  status: 'loading',
  sessionMessage: null,

  /**
   * Restores the session on cold start (§3 "persist the login session").
   * Firebase keeps the sign-in on the phone and tells us who is signed in.
   */
  bootstrap: async () => {
    if (unsubscribe) return;
    watchConnection();
    unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      void (async () => {
        if (!firebaseUser) {
          await removeItem(StorageKeys.user);
          set({ user: null, status: 'unauthenticated' });
          return;
        }
        // Show the saved profile immediately, then refresh it.
        if (!get().user) {
          const cached = await getItem(StorageKeys.user);
          try {
            const parsed = cached ? (JSON.parse(cached) as User) : null;
            if (parsed?.id === firebaseUser.uid) set({ user: parsed, status: 'authenticated' });
          } catch {
            await removeItem(StorageKeys.user);
          }
        }
        try {
          const { user } = await authApi.getMe();
          await setItem(StorageKeys.user, JSON.stringify(user));
          set({ user, status: 'authenticated' });
          void authApi.touchLastActive();
        } catch (err) {
          // Offline start: stay signed in with what we have.
          if (get().user || (err instanceof ApiError && err.isNetworkError)) {
            set({ status: get().user ? 'authenticated' : 'unauthenticated' });
          } else {
            set({ status: 'unauthenticated' });
          }
        }
      })();
    });
  },

  signedIn: async (user) => {
    await setItem(StorageKeys.user, JSON.stringify(user));
    set({ user, status: 'authenticated', sessionMessage: null });
  },

  logout: async () => {
    // This phone should stop receiving the account's notifications.
    const token = await getItem(StorageKeys.pushToken);
    if (token) await notificationsApi.unregisterDevice(token).catch(() => undefined);
    await removeItem(StorageKeys.pushToken);
    await authApi.logout();
    await forgetOfflineData();
    set({ user: null, status: 'unauthenticated', sessionMessage: null });
  },

  refreshProfile: async () => {
    const { user } = await authApi.getMe();
    await setItem(StorageKeys.user, JSON.stringify(user));
    set({ user });
  },

  setUser: (user) => {
    void setItem(StorageKeys.user, JSON.stringify(user));
    set({ user });
  },

  clearSessionMessage: () => set({ sessionMessage: null }),
}));
