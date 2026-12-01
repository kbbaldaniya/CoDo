import { RefreshControl, ScrollView, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Avatar } from '../../components/ui/Avatar';
import { StatCard } from '../../components/StatCard';
import { SectionHeader } from '../../components/SectionHeader';
import { DoughnutChart } from '../../components/charts/DoughnutChart';
import { BarChart } from '../../components/charts/BarChart';
import { ProgressBar } from '../../components/charts/ProgressBar';
import { ErrorState, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import * as groupsApi from '../../api/groups.api';
import { chartColors, priorityMeta } from '../../theme/tokens';
import { shortDate } from '../../utils/format';
import type { TaskPriority } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';
import { useDisplayName } from '../../hooks/useDisplayName';

/** Group-level analytics, including the workload overview from §10.6. */
export function GroupAnalyticsScreen({ route }: RootScreenProps<'GroupAnalytics'>) {
  const nameOf = useDisplayName();
  const { groupId } = route.params;
  const analytics = useAsync(() => groupsApi.groupAnalytics(groupId, 14), [groupId]);

  if (analytics.loading && !analytics.data) return <Loading label="Crunching the numbers…" />;
  if (analytics.error && !analytics.data) {
    return <ErrorState error={analytics.error} onRetry={analytics.reload} />;
  }
  const data = analytics.data;
  if (!data) return null;

  const maxAssigned = Math.max(1, ...data.memberWorkload.map((m) => m.assigned));

  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
      refreshControl={
        <RefreshControl
          refreshing={analytics.refreshing}
          onRefresh={analytics.refresh}
          tintColor="#8B78F6"
        />
      }
    >
      <View className="w-full max-w-3xl self-center">
        <View className="mb-3 flex-row gap-3">
          <StatCard label="Total items" value={data.summary.totalTasks} />
          <StatCard label="Completed" value={data.summary.completed} tone="completed" />
          <StatCard label="Overdue" value={data.summary.overdue} tone="overdue" />
        </View>

        <Card className="mb-4">
          <SectionHeader title="Status breakdown" />
          <DoughnutChart
            slices={[
              { label: 'Pending', value: data.summary.pending, color: chartColors.pending },
              {
                label: 'In Progress',
                value: data.summary.inProgress,
                color: chartColors.in_progress,
              },
              { label: 'Completed', value: data.summary.completed, color: chartColors.completed },
            ]}
            centerValue={`${data.summary.completionRate}%`}
            centerLabel="complete"
          />
        </Card>

        <Card className="mb-4">
          <SectionHeader title="Added vs completed" />
          <BarChart
            labels={data.activityChart.map((point) => shortDate(point.date))}
            series={[
              {
                key: 'completed',
                label: 'Completed',
                color: chartColors.completed,
                values: data.activityChart.map((point) => point.completed),
              },
              {
                key: 'created',
                label: 'Added',
                color: chartColors.brandSoft,
                values: data.activityChart.map((point) => point.created),
              },
            ]}
            emptyMessage="Nothing recorded in the last two weeks."
          />
          <Text variant="caption" className="mt-2 leading-4">
            Completion is counted when an item is actually marked complete — adding an item is never
            counted as finishing one.
          </Text>
        </Card>

        <Card className="mb-4">
          <SectionHeader title="Open items by priority" />
          <View className="gap-3">
            {(Object.keys(data.priorityChart) as TaskPriority[]).map((priority) => (
              <View key={priority} className="flex-row items-center gap-3">
                <View className={`h-2.5 w-2.5 rounded-full ${priorityMeta[priority].dot}`} />
                <Text variant="label" className="w-20">
                  {priorityMeta[priority].label}
                </Text>
                <View className="flex-1">
                  <ProgressBar
                    value={data.priorityChart[priority]}
                    max={Math.max(1, ...Object.values(data.priorityChart))}
                    color={chartColors[priority]}
                    height="sm"
                  />
                </View>
                <Text variant="caption" className="w-6 text-right">
                  {data.priorityChart[priority]}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        <Card>
          <SectionHeader title="How work is spread" />
          <Text variant="caption" className="mb-4 leading-4">
            An overview of who is carrying what — not a scoreboard.
          </Text>
          <View className="gap-4">
            {data.memberWorkload.map((member) => (
              <View key={member.userId} className="flex-row items-center gap-3">
                <Avatar
                  name={member.name}
                  imageUrl={member.profileImage}
                  seed={member.userId}
                  size="sm"
                />
                <View className="flex-1">
                  <View className="mb-1 flex-row items-center justify-between">
                    <Text variant="label" numberOfLines={1} className="flex-1">
                      {nameOf({ id: member.userId, name: member.name })}
                    </Text>
                    <Text variant="caption">
                      {member.completed} done · {member.pending} open
                    </Text>
                  </View>
                  <ProgressBar
                    value={member.assigned}
                    max={maxAssigned}
                    color={member.overdue > 0 ? chartColors.overdue : chartColors.brand}
                    height="sm"
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
