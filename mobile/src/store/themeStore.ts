import { create } from 'zustand';
import { Platform } from 'react-native';
import { colorScheme } from 'nativewind';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'codo.theme';

interface ThemeState {
  preference: ThemePreference;
  /** Applies a theme straight away and remembers it for next launch (§11.1.8). */
  setPreference: (preference: ThemePreference) => void;
  /** Restores the saved choice at start-up; with none saved it follows the phone (system). */
  hydrate: () => Promise<void>;
}

/** The browser's light/dark setting (web only). */
const systemQuery =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
let following = false;

function followSystem(): void {
  colorScheme.set(systemQuery?.matches ? 'dark' : 'light');
}

function apply(preference: ThemePreference): void {
  // On the web NativeWind only switches its dark: styles for an explicit
  // 'light' or 'dark', so "system" is resolved here and kept in step with
  // the phone. On iOS/Android NativeWind follows the system by itself.
  if (systemQuery) {
    following = preference === 'system';
    if (following) followSystem();
    else colorScheme.set(preference);
    return;
  }
  colorScheme.set(preference);
}

systemQuery?.addEventListener?.('change', () => {
  if (following) followSystem();
});

export const useThemeStore = create<ThemeState>((set) => ({
  preference: 'system',

  setPreference: (preference) => {
    apply(preference);
    set({ preference });
    void AsyncStorage.setItem(STORAGE_KEY, preference).catch(() => undefined);
  },

  hydrate: async () => {
    let saved: ThemePreference = 'system';
    try {
      const value = await AsyncStorage.getItem(STORAGE_KEY);
      if (value === 'light' || value === 'dark' || value === 'system') saved = value;
    } catch {
      /* fall back to the default theme */
    }
    apply(saved);
    set({ preference: saved });
  },
}));
