import { Pressable, View } from 'react-native';
import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  className?: string;
  accessibilityLabel?: string;
}

/** Surface used by every list row and panel. */
export function Card({ children, onPress, className = '', accessibilityLabel }: Props) {
  const base =
    'rounded-2xl border border-ink-200/70 bg-white p-4 dark:border-ink-800 dark:bg-ink-900';

  if (!onPress) return <View className={`${base} ${className}`}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`${base} active:opacity-70 ${className}`}
    >
      {children}
    </Pressable>
  );
}
