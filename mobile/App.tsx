import { useEffect, useMemo, useState } from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme, type Theme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import './global.css';
import { RootNavigator } from './src/navigation/RootNavigator';
import { linking } from './src/navigation/linking';
import { navigationRef } from './src/navigation/navigationRef';
import { useAuthStore } from './src/store/authStore';
import { useAppStore } from './src/store/appStore';
import { useThemeStore } from './src/store/themeStore';
import { usePushNotifications } from './src/hooks/usePushNotifications';
import { palettes } from './src/theme/palette';
import { OfflineBanner } from './src/components/OfflineBanner';
import { LAUNCH_ANIMATION_MS, LaunchScreen } from './src/components/LaunchScreen';
import * as SplashScreen from 'expo-splash-screen';

// Keep the phone's splash up until the branded launch screen is drawn.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** The launch screen stays until its logo animation has played. */
const MIN_LAUNCH_MS = LAUNCH_ANIMATION_MS;
import { hydrateCache } from './src/offline/cache';
import { configureOfflineQueue, startOfflineSync } from './src/offline/queue';
import { classifyError, sendPendingChange } from './src/api/client';

// Firebase operations register themselves for the offline queue on import.
import './src/api/tasks.api';

// Offline queue: how to send a saved change, and what to refresh afterwards.
configureOfflineQueue({
  send: sendPendingChange,
  classify: classifyError,
  onSynced: () => useAppStore.getState().invalidate(),
});

export default function App() {
  // NativeWind's scheme, so navigation colours match the class-name styles.
  const scheme = useColorScheme().colorScheme;
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const status = useAuthStore((state) => state.status);
  const refreshBadges = useAppStore((state) => state.refreshBadges);
  const hydrateTheme = useThemeStore((state) => state.hydrate);
  const [themeReady, setThemeReady] = useState(false);
  const [minTimePassed, setMinTimePassed] = useState(false);
  const [launchDone, setLaunchDone] = useState(false);
  // Set when the launch screen first appears (after fonts load), so its
  // logo animation always plays in full before it fades out.
  const [launchShownAt, setLaunchShownAt] = useState<number | null>(null);

  useEffect(() => {
    if (launchShownAt === null) return;
    const timer = setTimeout(() => setMinTimePassed(true), MIN_LAUNCH_MS);
    return () => clearTimeout(timer);
  }, [launchShownAt]);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Registers the device for push and routes notification taps (§7 NT-08).
  usePushNotifications();

  useEffect(() => {
    // Saved theme, saved screens for offline use, and any unsent changes.
    void Promise.all([hydrateTheme(), hydrateCache()]).finally(() => {
      setThemeReady(true);
      void startOfflineSync();
    });
  }, [hydrateTheme]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (status === 'authenticated') void refreshBadges();
  }, [status, refreshBadges]);

  // Navigation bars, headers and screen backgrounds follow the active theme.
  const navTheme: Theme = useMemo(() => {
    const dark = scheme === 'dark';
    const colors = dark ? palettes.dark : palettes.light;
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.card,
        text: colors.heading,
        border: colors.border,
        notification: colors.peach,
      },
    };
  }, [scheme]);

  // Hold the splash screen until Inter and the saved theme are ready, so the
  // first frame is already in the right font and colours. A font failure
  // falls back to the system font rather than blocking the app.
  if ((!fontsLoaded && !fontError) || !themeReady) return null;

  return (
    // Gesture root: needed for swipe actions on task rows.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContainer ref={navigationRef} linking={linking} theme={navTheme}>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <RootNavigator />
          {status === 'authenticated' ? <OfflineBanner /> : null}
        </NavigationContainer>
        {/* branded launch screen over the app until sign-in state is known */}
        {!launchDone ? (
          <LaunchScreen
            hide={minTimePassed && status !== 'loading'}
            onShown={() => {
              setLaunchShownAt((at) => at ?? Date.now());
              void SplashScreen.hideAsync().catch(() => undefined);
            }}
            onHidden={() => setLaunchDone(true)}
          />
        ) : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
