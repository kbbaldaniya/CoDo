import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as notificationsApi from '../api/notifications.api';
import { useAuthStore } from '../store/authStore';
import { useAppStore } from '../store/appStore';
import { navigationRef } from '../navigation/navigationRef';
import { setItem, StorageKeys } from '../utils/storage';
import { clearReminders, syncReminders } from '../services/reminders';

/** Browsers can't use Expo push or phone-scheduled reminders; the in-app bell still works. */
const isWeb = Platform.OS === 'web';

if (!isWeb) Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function registerForPush(): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('codo_default', {
      name: 'CoDo',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
      lightColor: '#FFB995',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.status === 'granted';
  if (!granted) {
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.status === 'granted';
  }
  if (!granted) return null;

  // Other members' phones send pushes through Expo's free push service, which
  // needs an Expo push token - and that needs the app's EAS project id
  // (from `npx eas-cli init`). Android also needs google-services.json (FCM).
  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return null;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch {
    // e.g. Expo Go on Android, which no longer supports remote push.
    return null;
  }
}

/**
 * Registers the device's push token with the account once the user is signed in, and
 * routes a tapped notification to the screen it refers to.
 */
export function usePushNotifications(): void {
  const status = useAuthStore((state) => state.status);
  const refreshBadges = useAppStore((state) => state.refreshBadges);
  const registered = useRef(false);

  useEffect(() => {
    if (isWeb) return;
    // Signing out resets this, so the next person to sign in on this phone
    // gets the device registered to their account.
    if (status !== 'authenticated') {
      if (registered.current) void clearReminders();
      registered.current = false;
      return;
    }
    if (registered.current) return;
    registered.current = true;

    void (async () => {
      try {
        const token = await registerForPush();
        if (!token) return;
        await setItem(StorageKeys.pushToken, token);
        await notificationsApi.registerDevice({
          token,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          deviceName: Device.deviceName ?? null,
          appVersion: Constants.expoConfig?.version ?? null,
        });
      } catch {
        /* push is a nice-to-have; the in-app centre still works without it */
      }
      void syncReminders();
    })();
  }, [status]);

  // Due-date reminders live on the phone; refresh them when data changes.
  const dataVersion = useAppStore((state) => state.dataVersion);
  useEffect(() => {
    if (!isWeb && status === 'authenticated') void syncReminders();
  }, [status, dataVersion]);

  useEffect(() => {
    if (isWeb) return;
    const received = Notifications.addNotificationReceivedListener(() => {
      void refreshBadges();
    });

    const responded = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, string | undefined>;
      void refreshBadges();
      if (!navigationRef.isReady()) return;
      if (data.taskId) {
        navigationRef.navigate('TaskDetail', { taskId: data.taskId });
      } else if (data.invitationId) {
        navigationRef.navigate('Invitations');
      } else if (data.groupId) {
        navigationRef.navigate('GroupDetail', { groupId: data.groupId });
      }
    });

    return () => {
      received.remove();
      responded.remove();
    };
  }, [refreshBadges]);
}
