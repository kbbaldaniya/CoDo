import { View } from 'react-native';
import { Text } from './ui/Text';
import { Avatar } from './ui/Avatar';
import { relativeTime } from '../utils/format';
import type { Activity } from '../types/api';

/** One line of the group timeline (§10.7). */
export function ActivityRow({
  activity,
  showGroup = false,
}: {
  activity: Activity;
  showGroup?: boolean;
}) {
  return (
    <View className="flex-row items-start gap-3 py-2.5">
      <Avatar
        name={activity.actor?.name ?? 'System'}
        initials={activity.actor?.initials}
        imageUrl={activity.actor?.profileImage}
        seed={activity.actor?.id ?? 0}
        size="xs"
      />
      <View className="flex-1">
        <Text variant="body" className="text-[14px] leading-5">
          {activity.summary}
        </Text>
        <Text variant="caption" className="mt-0.5">
          {showGroup && activity.groupTitle ? `${activity.groupTitle} · ` : ''}
          {relativeTime(activity.createdAt)}
        </Text>
      </View>
    </View>
  );
}
