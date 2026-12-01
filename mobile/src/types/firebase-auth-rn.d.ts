import type { Persistence } from '@firebase/auth';

/**
 * Metro loads @firebase/auth's React Native build (its "react-native" export),
 * which has getReactNativePersistence. TypeScript reads the package's generic
 * "types" entry first, which leaves it out, so it is declared here.
 */
declare module '@firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
