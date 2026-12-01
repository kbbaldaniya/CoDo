import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { TopBar } from '../../components/TopBar';
import { StatCard } from '../../components/StatCard';
import { SectionHeader } from '../../components/SectionHeader';
import { TaskCard } from '../../components/TaskCard';
import { ProgressBar } from '../../components/charts/ProgressBar';
import { EmptyState, ErrorState, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { usePalette } from '../../theme/palette';
import * as notificationsApi from '../../api/notifications.api';
import * as tasksApi from '../../api/tasks.api';
import * as groupsApi from '../../api/groups.api';
import type { TabScreenProps } from '../../navigation/types';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * HOME: counts at a glance, how each group is doing, and your next three
 * tasks. Every number comes from the API's event-based aggregates (§8).
 */
export function DashboardScreen({ navigation }: TabScreenProps<'Dashboard'>) {
  const user = useAuthStore((state) => state.user);
  const dataVersion = useAppStore((state) => state.dataVersion);
  const invalidate = useAppStore((state) => state.invalidate);
  const colors = usePalette();

  const dashboard = useAsync(() => notificationsApi.dashboardSummary(14), [dataVersion]);
  const myTasks = useAsync(
    () =>
      tasksApi.listMyTasks(
        { status: ['pending', 'in_progress'], assignedTo: 'me', sort: 'due_date', order: 'asc' },
        1,
        3,
      ),
    [dataVersion],
  );
  // Someone who just signed up because they were invited should join that
  // group first, not be told to create a new one.
  const invitations = useAsync(() => groupsApi.listMyInvitations('pending', 1), [dataVersion]);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const joinGroup = async (invitationId: string) => {
    setJoiningId(invitationId);
    try {
      const result = await groupsApi.acceptInvitation(invitationId);
      invalidate();
      navigation.navigate('GroupDetail', { groupId: result.groupId });
    } catch (err) {
      Alert.alert('Could not join', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setJoiningId(null);
    }
  };

  const refreshAll = useCallback(() => {
    void dashboard.refresh();
    void myTasks.refresh();
    void invitations.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coming back to Home: quiet re-check only if the data is getting old.
  useFocusEffect(
    useCallback(() => {
      void dashboard.revalidate();
      void myTasks.revalidate();
      void invitations.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const firstName = user?.name?.split(' ')[0] ?? 'there';

  if (dashboard.loading && !dashboard.data) {
    return (
      <Screen padded={false}>
        <TopBar title={firstName} subtitle={greeting()} />
        <Loading label="Loading your dashboard…" />
      </Screen>
    );
  }
  if (dashboard.error && !dashboard.data) {
    return (
      <Screen padded={false}>
        <TopBar title={firstName} subtitle={greeting()} />
        <ErrorState error={dashboard.error} onRetry={dashboard.reload} />
      </Screen>
    );
  }

  const summary = dashboard.data?.summary;
  const groupsProgress = dashboard.data?.groupChart ?? [];
  const upcoming = myTasks.data?.items ?? [];

  return (
    <Screen padded={false}>
      <TopBar title={firstName} subtitle={greeting()} />
      <ScrollView
        contentContainerClassName="px-4 pb-10 md:px-6"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={dashboard.refreshing}
            onRefresh={refreshAll}
            tintColor={colors.primary}
          />
        }
      >
        <View className="w-full max-w-3xl self-center">
          {/* invitations waiting for an answer */}
          {(invitations.data?.items ?? []).slice(0, 3).map((invitation) => (
            <Card key={invitation.id} className="mb-3 bg-brand-50 dark:bg-brand-900">
              <Text variant="heading" numberOfLines={2} className="text-[15px]">
                {`You're invited to join ${invitation.groupTitle ?? 'a group'}`}
              </Text>
              <Text variant="caption" numberOfLines={1} className="mt-0.5">
                {invitation.inviterName
                  ? `${invitation.inviterName} invited you`
                  : 'Waiting for your answer'}
              </Text>
              <View className="mt-3 flex-row gap-2">
                <Button
                  label="Join group"
                  size="sm"
                  loading={joiningId === invitation.id}
                  onPress={() => void joinGroup(invitation.id)}
                  className="flex-1"
                />
                <Button
                  label="See details"
                  size="sm"
                  variant="outline"
                  onPress={() => navigation.navigate('Invitations')}
                  className="flex-1"
                />
              </View>
            </Card>
          ))}

          {/* counts, one row */}
          <View className="mb-5 flex-row gap-2">
            <StatCard
              label="Groups"
              value={summary?.totalGroups ?? 0}
              tone="brand"
              onPress={() => navigation.navigate('Groups')}
            />
            <StatCard
              label="Pending"
              value={(summary?.pending ?? 0) + (summary?.inProgress ?? 0)}
              tone="pending"
              onPress={() => navigation.navigate('MyTasks', { filter: 'pending' })}
            />
            <StatCard
              label="Completed"
              value={summary?.completed ?? 0}
              tone="completed"
              onPress={() => navigation.navigate('MyTasks', { filter: 'completed' })}
            />
            <StatCard
              label="Overdue"
              value={summary?.overdue ?? 0}
              tone="overdue"
              onPress={() => navigation.navigate('MyTasks', { filter: 'overdue' })}
            />
          </View>

          {/* group analysis */}
          <Card className="mb-5">
            <SectionHeader
              title="Groups"
              actionLabel={groupsProgress.length > 0 ? 'See all' : undefined}
              onAction={groupsProgress.length > 0 ? () => navigation.navigate('Groups') : undefined}
            />
            {groupsProgress.length === 0 ? (
              <EmptyState
                emoji="👋"
                title="No groups yet"
                description="Create a group for your home, groceries or bills and invite the people you share them with."
                actionLabel="Create a group"
                onAction={() => navigation.navigate('CreateGroup')}
              />
            ) : (
              <View className="gap-4">
                {groupsProgress.map((group) => (
                  <Pressable
                    key={group.groupId}
                    accessibilityRole="button"
                    accessibilityLabel={`${group.title}: ${group.completed} of ${group.total} completed`}
                    onPress={() => navigation.navigate('GroupDetail', { groupId: group.groupId })}
                    className="active:opacity-70"
                  >
                    <View className="mb-1.5 flex-row items-center gap-2">
                      <View
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: group.color }}
                      />
                      <Text
                        variant="label"
                        numberOfLines={1}
                        className="flex-1 text-heading dark:text-white"
                      >
                        {group.title}
                      </Text>
                      <Text variant="caption">
                        {group.pending + group.inProgress} pending
                        {group.overdue > 0 ? ` · ${group.overdue} overdue` : ''}
                      </Text>
                    </View>
                    <ProgressBar
                      value={group.completed}
                      max={Math.max(group.total, 1)}
                      color={group.color}
                      height="sm"
                    />
                  </Pressable>
                ))}
              </View>
            )}
          </Card>

          {/* my next tasks */}
          <SectionHeader
            title="My tasks"
            actionLabel="See all"
            onAction={() => navigation.navigate('MyTasks', { filter: 'assigned' })}
          />
          {myTasks.loading && !myTasks.data ? (
            <Card>
              <Text variant="caption">Loading…</Text>
            </Card>
          ) : myTasks.error && !myTasks.data ? (
            <Card>
              <Text variant="caption">Couldn't load your tasks.</Text>
              <Button
                label="Try again"
                variant="ghost"
                size="sm"
                onPress={() => void myTasks.reload()}
              />
            </Card>
          ) : upcoming.length === 0 ? (
            <Card>
              <Text variant="caption">Nothing assigned to you right now. Enjoy it.</Text>
            </Card>
          ) : (
            upcoming.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
              />
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
