import { Pressable, View } from 'react-native';
import { Text } from './ui/Text';

interface Props {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function SectionHeader({ title, actionLabel, onAction, className = '' }: Props) {
  return (
    <View className={`mb-3 flex-row items-center justify-between ${className}`}>
      <Text variant="title" className="text-[17px]">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <Text className="text-[13px] font-semibold text-brand-600 dark:text-brand-400">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
