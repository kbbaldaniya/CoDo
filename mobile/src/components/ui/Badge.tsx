import { View } from 'react-native';
import { Text } from './Text';
import { priorityMeta, statusMeta } from '../../theme/tokens';
import type { TaskPriority, TaskStatus } from '../../types/api';

/**
 * The status as a single coloured dot: orange while pending, green once
 * completed. The label is kept for screen readers only.
 */
export function StatusDot({ status, size = 'md' }: { status: TaskStatus; size?: 'sm' | 'md' }) {
  const meta = statusMeta[status];
  return (
    <View
      accessible
      accessibilityLabel={meta.label}
      className={`rounded-full ${size === 'sm' ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} ${meta.dot}`}
    />
  );
}

export function PriorityBadge({
  priority,
  className = '',
}: {
  priority: TaskPriority;
  className?: string;
}) {
  const meta = priorityMeta[priority];
  return (
    <View className={`rounded-full px-2.5 py-1 ${meta.chip} ${className}`}>
      <Text className={`text-xs font-semibold ${meta.text}`}>{meta.label}</Text>
    </View>
  );
}

export function CountBadge({ count, className = '' }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <View
      className={`min-w-5 items-center justify-center rounded-full bg-accent px-1.5 py-0.5 ${className}`}
    >
      <Text className="text-2xs font-bold text-ink-900">{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

export function RoleBadge({ role }: { role: 'admin' | 'member' }) {
  const isAdmin = role === 'admin';
  return (
    <View
      className={`rounded-full px-2 py-0.5 ${
        isAdmin ? 'bg-brand-100 dark:bg-brand-500/20' : 'bg-ink-100 dark:bg-ink-800'
      }`}
    >
      <Text
        className={`text-2xs font-bold uppercase tracking-wide ${
          isAdmin ? 'text-brand-700 dark:text-brand-300' : 'text-ink-500 dark:text-ink-400'
        }`}
      >
        {isAdmin ? 'Admin' : 'Member'}
      </Text>
    </View>
  );
}
