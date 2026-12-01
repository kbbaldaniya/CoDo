import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/**
 * Navigation handle for code that runs outside the screen tree, such as the
 * push-notification listener in App.tsx. Check `isReady()` before navigating.
 */
export const navigationRef = createNavigationContainerRef<RootStackParamList>();
