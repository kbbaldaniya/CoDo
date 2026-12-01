import { Pressable, View } from 'react-native';
import { Text } from './ui/Text';

interface Props {
  label: string;
  value: number | string;
  tone?: 'neutral' | 'pending' | 'progress' | 'completed' | 'overdue' | 'brand';
  onPress?: () => void;
}

/** Pastel status colours from the design system (§11.1.6). */
const TONES = {
  neutral: 'bg-white dark:bg-ink-900',
  brand: 'bg-brand-50 dark:bg-brand-900',
  pending: 'bg-[#FFF1D8] dark:bg-[#F5A142]/15',
  progress: 'bg-[#FFF1D8] dark:bg-[#F5A142]/15',
  completed: 'bg-[#DDF5EA] dark:bg-[#3FBF8A]/15',
  overdue: 'bg-[#FFE3E3] dark:bg-[#C45C65]/20',
};

const VALUE_TONES = {
  neutral: 'text-heading dark:text-white',
  brand: 'text-brand-700 dark:text-brand-400',
  pending: 'text-[#A87828] dark:text-[#F5C27A]',
  progress: 'text-[#A87828] dark:text-[#F5C27A]',
  completed: 'text-[#328C70] dark:text-[#83D9BD]',
  overdue: 'text-[#C45C65] dark:text-[#E07F88]',
};

/** Summary tile on the dashboard (§8 "dashboard components"). */
export function StatCard({ label, value, tone = 'neutral', onPress }: Props) {
  const body = (
    <View
      className={`${onPress ? '' : 'flex-1'} min-h-[72px] items-center justify-center rounded-2xl px-1 py-3 ${TONES[tone]}`}
    >
      <Text className={`text-[22px] font-bold ${VALUE_TONES[tone]}`}>{value}</Text>
      <Text variant="caption" className="mt-0.5 text-center" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      className="flex-1 active:opacity-70"
    >
      {body}
    </Pressable>
  );
}
