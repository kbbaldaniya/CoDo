import { Pressable, View } from 'react-native';
import { Icon } from './ui/Icon';
import { Text } from './ui/Text';
import { usePalette } from '../theme/palette';

interface Props {
  label?: string;
  onPress: () => void;
  accessibilityLabel: string;
}

/** Floating action button: the primary add action is always one tap away (§11). */
export function Fab({ label, onPress, accessibilityLabel }: Props) {
  const colors = usePalette();
  return (
    <View className="absolute bottom-5 right-5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        className="flex-row items-center gap-2 rounded-full bg-brand-600 px-5 py-4 shadow-md active:opacity-80 dark:bg-brand-400"
      >
        <Icon name="plus" size={18} color={colors.onPrimary} />
        {label ? (
          <Text className="text-[15px] font-semibold text-white dark:text-ink-950">{label}</Text>
        ) : null}
      </Pressable>
    </View>
  );
}
