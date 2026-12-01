import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Text } from '../../components/ui/Text';
import { Icon } from '../../components/ui/Icon';
import { Chip, ChipRow } from '../../components/ui/Chip';
import { Sheet, SheetOption } from '../../components/ui/Sheet';
import { TaskCard } from '../../components/TaskCard';
import { Fab } from '../../components/Fab';
import { EmptyState, ErrorState, InlineLoading, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { usePagedList } from '../../hooks/usePagedList';
import { useAppStore } from '../../store/appStore';
import { usePalette } from '../../theme/palette';
import { isOpen } from '../../theme/tokens';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import * as tasksApi from '../../api/tasks.api';
import type { Task } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

/**
 * GROUP SCREEN: opening a group goes straight to its items. The group's lists
 * are tabs along the top; everything else about the group (members, invites,
 * activity, analytics, settings) sits behind the "more" button in the header.
 */
export function GroupDetailScreen({ navigation, route }: RootScreenProps<'GroupDetail'>) {
  const { groupId } = route.params;
  const colors = usePalette();
  const dataVersion = useAppStore((state) => state.dataVersion);
  const invalidate = useAppStore((state) => state.invalidate);

  const group = useAsync(() => groupsApi.getGroup(groupId), [groupId, dataVersion]);
  const lists = useAsync(() => tasksApi.listLists(groupId), [groupId, dataVersion]);

  const detail = group.data?.group;
  const isAdmin = detail?.myRole === 'admin';
  const listItems = lists.data?.items ?? [];

  // "all" (the default) shows every task in the group; a number is one list.
  const [selected, setSelected] = useState<string | 'all'>(route.params.listId ?? 'all');
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickListOpen, setPickListOpen] = useState(false);

  // Coming back from "New list" opens that list's tab.
  useEffect(() => {
    if (route.params.listId) setSelected(route.params.listId);
  }, [route.params.listId]);

  // If the selected list was deleted, fall back to All.
  useEffect(() => {
    if (selected !== 'all' && lists.data && !listItems.some((list) => list.id === selected)) {
      setSelected('all');
    }
  }, [lists.data, listItems, selected]);

  const selectedList =
    selected === 'all' ? null : (listItems.find((list) => list.id === selected) ?? null);
  const openCountAll = listItems.reduce(
    (sum, list) => sum + (list.taskCount - list.completedCount),
    0,
  );

  const tasks = usePagedList<Task>(
    (page) =>
      selected === 'all'
        ? tasksApi.listTasksInGroup(groupId, { sort: 'created_at', order: 'desc' }, page, 30)
        : tasksApi.listTasksInList(selected, { sort: 'created_at', order: 'desc' }, page, 30),
    [groupId, selected, dataVersion],
  );

  /** Add a task: to the open list, or - under All - ask which list (unless there's only one). */
  const addTask = () => {
    const target = selectedList ?? (listItems.length === 1 ? listItems[0]! : null);
    if (target) {
      navigation.navigate('CreateTask', { listId: target.id, groupId, listTitle: target.title });
    } else if (listItems.length === 0) {
      navigation.navigate('CreateList', { groupId });
    } else {
      setPickListOpen(true);
    }
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      title: detail?.title ?? 'Group',
      headerRight: () =>
        detail ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Group options"
            onPress={() => setMenuOpen(true)}
            hitSlop={10}
            className="h-9 w-9 items-center justify-center"
          >
            <Text className="text-[22px] font-bold leading-6 text-brand-600 dark:text-brand-400">
              ⋯
            </Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, detail]);

  const refreshAll = useCallback(() => {
    void group.refresh();
    void lists.refresh();
    void tasks.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Coming back to the group: quiet re-check only if the data is getting old.
  useFocusEffect(
    useCallback(() => {
      void group.revalidate();
      void lists.revalidate();
      void tasks.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const go = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  const confirmDeleteList = (listId: string, title: string) => {
    if (!isAdmin) return;
    Alert.alert(
      `Delete "${title}"?`,
      'The list and all its tasks disappear for everyone. This cannot be undone.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Delete list',
          style: 'destructive',
          onPress: () => {
            void tasksApi
              .deleteList(listId)
              .then(() => {
                setSelected('all');
                invalidate();
              })
              .catch((err: unknown) =>
                Alert.alert(
                  'Could not delete',
                  err instanceof ApiError ? err.message : 'Please try again.',
                ),
              );
          },
        },
      ],
    );
  };

  if (group.loading && !detail) return <Loading label="Loading group…" />;
  if (group.error && !detail) return <ErrorState error={group.error} onRetry={group.reload} />;
  if (!detail) return null;

  const openTasks = tasks.items.filter((task) => isOpen(task.status));
  const doneTasks = tasks.items.filter((task) => !isOpen(task.status));

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      {/* lists as tabs */}
      <View className="px-4 pb-1 pt-2 md:px-6">
        <ChipRow>
          <Chip
            label="All"
            count={lists.data ? openCountAll : undefined}
            selected={selected === 'all'}
            onPress={() => setSelected('all')}
          />
          {listItems.map((list) => (
            <Chip
              key={list.id}
              label={list.title}
              count={list.taskCount - list.completedCount}
              selected={list.id === selected}
              onPress={() => setSelected(list.id)}
              onLongPress={() => confirmDeleteList(list.id, list.title)}
            />
          ))}
          <Chip label="+ New list" onPress={() => navigation.navigate('CreateList', { groupId })} />
        </ChipRow>
      </View>

      {lists.loading && listItems.length === 0 ? (
        <Loading />
      ) : listItems.length === 0 ? (
        <EmptyState
          emoji="📝"
          title="No lists yet"
          description="A list keeps related tasks together, like Weekly Groceries or Utility Bills."
          actionLabel="Create a list"
          onAction={() => navigation.navigate('CreateList', { groupId })}
        />
      ) : tasks.loading && tasks.items.length === 0 ? (
        <Loading />
      ) : tasks.error && tasks.items.length === 0 ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : (
        <FlatList
          // What is left to do first; finished tasks sink to the bottom.
          data={[...openTasks, ...doneTasks]}
          keyExtractor={(item) => String(item.id)}
          contentContainerClassName="px-4 pb-28 pt-2 md:px-6"
          showsVerticalScrollIndicator={false}
          refreshing={tasks.refreshing}
          onRefresh={refreshAll}
          onEndReached={tasks.loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            tasks.items.length > 0 ? (
              <Text variant="caption" className="mb-2 px-1">
                {`${openTasks.length} pending · ${doneTasks.length} completed`}
              </Text>
            ) : undefined
          }
          ListFooterComponent={tasks.loadingMore ? <InlineLoading /> : undefined}
          ListEmptyComponent={
            <EmptyState
              emoji="🛒"
              title={selectedList ? `${selectedList.title} is empty` : 'No tasks yet'}
              description="Add the first task and assign it to whoever is picking it up."
              actionLabel="Add a task"
              onAction={addTask}
            />
          }
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              onPress={() => navigation.navigate('TaskDetail', { taskId: item.id })}
            />
          )}
        />
      )}

      {listItems.length > 0 ? (
        <Fab
          label="Add task"
          accessibilityLabel={selectedList ? `Add a task to ${selectedList.title}` : 'Add a task'}
          onPress={addTask}
        />
      ) : null}

      {/* under All: which list should the new task go in? */}
      <Sheet
        visible={pickListOpen}
        title="Add to which list?"
        onClose={() => setPickListOpen(false)}
      >
        {listItems.map((list) => (
          <SheetOption
            key={list.id}
            label={list.title}
            description={`${list.taskCount - list.completedCount} pending`}
            leading={
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: list.color }} />
            }
            onPress={() => {
              setPickListOpen(false);
              navigation.navigate('CreateTask', {
                listId: list.id,
                groupId,
                listTitle: list.title,
              });
            }}
          />
        ))}
      </Sheet>

      {/* everything else about the group, one tap from the header */}
      <Sheet visible={menuOpen} title={detail.title} onClose={() => setMenuOpen(false)}>
        <SheetOption
          label="Members"
          description={`${detail.memberCount} ${detail.memberCount === 1 ? 'person' : 'people'} in this group`}
          leading={<Icon name="users" size={20} color={colors.primary} />}
          onPress={() => go(() => navigation.navigate('GroupMembers', { groupId }))}
        />
        <SheetOption
          label="Invite with link or QR"
          description="Share a link, show a QR code, or invite by email"
          leading={<Icon name="qr" size={20} color={colors.primary} />}
          onPress={() => go(() => navigation.navigate('GroupInvite', { groupId }))}
        />
        <SheetOption
          label="Activity"
          description="Everything that has happened in this group"
          leading={<Icon name="clock" size={20} color={colors.primary} />}
          onPress={() => go(() => navigation.navigate('GroupActivity', { groupId }))}
        />
        <SheetOption
          label="Group analytics"
          description="Progress and who is carrying what"
          leading={<Icon name="chart" size={20} color={colors.primary} />}
          onPress={() => go(() => navigation.navigate('GroupAnalytics', { groupId }))}
        />
        <SheetOption
          label={isAdmin ? 'Group settings' : 'Group details'}
          description={
            isAdmin ? 'Name, colour, roles, leave or delete' : 'Details, or leave the group'
          }
          leading={<Icon name="settings" size={20} color={colors.primary} />}
          onPress={() => go(() => navigation.navigate('EditGroup', { groupId }))}
        />
        {isAdmin && selectedList ? (
          <SheetOption
            label={`Delete "${selectedList.title}"`}
            description="Removes the list and its tasks for everyone"
            leading={<Icon name="trash" size={20} color={colors.danger} />}
            onPress={() => go(() => confirmDeleteList(selectedList.id, selectedList.title))}
          />
        ) : null}
      </Sheet>
    </View>
  );
}
