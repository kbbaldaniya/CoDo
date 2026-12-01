import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';

export type RootStackParamList = {
  /* auth */
  Login: undefined;
  Register: undefined;
  /** Email a password-reset link. */
  ForgotPassword: { email?: string } | undefined;

  /* main */
  Tabs: NavigatorScreenParams<TabParamList> | undefined;

  /* groups */
  /** `listId` opens that list's tab, e.g. right after creating it. */
  GroupDetail: { groupId: string; listId?: string };
  CreateGroup: undefined;
  EditGroup: { groupId: string };
  GroupMembers: { groupId: string };
  InviteMember: { groupId: string };
  GroupInvitations: { groupId: string };
  GroupAnalytics: { groupId: string };
  GroupActivity: { groupId: string };
  /** QR code and share link for joining the group. */
  GroupInvite: { groupId: string };
  /** Join a group by code, scanned QR, or a codo://join/<code> link. */
  JoinGroup: { code?: string } | undefined;

  /* lists & tasks */
  CreateList: { groupId: string };
  ListDetail: { listId: string; groupId: string; title?: string };
  TaskDetail: { taskId: string };
  CreateTask: { listId: string; groupId: string; listTitle?: string };
  EditTask: { taskId: string };

  /* notifications (opened from the bell in the top bar) */
  Notifications: undefined;

  /* profile */
  Invitations: undefined;
  EditProfile: undefined;
  /** Add or change the mobile number (a contact detail on the profile). */
  ChangePhone: undefined;
  NotificationPreferences: undefined;
  Help: undefined;
};

export type TabParamList = {
  Dashboard: undefined;
  Groups: undefined;
  MyTasks: { filter?: 'assigned' | 'created' | 'overdue' | 'pending' | 'completed' } | undefined;
  Profile: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

export type TabScreenProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;
