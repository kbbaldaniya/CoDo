import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Card } from './ui/Card';
import { Text } from './ui/Text';
import { Avatar } from './ui/Avatar';
import { StatusDot } from './ui/Badge';
import { Icon } from './ui/Icon';
import { isOpen, statusMeta } from '../theme/tokens';
import { usePalette } from '../theme/palette';
import { useDisplayName } from '../hooks/useDisplayName';
import { useAppStore } from '../store/appStore';
import { ApiError } from '../api/client';
import * as tasksApi from '../api/tasks.api';
import type { Task, TaskStatus } from '../types/api';

interface Props {
  task: Task;
  onPress: () => void;
}

/**
 * One task in a list: status dot, name, quantity (if any) and who it's
 * assigned to. Swipe left to complete it, or to set it back to pending.
 */
export function TaskCard({ task, onPress }: Props) {
  const nameOf = useDisplayName();
  const colors = usePalette();
  const invalidate = useAppStore((state) => state.invalidate);
  const swipeRef = useRef<SwipeableMethods>(null);

  // Shown straight away on swipe; the list refresh confirms it.
  const [status, setStatus] = useState<TaskStatus>(task.status);
  useEffect(() => setStatus(task.status), [task.status]);

  const done = !isOpen(status);
  // Added offline and not synced yet: it has no real id to open or change.
  const unsynced = Boolean(task.unsynced);

  const toggle = async () => {
    swipeRef.current?.close();
    const next: TaskStatus = done ? 'pending' : 'completed';
    const previous = status;
    setStatus(next);
    try {
      await tasksApi.updateTaskStatus(task.id, next, null, undefined, task.title);
      invalidate();
    } catch (err) {
      setStatus(previous);
      Alert.alert('Could not update', err instanceof ApiError ? err.message : 'Please try again.');
    }
  };

  const card = (
    <Card
      onPress={unsynced ? undefined : onPress}
      accessibilityLabel={`${unsynced ? 'Waiting to sync: ' : ''}${task.title}${
        task.quantity ? `, ${task.quantity}` : ''
      }, ${statusMeta[status].label}, ${
        task.assignedTo ? `assigned to ${nameOf(task.assignedTo, { lower: true })}` : 'unassigned'
      }`}
      className={`px-4 py-3 ${unsynced ? 'opacity-60' : ''}`}
    >
      <View className="flex-row items-center gap-3">
        <StatusDot status={status} />
        <Text
          variant="heading"
          numberOfLines={1}
          ellipsizeMode="tail"
          className={`flex-1 text-[15px] ${done ? 'line-through opacity-60' : ''}`}
        >
          {task.title}
        </Text>
        {task.quantity ? (
          <Text variant="caption" numberOfLines={1} className="max-w-[30%] text-[13px]">
            {task.quantity}
          </Text>
        ) : null}
        {unsynced ? (
          <Icon name="clock" size={16} color={colors.muted} />
        ) : task.assignedTo ? (
          <Avatar
            name={task.assignedTo.name}
            initials={task.assignedTo.initials}
            imageUrl={task.assignedTo.profileImage}
            seed={task.assignedTo.id}
            size="xs"
          />
        ) : (
          <View className="h-7 w-7 items-center justify-center rounded-full border border-dashed border-ink-300 dark:border-ink-700">
            <Icon name="user" size={12} color={colors.muted} />
          </View>
        )}
      </View>
    </Card>
  );

  if (unsynced) return <View className="mb-2">{card}</View>;

  return (
    <View className="mb-2">
      <ReanimatedSwipeable
        ref={swipeRef}
        friction={2}
        rightThreshold={40}
        overshootRight={false}
        renderRightActions={() => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={done ? `Mark ${task.title} as pending` : `Complete ${task.title}`}
            onPress={() => void toggle()}
            className={`ml-2 w-16 items-center justify-center rounded-2xl active:opacity-80 ${
              done ? 'bg-status-pending' : 'bg-status-completed'
            }`}
          >
            {/* Icon only: tick completes, the undo arrow sets it back to pending. */}
            <Icon name={done ? 'undo' : 'check'} size={24} color="#FFFFFF" />
          </Pressable>
        )}
      >
        {card}
      </ReanimatedSwipeable>
    </View>
  );
}
