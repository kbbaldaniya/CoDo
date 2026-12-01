import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Card } from '../../components/ui/Card';
import { Text } from '../../components/ui/Text';
import { Button } from '../../components/ui/Button';
import { MemberRow } from '../../components/MemberRow';
import { Sheet, SheetOption } from '../../components/ui/Sheet';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorBanner, ErrorState, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import type { Member } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';
import { useDisplayName } from '../../hooks/useDisplayName';

/** Members and their roles (§4 GR-05 to GR-08). */
export function GroupMembersScreen({ navigation, route }: RootScreenProps<'GroupMembers'>) {
  const { groupId } = route.params;
  const me = useAuthStore((state) => state.user);
  const nameOf = useDisplayName();
  const invalidate = useAppStore((state) => state.invalidate);

  const group = useAsync(() => groupsApi.getGroup(groupId), [groupId]);
  const members = useAsync(() => groupsApi.listMembers(groupId), [groupId]);

  const [selected, setSelected] = useState<Member | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = group.data?.group.myRole === 'admin';

  const changeRole = async (member: Member, role: 'admin' | 'member') => {
    setBusy(true);
    setError(null);
    try {
      const result = await groupsApi.updateMemberRole(groupId, member.id, role);
      members.setData({ members: result.members });
      invalidate();
      setSelected(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change the role.');
    } finally {
      setBusy(false);
    }
  };

  const removeMember = async (member: Member) => {
    setBusy(true);
    setError(null);
    try {
      await groupsApi.removeMember(groupId, member.id);
      await members.reload();
      invalidate();
      setConfirmRemove(null);
      setSelected(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove this member.');
    } finally {
      setBusy(false);
    }
  };

  if (members.loading && !members.data) return <Loading />;
  if (members.error && !members.data)
    return <ErrorState error={members.error} onRetry={members.reload} />;

  const list = members.data?.members ?? [];

  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
    >
      <View className="w-full max-w-2xl self-center">
        {error ? <ErrorBanner message={error} /> : null}

        {isAdmin ? (
          <Button
            label="Invite someone by email"
            onPress={() => navigation.navigate('InviteMember', { groupId })}
            className="mb-4"
          />
        ) : null}

        <Card>
          <View className="divide-y divide-ink-100 dark:divide-ink-800">
            {list.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isMe={member.id === me?.id}
                canManage={isAdmin}
                onManage={() => setSelected(member)}
              />
            ))}
          </View>
        </Card>

        <Text variant="caption" className="mt-3 px-1 leading-4">
          A group always keeps at least one admin. Admins can edit group details, change roles and
          remove members.
        </Text>
      </View>

      <Sheet
        visible={selected !== null}
        title={selected ? nameOf(selected) : 'Member'}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <View>
            <SheetOption
              label="Group admin"
              description="Can edit the group, invite people and manage roles"
              selected={selected.role === 'admin'}
              onPress={() => void changeRole(selected, 'admin')}
            />
            <SheetOption
              label="Member"
              description="Can create lists, add items and update their own tasks"
              selected={selected.role === 'member'}
              onPress={() => void changeRole(selected, 'member')}
            />
            <View className="mt-4">
              <Button
                label={`Remove ${selected.name.split(' ')[0]} from group`}
                variant="danger"
                loading={busy}
                onPress={() => setConfirmRemove(selected)}
              />
            </View>
          </View>
        ) : null}
      </Sheet>

      <ConfirmDialog
        visible={confirmRemove !== null}
        title="Remove this member?"
        message={`${confirmRemove?.name ?? 'They'} will lose access to this group. Open items assigned to them will be unassigned.`}
        confirmLabel="Remove"
        destructive
        loading={busy}
        onConfirm={() => confirmRemove && void removeMember(confirmRemove)}
        onCancel={() => setConfirmRemove(null)}
      />
    </ScrollView>
  );
}
