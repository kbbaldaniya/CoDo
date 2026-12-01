import { useEffect } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './ui/Text';
import { useOfflineStore } from '../offline/queue';

/**
 * A small pill at the top of the screen while offline or syncing, so people
 * know their changes are saved and will be sent. Hidden the rest of the time.
 */
export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const online = useOfflineStore((state) => state.online);
  const pending = useOfflineStore((state) => state.pending.length);
  const syncing = useOfflineStore((state) => state.syncing);
  const failed = useOfflineStore((state) => state.failed);
  const dismissFailed = useOfflineStore((state) => state.dismissFailed);
  const flush = useOfflineStore((state) => state.flush);

  // Changes the server refused once they were finally sent (for example the
  // task was deleted by someone else in the meantime).
  useEffect(() => {
    if (failed.length === 0) return;
    Alert.alert(
      failed.length === 1
        ? 'A change could not be saved'
        : `${failed.length} changes could not be saved`,
      failed.map((item) => `• ${item.label}: ${item.reason}`).join('\n'),
      [{ text: 'OK', onPress: dismissFailed }],
    );
  }, [failed, dismissFailed]);

  if (online && pending === 0) return null;

  const changes = pending === 1 ? '1 change' : `${pending} changes`;
  const message = !online
    ? pending > 0
      ? `Offline · ${changes} will sync when you're back`
      : "You're offline · showing saved data"
    : syncing
      ? `Syncing ${changes}…`
      : `${changes} waiting to sync · tap to retry`;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center"
      style={{ top: insets.top + 4 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={message}
        disabled={!online || syncing}
        onPress={() => void flush()}
        className={`rounded-full px-4 py-2 shadow-md ${online ? 'bg-brand-600 dark:bg-brand-400' : 'bg-heading dark:bg-ink-800'}`}
      >
        <Text
          className={`text-xs font-semibold ${online ? 'text-white dark:text-ink-950' : 'text-white'}`}
        >
          {message}
        </Text>
      </Pressable>
    </View>
  );
}
