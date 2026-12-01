import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TabParamList } from './types';
import { Icon, type IconName } from '../components/ui/Icon';
import { useAppStore } from '../store/appStore';
import { usePalette } from '../theme/palette';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { GroupsScreen } from '../screens/groups/GroupsScreen';
import { MyTasksScreen } from '../screens/tasks/MyTasksScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, IconName> = {
  Dashboard: 'home',
  Groups: 'users',
  MyTasks: 'check',
  Profile: 'user',
};

/**
 * Four tabs. Notifications live behind the bell in each tab's top bar, so the
 * badge is visible everywhere without spending a tab on it.
 */
export function TabNavigator() {
  const refreshBadges = useAppStore((state) => state.refreshBadges);
  const colors = usePalette();
  // Room for the labels plus the phone's home-indicator area, so nothing is clipped.
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  // Keep the bell's unread count current: on open, whenever the app comes back
  // to the foreground, and every 30 s while it's in use - so a new invitation
  // shows up without having to pull to refresh.
  useEffect(() => {
    void refreshBadges();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void refreshBadges();
    }, 30_000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshBadges();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [refreshBadges]);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', lineHeight: 14 },
        tabBarItemStyle: { paddingTop: 6 },
        tabBarStyle: {
          height: 58 + bottomInset,
          paddingBottom: bottomInset,
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarIcon: ({ focused }) => (
          <Icon
            name={ICONS[route.name]}
            size={22}
            color={focused ? colors.primary : colors.muted}
          />
        ),
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="Groups" component={GroupsScreen} />
      <Tab.Screen name="MyTasks" component={MyTasksScreen} options={{ title: 'My Tasks' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
