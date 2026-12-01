import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator } from 'react-native';
import type { RootStackParamList } from './types';
import { useAuthStore } from '../store/authStore';
import { TabNavigator } from './TabNavigator';
import { usePalette } from '../theme/palette';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';

import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';

import { GroupDetailScreen } from '../screens/groups/GroupDetailScreen';
import { CreateGroupScreen } from '../screens/groups/CreateGroupScreen';
import { EditGroupScreen } from '../screens/groups/EditGroupScreen';
import { GroupMembersScreen } from '../screens/groups/GroupMembersScreen';
import { InviteMemberScreen } from '../screens/groups/InviteMemberScreen';
import { GroupInvitationsScreen } from '../screens/groups/GroupInvitationsScreen';
import { GroupAnalyticsScreen } from '../screens/groups/GroupAnalyticsScreen';
import { GroupActivityScreen } from '../screens/groups/GroupActivityScreen';
import { GroupInviteScreen } from '../screens/groups/GroupInviteScreen';
import { JoinGroupScreen } from '../screens/groups/JoinGroupScreen';

import { CreateListScreen } from '../screens/groups/CreateListScreen';
import { ListDetailScreen } from '../screens/groups/ListDetailScreen';
import { TaskDetailScreen } from '../screens/tasks/TaskDetailScreen';
import { CreateTaskScreen } from '../screens/tasks/CreateTaskScreen';
import { EditTaskScreen } from '../screens/tasks/EditTaskScreen';

import { InvitationsScreen } from '../screens/profile/InvitationsScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { ChangePhoneScreen } from '../screens/profile/ChangePhoneScreen';
import { NotificationPreferencesScreen } from '../screens/profile/NotificationPreferencesScreen';
import { HelpScreen } from '../screens/profile/HelpScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const status = useAuthStore((state) => state.status);
  const colors = usePalette();

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-ink-50 dark:bg-ink-950">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShadowVisible: false,
        // Arrow only - never the previous screen's name (it showed "Tabs").
        headerBackButtonDisplayMode: 'minimal',
        headerTitleStyle: { fontSize: 17, fontFamily: 'Inter_600SemiBold', color: colors.heading },
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.background },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {status !== 'authenticated' ? (
        <Stack.Group screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </Stack.Group>
      ) : (
        <Stack.Group>
          <Stack.Screen name="Tabs" component={TabNavigator} options={{ headerShown: false }} />

          <Stack.Screen
            name="GroupDetail"
            component={GroupDetailScreen}
            options={{ title: 'Group' }}
          />
          <Stack.Screen
            name="CreateGroup"
            component={CreateGroupScreen}
            options={{ title: 'New group', presentation: 'modal' }}
          />
          <Stack.Screen
            name="EditGroup"
            component={EditGroupScreen}
            options={{ title: 'Group settings' }}
          />
          <Stack.Screen
            name="GroupMembers"
            component={GroupMembersScreen}
            options={{ title: 'Members' }}
          />
          <Stack.Screen
            name="InviteMember"
            component={InviteMemberScreen}
            options={{ title: 'Invite someone', presentation: 'modal' }}
          />
          <Stack.Screen
            name="GroupInvitations"
            component={GroupInvitationsScreen}
            options={{ title: 'Invitations' }}
          />
          <Stack.Screen
            name="GroupAnalytics"
            component={GroupAnalyticsScreen}
            options={{ title: 'Group analytics' }}
          />
          <Stack.Screen
            name="GroupActivity"
            component={GroupActivityScreen}
            options={{ title: 'Activity' }}
          />
          <Stack.Screen
            name="GroupInvite"
            component={GroupInviteScreen}
            options={{ title: 'Invite people' }}
          />
          <Stack.Screen
            name="JoinGroup"
            component={JoinGroupScreen}
            options={{ title: 'Join a group', presentation: 'modal' }}
          />

          <Stack.Screen
            name="CreateList"
            component={CreateListScreen}
            options={{ title: 'New list', presentation: 'modal' }}
          />
          <Stack.Screen
            name="ListDetail"
            component={ListDetailScreen}
            options={{ title: 'List' }}
          />
          <Stack.Screen
            name="TaskDetail"
            component={TaskDetailScreen}
            options={{ title: 'Task' }}
          />
          <Stack.Screen
            name="CreateTask"
            component={CreateTaskScreen}
            options={{ title: 'Add item', presentation: 'modal' }}
          />
          <Stack.Screen
            name="EditTask"
            component={EditTaskScreen}
            options={{ title: 'Edit item', presentation: 'modal' }}
          />

          <Stack.Screen
            name="Notifications"
            component={NotificationsScreen}
            options={{ title: 'Notifications' }}
          />
          <Stack.Screen
            name="Invitations"
            component={InvitationsScreen}
            options={{ title: 'Your invitations' }}
          />
          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{ title: 'Edit profile' }}
          />
          <Stack.Screen
            name="ChangePhone"
            component={ChangePhoneScreen}
            options={{ title: 'Mobile number' }}
          />
          <Stack.Screen
            name="NotificationPreferences"
            component={NotificationPreferencesScreen}
            options={{ title: 'Notifications' }}
          />
          <Stack.Screen name="Help" component={HelpScreen} options={{ title: 'Help & support' }} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  );
}
