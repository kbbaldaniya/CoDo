import { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorBanner, ErrorState, InlineLoading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import { hoursUntil, relativeTime } from '../../utils/format';
import type { Invitation } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

/** Accept or reject the invitations addressed to you (§4 GR-04). */
export function InvitationsScreen({ navigation }: RootScreenProps<'Invitations'>) {
  const invalidate = useAppStore((state) => state.invalidate);
  const invitations = usePagedList<Invitation>(
    (page) => groupsApi.listMyInvitations('pending', page),
    [],
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accept = async (invitation: Invitation) => {
    setBusyId(invitation.id);
    setError(null);
    try {
      const result = await groupsApi.acceptInvitation(invitation.id);
      invitations.removeItem((item) => item.id === invitation.id);
      invalidate();
      navigation.replace('GroupDetail', { groupId: result.groupId });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not accept the invitation.');
      await invitations.reload();
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (invitation: Invitation) => {
    setBusyId(invitation.id);
    setError(null);
    try {
      await groupsApi.rejectInvitation(invitation.id);
      invitations.removeItem((item) => item.id === invitation.id);
      invalidate();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reject the invitation.');
    } finally {
      setBusyId(null);
    }
  };

  if (invitations.error && invitations.items.length === 0) {
    return <ErrorState error={invitations.error} onRetry={invitations.reload} />;
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      {error ? (
        <View className="px-4 pt-4 md:px-6">
          <ErrorBanner message={error} />
        </View>
      ) : null}

      <FlatList
        data={invitations.items}
        keyExtractor={(item) => String(item.id)}
        contentContainerClassName="p-4 pb-10 md:px-6"
        refreshing={invitations.refreshing}
        onRefresh={invitations.refresh}
        onEndReached={invitations.loadMore}
        onEndReachedThreshold={0.4}
        ListFooterComponent={invitations.loadingMore ? <InlineLoading /> : undefined}
        ListEmptyComponent={
          <EmptyState
            emoji="📭"
            title="No pending invitations"
            description="When someone invites you to a group it will show up here, and you will get a notification."
          />
        }
        renderItem={({ item }) => {
          const hours = hoursUntil(item.expiresAt);
          return (
            <Card className="mb-3">
              <View className="flex-row items-center gap-3">
                <View
                  className="h-11 w-11 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${item.groupColor ?? '#8B78F6'}22` }}
                >
                  <Text className="text-lg">👥</Text>
                </View>
                <View className="flex-1">
                  <Text variant="heading" numberOfLines={1}>
                    {item.groupTitle ?? 'A group'}
                  </Text>
                  <Text variant="caption" className="mt-0.5">
                    {item.inviterName ?? 'Someone'} invited you · {relativeTime(item.createdAt)}
                  </Text>
                </View>
              </View>

              <Text variant="caption" className="mt-2.5">
                You would join as {item.role === 'admin' ? 'a group admin' : 'a member'}.
                {hours !== null && hours > 0 ? ` Expires in ${hours}h.` : ''}
              </Text>

              <View className="mt-3 flex-row gap-3">
                <View className="flex-1">
                  <Button
                    label="Reject"
                    variant="outline"
                    size="sm"
                    disabled={busyId === item.id}
                    onPress={() =>
                      Alert.alert(
                        'Decline this invitation?',
                        'You will not join the group. Someone in the group would need to invite you again.',
                        [
                          { text: 'Keep it', style: 'cancel' },
                          {
                            text: 'Decline',
                            style: 'destructive',
                            onPress: () => void reject(item),
                          },
                        ],
                      )
                    }
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label="Accept"
                    size="sm"
                    loading={busyId === item.id}
                    onPress={() => void accept(item)}
                  />
                </View>
              </View>
            </Card>
          );
        }}
      />
    </View>
  );
}
