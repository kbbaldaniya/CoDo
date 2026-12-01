import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from '@firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Firebase (free Spark plan): Authentication for sign-in and the Realtime
 * Database for all app data. There is no server of our own; who may read or
 * change what is enforced by `firebase/database.rules.json` at the project root.
 *
 * The keys below are not secrets - Firebase web/app config is public by design.
 * They come from app.json -> expo.extra.firebase (Firebase console -> Project
 * settings -> Your apps -> Web app -> SDK setup and configuration).
 */
interface Extra {
  firebase?: FirebaseOptions;
  cloudinary?: { cloudName?: string; uploadPreset?: string };
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const firebaseConfigured = Boolean(
  extra.firebase?.apiKey && extra.firebase?.databaseURL && extra.firebase?.projectId,
);

if (!firebaseConfigured && __DEV__) {
  console.warn(
    'CoDo: Firebase is not configured. Fill in expo.extra.firebase in app.json (see FIREBASE_SETUP.md).',
  );
}

// Placeholder settings keep the app from crashing before Firebase is set up;
// sign-in then shows a "not set up yet" message instead.
const PLACEHOLDER: FirebaseOptions = {
  apiKey: 'not-configured',
  projectId: 'codo-not-configured',
  databaseURL: 'https://codo-not-configured-default-rtdb.firebaseio.com',
  appId: 'not-configured',
};

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfigured ? extra.firebase! : PLACEHOLDER);

function createAuth(): Auth {
  // In a browser Firebase keeps the session in the browser's own storage
  // (IndexedDB) by default; the React Native persistence doesn't exist there.
  if (Platform.OS === 'web') return getAuth(app);
  try {
    // Keeps people signed in across app restarts.
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Fast refresh in development: auth is already initialised.
    return getAuth(app);
  }
}

export const auth: Auth = createAuth();
export const db: Database = getDatabase(app);

export const cloudinaryConfig = {
  cloudName: extra.cloudinary?.cloudName ?? '',
  uploadPreset: extra.cloudinary?.uploadPreset ?? '',
};
