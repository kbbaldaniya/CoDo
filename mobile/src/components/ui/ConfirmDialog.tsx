import { Modal, Pressable, View } from 'react-native';
import { Text } from './Text';
import { Button } from './Button';

interface Props {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Destructive actions always route through this dialog (§11 "confirm
 * destructive actions such as deleting a group or item").
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessibilityLabel="Dismiss"
        onPress={onCancel}
        className="flex-1 items-center justify-center bg-black/50 px-6"
      >
        <Pressable
          onPress={(event) => event.stopPropagation()}
          className="w-full max-w-sm rounded-2xl bg-white p-5 dark:bg-ink-900"
        >
          <Text variant="title" className="mb-2">
            {title}
          </Text>
          <Text variant="body" className="mb-5 leading-5">
            {message}
          </Text>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button label={cancelLabel} variant="outline" onPress={onCancel} disabled={loading} />
            </View>
            <View className="flex-1">
              <Button
                label={confirmLabel}
                variant={destructive ? 'danger' : 'primary'}
                onPress={onConfirm}
                loading={loading}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
