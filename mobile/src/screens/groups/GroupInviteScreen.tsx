import { useState } from 'react';
import { Alert, ScrollView, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { ErrorState, Loading } from '../../components/ui/States';
import { useAsync } from '../../hooks/useAsync';
import { usePalette } from '../../theme/palette';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import type { RootScreenProps } from '../../navigation/types';

/**
 * Invite people without email: show the group's QR code to someone in the
 * room, or share the link / code in any chat app.
 */
export function GroupInviteScreen({ navigation, route }: RootScreenProps<'GroupInvite'>) {
  const { groupId } = route.params;
  const colors = usePalette();
  const group = useAsync(() => groupsApi.getGroup(groupId), [groupId]);
  const link = useAsync(() => groupsApi.getJoinLink(groupId), [groupId]);
  const [busy, setBusy] = useState(false);

  const isAdmin = group.data?.group.myRole === 'admin';
  const title = group.data?.group.title ?? 'this group';
  const code = link.data?.code ?? null;
  const url = link.data?.url ?? null;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await link.reload();
    } catch (err) {
      Alert.alert(
        'Something went wrong',
        err instanceof ApiError ? err.message : 'Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const share = () => {
    if (!code || !url) return;
    void Share.share({
      message: `Join "${title}" on CoDo.\n\nOpen: ${url}\nOr in CoDo go to Groups → Join with code and enter: ${code}`,
    });
  };

  if ((group.loading && !group.data) || (link.loading && !link.data)) return <Loading />;
  if (link.error && !link.data) return <ErrorState error={link.error} onRetry={link.reload} />;

  return (
    <ScrollView
      className="flex-1 bg-ink-50 dark:bg-ink-950"
      contentContainerClassName="p-4 pb-10 md:px-6"
    >
      <View className="w-full max-w-md self-center">
        {code && url ? (
          <Card className="items-center py-6">
            <Text variant="title" className="text-center">
              Scan to join {title}
            </Text>
            <Text variant="caption" className="mb-5 mt-1 text-center">
              Open CoDo → Groups → Join with code, and point the camera here.
            </Text>
            {/* White quiet zone so the code scans in dark mode too. */}
            <View className="rounded-2xl bg-white p-4">
              <QRCode value={url} size={200} color="#302B45" backgroundColor="#FFFFFF" />
            </View>
            <Text variant="caption" className="mt-5">
              Or enter this code
            </Text>
            <Text
              selectable
              accessibilityLabel={`Invite code ${code.split('').join(' ')}`}
              className="mt-1 text-[28px] font-bold tracking-[4px] text-brand-700 dark:text-brand-400"
            >
              {code}
            </Text>
            <Button
              label="Share invite"
              icon={<Icon name="share" size={18} color={colors.onPrimary} />}
              className="mt-5 self-stretch"
              onPress={share}
            />
          </Card>
        ) : (
          <Card className="items-center py-8">
            <Icon name="qr" size={40} color={colors.primary} />
            <Text variant="title" className="mt-3 text-center">
              No invite link yet
            </Text>
            <Text variant="body" className="mt-1 text-center">
              {isAdmin
                ? 'Create a link and QR code anyone can use to join this group.'
                : 'Ask a group admin to create an invite link.'}
            </Text>
            {isAdmin ? (
              <Button
                label="Create invite link"
                className="mt-5 self-stretch"
                loading={busy}
                onPress={() => void run(() => groupsApi.createJoinLink(groupId))}
              />
            ) : null}
          </Card>
        )}

        {isAdmin && code ? (
          <View className="mt-4 gap-2">
            <Button
              label="Reset link"
              variant="outline"
              loading={busy}
              onPress={() =>
                Alert.alert(
                  'Reset the invite link?',
                  'The current link and QR code will stop working.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Reset',
                      onPress: () => void run(() => groupsApi.createJoinLink(groupId)),
                    },
                  ],
                )
              }
            />
            <Button
              label="Turn off link"
              variant="ghost"
              onPress={() =>
                Alert.alert(
                  'Turn off the invite link?',
                  'Nobody new can join with it until you create a new one.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Turn off',
                      style: 'destructive',
                      onPress: () => void run(() => groupsApi.disableJoinLink(groupId)),
                    },
                  ],
                )
              }
            />
          </View>
        ) : null}

        {isAdmin ? (
          <Button
            label="Invite by email instead"
            variant="ghost"
            className="mt-2"
            onPress={() => navigation.navigate('InviteMember', { groupId })}
          />
        ) : null}
        <Text variant="caption" className="mt-3 text-center">
          Anyone with the link or code can join as a member. Reset it if it was shared by mistake.
        </Text>
      </View>
    </ScrollView>
  );
}
