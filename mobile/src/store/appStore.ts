import { create } from 'zustand';
import * as notificationsApi from '../api/notifications.api';

interface AppState {
  unreadCount: number;
  pendingInvitations: number;
  /** Bumped whenever something changes that other screens should re-read. */
  dataVersion: number;

  setUnreadCount: (count: number) => void;
  setPendingInvitations: (count: number) => void;
  refreshBadges: () => Promise<void>;
  invalidate: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  unreadCount: 0,
  pendingInvitations: 0,
  dataVersion: 0,

  setUnreadCount: (unreadCount) => set({ unreadCount }),
  setPendingInvitations: (pendingInvitations) => set({ pendingInvitations }),

  refreshBadges: async () => {
    try {
      const { unread } = await notificationsApi.unreadCount();
      set({ unreadCount: unread });
    } catch {
      /* a failed badge refresh is not worth surfacing */
    }
  },

  invalidate: () => set({ dataVersion: get().dataVersion + 1 }),
}));
