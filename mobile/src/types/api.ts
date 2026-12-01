/** The shapes the screens work with (built from Firebase data in src/api). Ids are Firebase keys. */

export type GroupRole = 'admin' | 'member';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled';
export type Presence = 'active' | 'inactive';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface UserSummary {
  id: string;
  name: string;
  profileImage: string | null;
  initials: string;
}

export interface User extends UserSummary {
  email: string;
  /** E.164, e.g. +919876543210. */
  phone: string | null;
  phoneVerified: boolean;
  emailVerified: boolean;
  presence: Presence;
  lastActiveAt: string | null;
}

export interface GroupStats {
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
  overdue: number;
}

export interface Group {
  id: string;
  title: string;
  description: string | null;
  image: string | null;
  color: string;
  icon: string;
  createdBy: string;
  myRole: GroupRole | null;
  memberCount: number;
  stats: GroupStats;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  profileImage: string | null;
  initials: string;
  role: GroupRole;
  presence: Presence;
  lastActiveAt: string | null;
  accountActive: boolean;
  joinedAt: string | null;
}

export interface Invitation {
  id: string;
  groupId: string;
  groupTitle: string | null;
  groupImage: string | null;
  groupColor: string | null;
  /** An invitation goes to an email or a mobile number (one of the two). */
  email: string | null;
  phone: string | null;
  role: GroupRole;
  status: InvitationStatus;
  invitedBy: string;
  inviterName: string | null;
  expiresAt: string | null;
  respondedAt: string | null;
  createdAt: string | null;
}

export interface TaskList {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  color: string;
  position: number;
  createdBy: string;
  creatorName: string | null;
  taskCount: number;
  completedCount: number;
  progress: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Task {
  id: string;
  listId: string;
  listTitle: string | null;
  groupId: string;
  groupTitle: string | null;
  groupColor: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  isOverdue: boolean;
  quantity: string | null;
  createdBy: UserSummary | null;
  assignedTo: UserSummary | null;
  assignedBy: { id: string; name: string } | null;
  assignedAt: string | null;
  completedAt: string | null;
  completionNote: string | null;
  /** Full https address of the photo (Cloudinary). */
  completionPhoto: string | null;
  commentCount: number;
  /** Made offline and not yet saved to the database. */
  unsynced?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface Comment {
  id: string;
  taskId: string;
  comment: string;
  author: UserSummary | null;
  createdAt: string | null;
}

export interface Activity {
  id: string;
  groupId: string;
  groupTitle: string | null;
  taskId: string | null;
  taskTitle: string | null;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  actor: UserSummary | null;
  summary: string;
  createdAt: string | null;
}

export type NotificationType =
  | 'task_assigned'
  | 'task_reassigned'
  | 'task_completed'
  | 'task_due_soon'
  | 'task_overdue'
  | 'comment_mention'
  | 'comment_added'
  | 'group_invitation'
  | 'invitation_accepted'
  | 'member_removed'
  | 'group_updated'
  | 'task_reaction';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  groupId: string | null;
  groupTitle: string | null;
  taskId: string | null;
  invitationId: string | null;
  actor: UserSummary | null;
  createdAt: string | null;
}

export interface NotificationPreference {
  type: NotificationType;
  inApp: boolean;
  push: boolean;
}

export interface ChartSlice {
  label: string;
  value: number;
  key: TaskStatus;
}

export interface GroupChartEntry {
  groupId: string;
  title: string;
  color: string;
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  completionRate: number;
}

export interface ActivityPoint {
  date: string;
  completed: number;
  created: number;
}

export interface DashboardPayload {
  summary: {
    totalGroups: number;
    totalTasks: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
    assignedToMe: number;
    createdByMe: number;
    completedByMe: number;
  };
  statusChart: ChartSlice[];
  priorityChart: Record<TaskPriority, number>;
  groupChart: GroupChartEntry[];
  activityChart: ActivityPoint[];
  recentActivity: Activity[];
}

export interface MemberWorkload {
  userId: string;
  name: string;
  profileImage: string | null;
  assigned: number;
  completed: number;
  pending: number;
  overdue: number;
}

export interface GroupAnalyticsPayload {
  summary: {
    totalTasks: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
    completionRate: number;
  };
  statusChart: ChartSlice[];
  priorityChart: Record<TaskPriority, number>;
  activityChart: ActivityPoint[];
  memberWorkload: MemberWorkload[];
}

export interface TaskFilters {
  status?: TaskStatus[];
  priority?: TaskPriority[];
  assignedTo?: string | 'me' | 'unassigned';
  createdBy?: string | 'me';
  overdue?: boolean;
  search?: string;
  sort?: 'created_at' | 'updated_at' | 'due_date' | 'priority' | 'status' | 'title';
  order?: 'asc' | 'desc';
}

/** One emoji on a task, with who used it (from GET /tasks/:id). */
export interface ReactionSummary {
  emoji: string;
  count: number;
  mine: boolean;
  names: string[];
}

export interface JoinLink {
  code: string | null;
  url: string | null;
}

export interface JoinPreview {
  group: {
    id: string;
    title: string;
    color: string;
    icon: string;
    description: string | null;
    memberCount: number;
  };
  alreadyMember: boolean;
}
