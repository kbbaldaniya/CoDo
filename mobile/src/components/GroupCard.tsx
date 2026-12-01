import { View } from 'react-native';
import { Card } from './ui/Card';
import { Text } from './ui/Text';
import { RoleBadge } from './ui/Badge';
import { IconTile, type IconName } from './ui/Icon';
import { ProgressBar } from './charts/ProgressBar';
import { pluralize } from '../utils/format';
import type { Group } from '../types/api';

const KNOWN_ICONS: IconName[] = [
  'home',
  'cart',
  'tools',
  'calendar',
  'sparkles',
  'bill',
  'trip',
  'users',
];

function iconFor(icon: string): IconName {
  return (KNOWN_ICONS as string[]).includes(icon) ? (icon as IconName) : 'home';
}

export function GroupCard({ group, onPress }: { group: Group; onPress: () => void }) {
  const done = group.stats.completed;
  const total = group.stats.total;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`Open group ${group.title}`}
      className="mb-3 flex-1"
    >
      <View className="flex-row items-center gap-3">
        <IconTile name={iconFor(group.icon)} color={group.color} />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text variant="heading" numberOfLines={1} className="flex-1">
              {group.title}
            </Text>
            {group.myRole ? <RoleBadge role={group.myRole} /> : null}
          </View>
          <Text variant="caption" numberOfLines={1} className="mt-0.5">
            {pluralize(group.memberCount, 'member')} {'·'} {pluralize(total, 'item')}
          </Text>
        </View>
      </View>

      {group.description ? (
        <Text variant="caption" numberOfLines={2} className="mt-2.5 leading-4">
          {group.description}
        </Text>
      ) : null}

      <View className="mt-3">
        <ProgressBar
          value={done}
          max={Math.max(total, 1)}
          color={group.color}
          height="sm"
          trailing={total > 0 ? `${done}/${total} done` : 'No items yet'}
        />
      </View>

      {group.stats.overdue > 0 ? (
        <View className="mt-2.5 self-start rounded-full bg-red-100 px-2.5 py-1 dark:bg-red-500/15">
          <Text className="text-xs font-semibold text-red-700 dark:text-red-300">
            {pluralize(group.stats.overdue, 'overdue item')}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
