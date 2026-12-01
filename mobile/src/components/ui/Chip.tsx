import { Pressable, ScrollView, View } from 'react-native';
import { Text } from './Text';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  count?: number;
}

export function Chip({ label, selected = false, onPress, onLongPress, count }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      className={`mr-2 max-w-[220px] flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 ${
        selected
          ? 'border-brand-600 bg-brand-600 dark:border-brand-400 dark:bg-brand-400'
          : 'border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900'
      }`}
    >
      <Text
        className={`shrink text-[13px] font-semibold ${
          selected ? 'text-white dark:text-ink-950' : 'text-ink-600 dark:text-ink-300'
        }`}
        numberOfLines={1}
      >
        {label}
      </Text>
      {count !== undefined ? (
        <View
          className={`rounded-full px-1.5 ${selected ? 'bg-white/25' : 'bg-ink-100 dark:bg-ink-800'}`}
        >
          <Text
            className={`text-2xs font-bold ${selected ? 'text-white' : 'text-ink-500 dark:text-ink-400'}`}
          >
            {count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Horizontally scrolling filter row used on list screens (§5 LI-11). */
export function ChipRow({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className={className}
      contentContainerClassName="py-1 pr-4"
    >
      {children}
    </ScrollView>
  );
}
