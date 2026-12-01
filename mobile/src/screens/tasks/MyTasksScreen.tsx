import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Input } from '../../components/ui/Input';
import { Icon } from '../../components/ui/Icon';
import { TaskCard } from '../../components/TaskCard';
import { TopBar } from '../../components/TopBar';
import { usePalette } from '../../theme/palette';
import {
  TaskFilterBar,
  defaultFilters,
  type TaskFilterState,
} from '../../components/TaskFilterBar';
import { SortSheet } from '../../components/SortSheet';
import { EmptyState, ErrorState, InlineLoading, Loading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { useDebounce } from '../../hooks/useDebounce';
import { useAppStore } from '../../store/appStore';
import * as tasksApi from '../../api/tasks.api';
import type { Task, TaskFilters } from '../../types/api';
import type { TabScreenProps } from '../../navigation/types';

/**
 * TAB 3 (§9): everything assigned to the signed-in user across every group,
 * with pending / in progress / completed / overdue filters (§6).
 */
export function MyTasksScreen({ navigation, route }: TabScreenProps<'MyTasks'>) {
  const dataVersion = useAppStore((state) => state.dataVersion);
  const colors = usePalette();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [filters, setFilters] = useState<TaskFilterState>(defaultFilters);
  const [sort, setSort] = useState<NonNullable<TaskFilters['sort']>>('due_date');
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [sortOpen, setSortOpen] = useState(false);

  // Dashboard tiles deep-link into this tab with a preset filter.
  useEffect(() => {
    const preset = route.params?.filter;
    if (!preset) return;
    if (preset === 'overdue') setFilters({ ...defaultFilters, overdue: true, scope: 'assigned' });
    if (preset === 'created') setFilters({ ...defaultFilters, scope: 'created' });
    if (preset === 'assigned') setFilters({ ...defaultFilters, scope: 'assigned' });
    if (preset === 'pending')
      setFilters({ ...defaultFilters, status: ['pending', 'in_progress'], scope: 'assigned' });
    if (preset === 'completed')
      setFilters({ ...defaultFilters, status: ['completed'], scope: 'assigned' });
  }, [route.params?.filter]);

  const query: TaskFilters = useMemo(() => {
    const base: TaskFilters = {
      status: filters.status.length ? filters.status : undefined,
      priority: filters.priority.length ? filters.priority : undefined,
      overdue: filters.overdue || undefined,
      search: debouncedSearch.trim() || undefined,
      sort,
      order,
    };
    if (filters.scope === 'assigned') base.assignedTo = 'me';
    if (filters.scope === 'created') base.createdBy = 'me';
    return base;
  }, [filters, debouncedSearch, sort, order]);

  const tasks = usePagedList<Task>(
    (page) => tasksApi.listMyTasks(query, page, 20),
    [query, dataVersion],
  );

  useFocusEffect(
    useCallback(() => {
      void tasks.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const hasFilters =
    filters.status.length > 0 ||
    filters.priority.length > 0 ||
    filters.overdue ||
    debouncedSearch.length > 0;

  return (
    <Screen padded={false}>
      <TopBar
        title="My Tasks"
        subtitle={
          tasks.meta
            ? `${tasks.meta.total} ${tasks.meta.total === 1 ? 'task' : 'tasks'}`
            : undefined
        }
        actions={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sort tasks"
            onPress={() => setSortOpen(true)}
            hitSlop={6}
            className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70 dark:bg-ink-900"
          >
            <Icon name="sort" size={18} color={colors.primary} />
          </Pressable>
        }
      />

      <View className="px-4 pb-1 md:px-6">
        <Input
          placeholder="Search your tasks"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      <View className="px-4 md:px-6">
        <TaskFilterBar value={filters} onChange={setFilters} showScope />
      </View>

      {tasks.loading && tasks.items.length === 0 ? (
        <Loading />
      ) : tasks.error && tasks.items.length === 0 ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : (
        <FlatList
          data={tasks.items}
          keyExtractor={(item) => String(item.id)}
          contentContainerClassName="px-4 pb-10 pt-2 md:px-6"
          showsVerticalScrollIndicator={false}
          refreshing={tasks.refreshing}
          onRefresh={tasks.refresh}
          onEndReached={tasks.loadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={tasks.loadingMore ? <InlineLoading /> : undefined}
          ListEmptyComponent={
            hasFilters ? (
              <EmptyState
                emoji="🔍"
                title="Nothing matches"
                description="Try clearing a filter or searching for something else."
                actionLabel="Clear filters"
                onAction={() => {
                  setFilters({ ...defaultFilters, scope: filters.scope });
                  setSearch('');
                }}
              />
            ) : filters.scope === 'created' ? (
              <EmptyState
                emoji="📝"
                title="You have not added anything yet"
                description="Open a group, pick a list and add your first item."
                actionLabel="Go to groups"
                onAction={() => navigation.navigate('Groups')}
              />
            ) : (
              <EmptyState
                emoji="🎉"
                title="Nothing on your plate"
                description="When someone assigns you an item it will show up here."
                actionLabel="Go to groups"
                onAction={() => navigation.navigate('Groups')}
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
    </Screen>
  );
}
