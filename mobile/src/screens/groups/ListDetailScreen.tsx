import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Text } from '../../components/ui/Text';
import { Input } from '../../components/ui/Input';
import { Icon } from '../../components/ui/Icon';
import { TaskCard } from '../../components/TaskCard';
import { Fab } from '../../components/Fab';
import { TaskFilterBar, type TaskFilterState } from '../../components/TaskFilterBar';
import { SortSheet } from '../../components/SortSheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  EmptyState,
  ErrorBanner,
  ErrorState,
  InlineLoading,
  Loading,
} from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as tasksApi from '../../api/tasks.api';
import * as groupsApi from '../../api/groups.api';
import type { Task, TaskFilters } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

/** Items inside one list, with search, filters and sorting (§5 LI-11, LI-12). */
export function ListDetailScreen({ navigation, route }: RootScreenProps<'ListDetail'>) {
  const { listId, groupId, title } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);
  const dataVersion = useAppStore((state) => state.dataVersion);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [filters, setFilters] = useState<TaskFilterState>({
    status: [],
    priority: [],
    overdue: false,
  });
  const [sort, setSort] = useState<NonNullable<TaskFilters['sort']>>('created_at');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');
  const [sortOpen, setSortOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const group = useAsync(() => groupsApi.getGroup(groupId), [groupId]);
  const isAdmin = group.data?.group.myRole === 'admin';

  const query: TaskFilters = useMemo(
    () => ({
      status: filters.status.length ? filters.status : undefined,
      priority: filters.priority.length ? filters.priority : undefined,
      overdue: filters.overdue || undefined,
      search: debouncedSearch.trim() || undefined,
      sort,
      order,
    }),
    [filters, debouncedSearch, sort, order],
  );

  const tasks = usePagedList<Task>(
    (page) => tasksApi.listTasksInList(listId, query, page, 20),
    [listId, query, dataVersion],
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      title: title ?? 'List',
      headerRight: () => (
        <View className="flex-row items-center gap-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sort items"
            onPress={() => setSortOpen(true)}
            hitSlop={10}
          >
            <Icon name="sort" size={18} color="#8B78F6" />
          </Pressable>
          {isAdmin ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete list"
              onPress={() => setConfirmDelete(true)}
              hitSlop={10}
            >
              <Icon name="trash" size={18} color="#C45C65" />
            </Pressable>
          ) : null}
        </View>
      ),
    });
  }, [navigation, title, isAdmin]);

  useFocusEffect(
    useCallback(() => {
      void tasks.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const deleteList = async () => {
    setBusy(true);
    try {
      await tasksApi.deleteList(listId);
      invalidate();
      navigation.goBack();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the list.');
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const hasFilters =
    filters.status.length > 0 ||
    filters.priority.length > 0 ||
    filters.overdue ||
    debouncedSearch.length > 0;

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      <View className="px-4 pb-1 pt-3 md:px-6">
        {error ? <ErrorBanner message={error} /> : null}
        <Input
          placeholder="Search items in this list"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      <View className="px-4 md:px-6">
        <TaskFilterBar value={filters} onChange={setFilters} />
      </View>

      {tasks.loading && tasks.items.length === 0 ? (
        <Loading />
      ) : tasks.error && tasks.items.length === 0 ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : (
        <FlatList
          // Finished items sink to the bottom so what is left to do comes first.
          data={[
            ...tasks.items.filter((task) => task.status !== 'completed'),
            ...tasks.items.filter((task) => task.status === 'completed'),
          ]}
          keyExtractor={(item) => String(item.id)}
          contentContainerClassName="px-4 pb-28 pt-2 md:px-6"
          showsVerticalScrollIndicator={false}
          refreshing={tasks.refreshing}
          onRefresh={tasks.refresh}
          onEndReached={tasks.loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            tasks.meta && tasks.meta.total > 0 ? (
              <Text variant="caption" className="mb-2 px-1">
                {tasks.meta.total === 1 ? '1 item' : `${tasks.meta.total} items`}
                {' · tick the circle when something is done'}
              </Text>
            ) : undefined
          }
          ListFooterComponent={tasks.loadingMore ? <InlineLoading /> : undefined}
          ListEmptyComponent={
            hasFilters ? (
              <EmptyState
                emoji="🔍"
                title="Nothing matches"
                description="Try clearing a filter or searching for something else."
                actionLabel="Clear filters"
                onAction={() => {
                  setFilters({ status: [], priority: [], overdue: false });
                  setSearch('');
                }}
              />
            ) : (
              <EmptyState
                emoji="🛒"
                title="This list is empty"
                description="Add the first item and assign it to whoever is picking it up."
                actionLabel="Add an item"
                onAction={() =>
                  navigation.navigate('CreateTask', { listId, groupId, listTitle: title })
                }
              />
            )
          }
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              onPress={() => navigation.navigate('TaskDetail', { taskId: item.id })}
            />
          )}
        />
      )}

      <Fab
        label="Add item"
        accessibilityLabel="Add an item to this list"
        onPress={() => navigation.navigate('CreateTask', { listId, groupId, listTitle: title })}
      />

      <SortSheet
        visible={sortOpen}
        sort={sort}
        order={order}
        onSelect={(nextSort, nextOrder) => {
          setSort(nextSort);
          setOrder(nextOrder);
        }}
        onClose={() => setSortOpen(false)}
      />

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this list?"
        message="Every item in this list will be removed for all members. This cannot be undone."
        confirmLabel="Delete list"
        destructive
        loading={busy}
        onConfirm={deleteList}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}
