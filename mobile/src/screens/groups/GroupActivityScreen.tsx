import { FlatList, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { ActivityRow } from '../../components/ActivityRow';
import { EmptyState, ErrorState, InlineLoading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import * as groupsApi from '../../api/groups.api';
import type { Activity } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

/** Full group timeline (§10.7). */
export function GroupActivityScreen({ route }: RootScreenProps<'GroupActivity'>) {
  const { groupId } = route.params;
  const activity = usePagedList<Activity>(
    (page) => groupsApi.groupActivity(groupId, page, 25),
    [groupId],
  );

  if (activity.error && activity.items.length === 0) {
    return <ErrorState error={activity.error} onRetry={activity.reload} />;
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      <FlatList
        data={activity.items}
        keyExtractor={(item) => String(item.id)}
        contentContainerClassName="p-4 pb-10 md:px-6"
        refreshing={activity.refreshing}
        onRefresh={activity.refresh}
        onEndReached={activity.loadMore}
        onEndReachedThreshold={0.4}
        ListFooterComponent={activity.loadingMore ? <InlineLoading /> : undefined}
        ListEmptyComponent={
          <EmptyState
            emoji="🕓"
            title="No activity yet"
            description="Changes in this group will appear here."
          />
        }
        renderItem={({ item }) => (
          <Card className="mb-2 py-1">
            <ActivityRow activity={item} />
          </Card>
        )}
      />
    </View>
  );
}
