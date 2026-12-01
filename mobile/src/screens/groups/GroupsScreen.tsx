import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { Icon } from '../../components/ui/Icon';
import { Input } from '../../components/ui/Input';
import { GroupCard } from '../../components/GroupCard';
import { EmptyState, ErrorState, InlineLoading, Loading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { useDebounce } from '../../hooks/useDebounce';
import { useAppStore } from '../../store/appStore';
import * as groupsApi from '../../api/groups.api';
import type { TabScreenProps } from '../../navigation/types';
import type { Group } from '../../types/api';
import { TopBar } from '../../components/TopBar';
import { usePalette } from '../../theme/palette';

/** TAB 2 (§9): every group the user belongs to, plus pending invitations. */
export function GroupsScreen({ navigation }: TabScreenProps<'Groups'>) {
  const colors = usePalette();
  const { columns } = useResponsive();
  const dataVersion = useAppStore((state) => state.dataVersion);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);

  const groups = usePagedList<Group>((page) => groupsApi.listGroups(page, 20), [dataVersion]);
  const invitations = useAsync(() => groupsApi.listMyInvitations('pending', 1), [dataVersion]);

  useFocusEffect(
    useCallback(() => {
      void groups.revalidate();
      void invitations.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const pendingInvites = invitations.data?.items.length ?? 0;
  const visible = debouncedSearch
    ? groups.items.filter((group) =>
        group.title.toLowerCase().includes(debouncedSearch.trim().toLowerCase()),
      )
    : groups.items;

  if (groups.loading && groups.items.length === 0) {
    return (
      <Screen>
        <Loading label="Loading your groups…" />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <TopBar
        title="Groups"
        actions={
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Join a group with a code or QR"
              onPress={() => navigation.navigate('JoinGroup')}
              hitSlop={6}
              className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70 dark:bg-ink-900"
            >
              <Icon name="qr" size={19} color={colors.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create a group"
              onPress={() => navigation.navigate('CreateGroup')}
              hitSlop={6}
              className="h-10 w-10 items-center justify-center rounded-full bg-brand-600 active:opacity-80 dark:bg-brand-400"
            >
              <Icon name="plus" size={20} color={colors.onPrimary} />
            </Pressable>
          </>
        }
      />

      {groups.items.length > 4 ? (
        <View className="px-4 pb-2 md:px-6">
          <Input
            placeholder="Search groups"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            returnKeyType="search"
          />
        </View>
      ) : null}

      {pendingInvites > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Invitations')}
          className="mx-4 mb-3 flex-row items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 active:opacity-80 dark:border-brand-500/30 dark:bg-brand-500/10 md:mx-6"
        >
          <Icon name="bell" size={18} color="#8B78F6" />
          <Text className="flex-1 text-[14px] font-semibold text-brand-700 dark:text-brand-300">
            {pendingInvites === 1
              ? 'You have 1 pending invitation'
              : `You have ${pendingInvites} pending invitations`}
          </Text>
          <Icon name="chevron" size={16} color="#8B78F6" />
        </Pressable>
      ) : null}

      {groups.error && groups.items.length === 0 ? (
        <ErrorState error={groups.error} onRetry={groups.reload} />
      ) : (
        <FlatList
          data={visible}
          key={`groups-${columns}`}
          numColumns={columns}
          columnWrapperClassName={columns > 1 ? 'gap-3' : undefined}
          keyExtractor={(item) => String(item.id)}
          contentContainerClassName="px-4 pb-24 md:px-6"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={groups.refreshing}
              onRefresh={() => {
                void groups.refresh();
                void invitations.refresh();
              }}
              tintColor="#8B78F6"
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={groups.loadMore}
          ListFooterComponent={groups.loadingMore ? <InlineLoading /> : undefined}
          renderItem={({ item }) => (
            <GroupCard
              group={item}
              onPress={() => navigation.navigate('GroupDetail', { groupId: item.id })}
            />
          )}
          ListEmptyComponent={
            debouncedSearch ? (
              <EmptyState
                emoji="🔍"
                title="No groups match"
                description="Try a different search term."
              />
            ) : (
              <EmptyState
                emoji="👋"
                title="No groups yet"
                description="Create a group for your flat, family or trip, then invite the people you share with."
                actionLabel="Create your first group"
                onAction={() => navigation.navigate('CreateGroup')}
                secondaryLabel="Join with a code"
                onSecondary={() => navigation.navigate('JoinGroup')}
              />
            )
          }
        />
      )}
    </Screen>
  );
}
