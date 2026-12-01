import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from './Text';
import type { ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const BASE = 'flex-row items-center justify-center rounded-xl active:opacity-80';

const VARIANTS: Record<Variant, { container: string; label: string }> = {
  primary: { container: 'bg-brand-600 dark:bg-brand-400', label: 'text-white dark:text-ink-950' },
  secondary: {
    container: 'bg-brand-50 dark:bg-brand-500/15',
    label: 'text-brand-700 dark:text-brand-300',
  },
  outline: {
    container: 'border border-ink-300 bg-white dark:border-ink-700 dark:bg-ink-900',
    label: 'text-ink-800 dark:text-ink-200',
  },
  ghost: { container: 'bg-transparent', label: 'text-brand-600 dark:text-brand-400' },
  danger: { container: 'bg-red-600', label: 'text-white' },
};

const SIZES: Record<Size, { container: string; label: string }> = {
  sm: { container: 'px-3 py-2', label: 'text-[13px] font-semibold' },
  md: { container: 'px-4 py-3', label: 'text-[15px] font-semibold' },
  lg: { container: 'px-5 py-4', label: 'text-base font-semibold' },
};

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
  className?: string;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  icon,
  className = '',
  accessibilityHint,
}: Props) {
  const isDisabled = disabled || loading;
  const styles = VARIANTS[variant];
  const sizing = SIZES[size];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      className={`${BASE} ${styles.container} ${sizing.container} ${fullWidth ? 'w-full' : 'self-start'} ${
        isDisabled ? 'opacity-50' : ''
      } ${className}`}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? '#fff' : '#8B78F6'}
        />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text className={`${styles.label} ${sizing.label}`}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
