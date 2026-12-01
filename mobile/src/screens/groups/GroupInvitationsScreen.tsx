import { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorBanner, ErrorState, InlineLoading } from '../../components/ui/States';
import { usePagedList } from '../../hooks/usePagedList';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import { dateTimeLabel, relativeTime } from '../../utils/format';
import type { Invitation, InvitationStatus } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';

const STATUS_STYLES: Record<InvitationStatus, { label: string; chip: string; text: string }> = {
  pending: {
    label: 'Pending',
    chip: 'bg-amber-100 dark:bg-amber-500/15',
    text: 'text-amber-700 dark:text-amber-400',
  },
  accepted: {
    label: 'Accepted',
    chip: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  rejected: {
    label: 'Rejected',
    chip: 'bg-red-100 dark:bg-red-500/15',
    text: 'text-red-700 dark:text-red-400',
  },
  expired: {
    label: 'Expired',
    chip: 'bg-ink-100 dark:bg-ink-800',
    text: 'text-ink-500 dark:text-ink-400',
  },
  cancelled: {
    label: 'Cancelled',
    chip: 'bg-ink-100 dark:bg-ink-800',
    text: 'text-ink-500 dark:text-ink-400',
  },
};

/** Invitation status board for admins (§4 GR-11). */
export function GroupInvitationsScreen({ navigation, route }: RootScreenProps<'GroupInvitations'>) {
  const { groupId } = route.params;
  const invitations = usePagedList<Invitation>(
    (page) => groupsApi.listGroupInvitations(groupId, page),
    [groupId],
  );
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const cancel = async (invitation: Invitation) => {
    setBusyId(invitation.id);
    setError(null);
    try {
      await groupsApi.cancelInvitation(groupId, invitation.id);
      invitations.patchItem(
        (item) => item.id === invitation.id,
        (item) => ({ ...item, status: 'cancelled' }),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel the invitation.');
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
            emoji="✉️"
            title="No invitations yet"
            description="Invite someone by email and their status will show up here."
            actionLabel="Invite someone"
            onAction={() => navigation.navigate('InviteMember', { groupId })}
          />
        }
        renderItem={({ item }) => {
          const style = STATUS_STYLES[item.status];
          return (
            <Card className="mb-3">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text variant="heading" numberOfLines={1} className="text-[15px]">
                    {item.email ?? item.phone}
                  </Text>
                  <Text variant="caption" className="mt-0.5">
                    Invited by {item.inviterName ?? 'an admin'} · {relativeTime(item.createdAt)}
                  </Text>
                  <Text variant="caption" className="mt-0.5">
                    {item.status === 'pending'
                      ? `Expires ${dateTimeLabel(item.expiresAt)}`
                      : `As ${item.role === 'admin' ? 'admin' : 'member'}`}
                  </Text>
                </View>
                <View className={`rounded-full px-2.5 py-1 ${style.chip}`}>
                  <Text className={`text-xs font-semibold ${style.text}`}>{style.label}</Text>
                </View>
              </View>

              {item.status === 'pending' ? (
                <View className="mt-3">
                  <Button
                    label="Cancel invitation"
                    variant="outline"
                    size="sm"
                    loading={busyId === item.id}
                    onPress={() =>
                      Alert.alert(
                        'Cancel this invitation?',
                        'The link in their email will stop working. You can invite them again later.',
                        [
                          { text: 'Keep it', style: 'cancel' },
                          {
                            text: 'Cancel invitation',
                            style: 'destructive',
                            onPress: () => void cancel(item),
                          },
                        ],
                      )
                    }
                  />
                </View>
              ) : null}
            </Card>
          );
        }}
      />
    </View>
  );
}
