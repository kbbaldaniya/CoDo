import { View } from 'react-native';
import { Text } from '../ui/Text';

interface Props {
  value: number;
  max?: number;
  color?: string;
  label?: string;
  trailing?: string;
  height?: 'sm' | 'md';
}

/** Horizontal progress used for list completion and group comparison (§8). */
export function ProgressBar({
  value,
  max = 100,
  color = '#8B78F6',
  label,
  trailing,
  height = 'md',
}: Props) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const percentValue = Math.round(ratio * 100);
  const percent: `${number}%` = `${percentValue}%`;

  return (
    <View className="w-full">
      {label || trailing ? (
        <View className="mb-1.5 flex-row items-center justify-between">
          {label ? <Text variant="label">{label}</Text> : <View />}
          {trailing ? <Text variant="caption">{trailing}</Text> : null}
        </View>
      ) : null}
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ now: percentValue, min: 0, max: 100 }}
        className={`w-full overflow-hidden rounded-full bg-ink-200 dark:bg-ink-800 ${
          height === 'sm' ? 'h-1.5' : 'h-2.5'
        }`}
      >
        <View className="h-full rounded-full" style={{ width: percent, backgroundColor: color }} />
      </View>
    </View>
  );
}
