import type {
  GroupRole,
  InvitationStatus,
  NotificationType,
  TaskPriority,
  TaskStatus,
} from '../types/api';

/**
 * The shape of the data in the Firebase Realtime Database.
 *
 *   profiles/{uid}                 public card: name, photo, last seen        (any signed-in user)
 *   users/{uid}                    private: email, phone, preferences, devices (owner only)
 *   userGroups/{uid}/{groupId}     true - which groups a person belongs to
 *   groups/{groupId}               group details                              (members)
 *   members/{groupId}/{uid}        role, email, push tokens, push preferences  (members)
 *   lists/{listId}                 a list, with its groupId                   (members of that group)
 *   tasks/{taskId}                 an item, with its groupId and listId       (members of that group)
 *   comments/{taskId}/{commentId}
 *   reactions/{taskId}/{uid}/{emoji}  true
 *   activity/{groupId}/{activityId}   audit trail
 *   invitations/{invitationId}     invitation by email                        (group admins + invitee)
 *   joinCodes/{code}               group preview for the QR / invite link     (any signed-in user, by code)
 *   notifications/{uid}/{id}       in-app notification centre                 (owner)
 *
 * Times are milliseconds since 1970 (server time where it matters).
 * Firebase drops null values, so every optional field may be missing.
 * The same layout is documented in firebase/database.rules.json.
 */

export interface ProfileRec {
  name: string;
  profileImage?: string | null;
  lastActiveAt?: number | null;
  deleted?: boolean;
}

export interface PreferenceRec {
  inApp: boolean;
  push: boolean;
}

export interface PrivateUserRec {
  email: string;
  phone?: string | null;
  createdAt: number;
  prefs?: Partial<Record<NotificationType, PreferenceRec>>;
  /** key -> Expo push token */
  devices?: Record<string, string>;
}

export interface GroupRec {
  title: string;
  description?: string | null;
  image?: string | null;
  color: string;
  icon: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  joinCode?: string | null;
}

export interface MemberRec {
  role: GroupRole;
  joinedAt: number;
  email: string;
  via: 'creator' | 'code' | 'invite';
  /** The join code or invitation used to get in (checked by the security rules). */
  code?: string;
  inviteId?: string;
  /** Copied from the member's own settings so others can notify them. */
  tokens?: Record<string, string>;
  prefs?: Partial<Record<NotificationType, PreferenceRec>>;
}

export interface ListRec {
  groupId: string;
  title: string;
  description?: string | null;
  color: string;
  position: number;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface TaskRec {
  groupId: string;
  listId: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: number | null;
  quantity?: string | null;
  createdBy: string;
  assignedTo?: string | null;
  assignedBy?: string | null;
  assignedAt?: number | null;
  completedAt?: number | null;
  completedBy?: string | null;
  completionNote?: string | null;
  completionPhoto?: string | null;
  commentCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CommentRec {
  userId: string;
  comment: string;
  createdAt: number;
}

export interface ActivityRec {
  actorId: string;
  action: string;
  taskId?: string | null;
  taskTitle?: string | null;
  listId?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  createdAt: number;
}

export interface InvitationRec {
  groupId: string;
  /** Lower-case; matched against the invitee's signed-in email. */
  email: string;
  role: GroupRole;
  status: InvitationStatus;
  invitedBy: string;
  inviterName: string;
  groupTitle: string;
  groupColor: string;
  groupImage?: string | null;
  createdAt: number;
  expiresAt: number;
  respondedAt?: number | null;
}

export interface JoinCodeRec {
  groupId: string;
  title: string;
  color: string;
  icon: string;
  description?: string | null;
  createdBy: string;
  createdAt: number;
}

export interface NotificationRec {
  type: NotificationType;
  title: string;
  message: string;
  actorId: string;
  groupId?: string | null;
  groupTitle?: string | null;
  taskId?: string | null;
  invitationId?: string | null;
  isRead: boolean;
  readAt?: number | null;
  createdAt: number;
}
