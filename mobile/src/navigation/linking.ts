import * as Linking from 'expo-linking';
import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParamList } from './types';

/**
 * Deep links let a push notification or an invitation e-mail open the right
 * screen directly (§7, §4 GR-04).
 */
export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/'), 'codo://', 'https://codo-e3f29.web.app'],
  config: {
    screens: {
      Login: 'login',
      Tabs: {
        screens: {
          Dashboard: 'dashboard',
          Groups: 'groups',
          MyTasks: 'my-tasks',
          Profile: 'profile',
        },
      },
      Notifications: 'notifications',
      JoinGroup: 'join/:code',
      Invitations: 'invitation/:token',
      GroupDetail: 'group/:groupId',
      TaskDetail: 'task/:taskId',
    },
  },
};
