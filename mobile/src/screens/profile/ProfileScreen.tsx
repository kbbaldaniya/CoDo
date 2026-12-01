import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Screen } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { Icon, type IconName } from '../../components/ui/Icon';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useAuthStore } from '../../store/authStore';
import type { TabScreenProps } from '../../navigation/types';
import { TopBar } from '../../components/TopBar';

interface RowProps {
  icon: IconName;
  label: string;
  description?: string;
  onPress: () => void;
}

function SettingsRow({ icon, label, description, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center gap-3 py-3.5 active:opacity-70"
    >
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-ink-100 dark:bg-ink-800">
        <Icon name={icon} size={17} color="#8B78F6" />
      </View>
      <View className="flex-1">
        <Text variant="heading" numberOfLines={1} className="text-[15px]">
          {label}
        </Text>
        {description ? (
          <Text variant="caption" className="mt-0.5">
            {description}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron" size={16} color="#A09BAC" />
    </Pressable>
  );
}

/** TAB 5 (§9): profile, notification preferences, account settings, help, logout. */
export function ProfileScreen({ navigation }: TabScreenProps<'Profile'>) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const signOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setConfirmLogout(false);
    }
  };

  return (
    <Screen padded={false}>
      <TopBar title="Profile" />
      <ScrollView
        contentContainerClassName="px-4 pb-10 md:px-6"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-2xl self-center">
          <Card className="mb-4 items-center py-6">
            <Avatar
              name={user?.name ?? 'You'}
              initials={user?.initials}
              imageUrl={user?.profileImage}
              seed={user?.id ?? 0}
              size="lg"
              presence="active"
            />
            <Text variant="title" numberOfLines={2} className="mt-3 text-center">
              {user?.name ?? 'Your profile'}
            </Text>
            <Text variant="caption" numberOfLines={1} className="mt-0.5">
              {user?.email}
            </Text>
            <View className="mt-4 w-44">
              <Button
                label="Edit profile"
                variant="outline"
                size="sm"
                onPress={() => navigation.navigate('EditProfile')}
              />
            </View>
          </Card>

          <Card className="mb-4 py-0">
            <View className="divide-y divide-ink-100 dark:divide-ink-800">
              <SettingsRow
                icon="bell"
                label="Notifications"
                description="Choose what you are notified about"
                onPress={() => navigation.navigate('NotificationPreferences')}
              />
              <SettingsRow
                icon="users"
                label="Your invitations"
                description="Pending group invitations"
                onPress={() => navigation.navigate('Invitations')}
              />
              <SettingsRow
                icon="user"
                label="Mobile number"
                description={user?.phone ?? 'Add your number so people can invite you by it'}
                onPress={() => navigation.navigate('ChangePhone')}
              />
              <SettingsRow
                icon="sparkles"
                label="Help & support"
                description="How CoDo works, and how to reach us"
                onPress={() => navigation.navigate('Help')}
              />
            </View>
          </Card>

          <Button label="Log out" variant="outline" onPress={() => setConfirmLogout(true)} />

          <Text variant="caption" className="mt-6 text-center">
            CoDo 1.0.0
          </Text>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmLogout}
        title="Log out?"
        message="You will need to sign in again on this device."
        confirmLabel="Log out"
        loading={loggingOut}
        onConfirm={signOut}
        onCancel={() => setConfirmLogout(false)}
      />
    </Screen>
  );
}
