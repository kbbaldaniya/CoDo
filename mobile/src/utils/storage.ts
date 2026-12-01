import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Tokens live in the platform keychain / keystore (§16 "store tokens using
 * platform-appropriate secure storage"). SecureStore is unavailable on web,
 * where we fall back to AsyncStorage.
 */
const useSecureStore = Platform.OS !== 'web';

export async function setItem(key: string, value: string): Promise<void> {
  if (useSecureStore) {
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
    return;
  }
  await AsyncStorage.setItem(key, value);
}

export async function getItem(key: string): Promise<string | null> {
  if (useSecureStore) return SecureStore.getItemAsync(key);
  return AsyncStorage.getItem(key);
}

export async function removeItem(key: string): Promise<void> {
  if (useSecureStore) {
    await SecureStore.deleteItemAsync(key);
    return;
  }
  await AsyncStorage.removeItem(key);
}

export const StorageKeys = {
  /** Last loaded profile, so the app opens instantly (Firebase keeps the session itself). */
  user: 'codo.user',
  /** This phone's Expo push token, removed from the account on sign-out. */
  pushToken: 'codo.pushToken',
} as const;
