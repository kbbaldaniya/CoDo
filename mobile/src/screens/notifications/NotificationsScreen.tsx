import { useCallback, useLayoutEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Icon } from '../../components/ui/Icon';
import { Chip, ChipRow } from '../../components/ui/Chip';
import { EmptyState, ErrorState, InlineLoading, Loading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { useAppStore } from '../../store/appStore';
import * as notificationsApi from '../../api/notifications.api';
import { relativeTime } from '../../utils/format';
import type { AppNotification, NotificationType } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

const TYPE_EMOJI: Record<NotificationType, string> = {
  task_assigned: '📌',
  task_reassigned: '🔁',
  task_completed: '✅',
  task_due_soon: '⏰',
  task_overdue: '🚨',
  comment_mention: '💬',
  comment_added: '💬',
  group_invitation: '✉️',
  invitation_accepted: '🎉',
  member_removed: '👋',
  group_updated: '⚙️',
  task_reaction: '👏',
};

/** The in-app notification centre (§7 NT-06), opened from the bell in the top bar. */
export function NotificationsScreen({ navigation }: RootScreenProps<'Notifications'>) {
  const setUnreadCount = useAppStore((state) => state.setUnreadCount);
  const unread = useAppStore((state) => state.unreadCount);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notifications = usePagedList<AppNotification>(
    (page) => notificationsApi.listNotifications(page, 20, unreadOnly),
    [unreadOnly],
  );

  useFocusEffect(
    useCallback(() => {
      void notifications.revalidate();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [unreadOnly]),
  );

  const open = async (notification: AppNotification) => {
    if (!notification.isRead) {
      notifications.patchItem(
        (item) => item.id === notification.id,
        (item) => ({ ...item, isRead: true }),
      );
      try {
        const { unread: remaining } = await notificationsApi.markRead(notification.id);
        setUnreadCount(remaining);
      } catch {
        /* the badge will reconcile on the next refresh */
      }
    }

    if (notification.taskId) {
      navigation.navigate('TaskDetail', { taskId: notification.taskId });
    } else if (notification.invitationId) {
      navigation.navigate('Invitations');
    } else if (notification.groupId) {
      navigation.navigate('GroupDetail', { groupId: notification.groupId });
    }
  };

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setUnreadCount(0);
      await notifications.reload();
    } catch {
      /* ignore */
    }
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        unread > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => void markAll()} hitSlop={8}>
            <Text className="text-[14px] font-semibold text-brand-600 dark:text-brand-400">
              Mark all read
            </Text>
          </Pressable>
        ) : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, unread]);

  return (
    <Screen padded={false} edges={[]}>
      <Text variant="caption" className="px-4 pb-1 pt-3 md:px-6">
        {unread > 0 ? `${unread} unread` : 'All caught up'}
      </Text>

      <View className="px-4 md:px-6">
        <ChipRow>
          <Chip label="All" selected={!unreadOnly} onPress={() => setUnreadOnly(false)} />
          <Chip
            label="Unread"
            selected={unreadOnly}
            count={unread}
            onPress={() => setUnreadOnly(true)}
          />
        </ChipRow>
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('Invitations')}
        className="mx-4 mb-2 mt-1 flex-row items-center gap-3 rounded-2xl border border-ink-200 bg-white px-4 py-3 active:opacity-80 dark:border-ink-800 dark:bg-ink-900 md:mx-6"
      >
        <Icon name="bell" size={18} color="#8B78F6" />
        <Text className="flex-1 text-[14px] font-semibold text-ink-800 dark:text-ink-100">
          Group invitations
        </Text>
        <Icon name="chevron" size={16} color="#A09BAC" />
      </Pressable>

      {notifications.loading && notifications.items.length === 0 ? (
        <Loading />
      ) : notifications.error && notifications.items.length === 0 ? (
        <ErrorState error={notifications.error} onRetry={notifications.reload} />
      ) : (
        <FlatList
          data={notifications.items}
          keyExtractor={(item) => String(item.id)}
          contentContainerClassName="px-4 pb-10 pt-1 md:px-6"
          showsVerticalScrollIndicator={false}
          refreshing={notifications.refreshing}
          onRefresh={notifications.refresh}
          onEndReached={notifications.loadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={notifications.loadingMore ? <InlineLoading /> : undefined}
          ListEmptyComponent={
            <EmptyState
              emoji="🔔"
              title={unreadOnly ? 'Nothing unread' : 'No notifications yet'}
              description="You are only notified about things that concern you — an item assigned to you, an invitation, or a mention."
            />
          }
          renderItem={({ item }) => (
            <Card
              onPress={() => void open(item)}
              accessibilityLabel={item.title}
              className={`mb-2.5 ${item.isRead ? '' : 'border-brand-200 bg-brand-50/60 dark:border-brand-500/30 dark:bg-brand-500/10'}`}
            >
              <View className="flex-row items-start gap-3">
                {item.actor ? (
                  <Avatar
                    name={item.actor.name}
                    initials={item.actor.initials}
                    imageUrl={item.actor.profileImage}
                    seed={item.actor.id}
                    size="sm"
                  />
                ) : (
                  <View className="h-9 w-9 items-center justify-center rounded-full bg-ink-100 dark:bg-ink-800">
                    <Text>{TYPE_EMOJI[item.type] ?? '🔔'}</Text>
                  </View>
                )}
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text variant="heading" className="flex-1 text-[15px]" numberOfLines={1}>
                      {item.title}
                    </Text>
                    {!item.isRead ? <View className="h-2 w-2 rounded-full bg-accent" /> : null}
                  </View>
                  <Text variant="body" numberOfLines={3} className="mt-0.5 text-[14px] leading-5">
                    {item.message}
                  </Text>
                  <Text variant="caption" numberOfLines={1} className="mt-1">
                    {item.groupTitle ? `${item.groupTitle} · ` : ''}
                    {relativeTime(item.createdAt)}
                  </Text>
                </View>
              </View>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
