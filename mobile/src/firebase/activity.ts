import { newId } from '../api/client';
import type { Activity, User } from '../types/api';
import type { ActivityRec, ProfileRec } from './model';
import { displayName, summaryOf, toIso } from './people';

/** The write for one audit-trail entry, to merge into the action's own write. */
export function activityWrite(
  groupId: string,
  entry: Omit<ActivityRec, 'createdAt'>,
): Record<string, ActivityRec> {
  const id = newId(`activity/${groupId}`);
  return { [`activity/${groupId}/${id}`]: { ...entry, createdAt: Date.now() } };
}

function statusLabel(value: string | null | undefined): string {
  switch (value) {
    case 'pending':
      return 'Pending';
    case 'in_progress':
      return 'In Progress';
    case 'completed':
      return 'Completed';
    default:
      return value ?? 'unknown';
  }
}

/**
 * The sentence shown on the timeline. The viewer's own name reads as
 * "You" / "you" / "yourself" / "your".
 */
export function describe(
  row: ActivityRec,
  profiles: Map<string, ProfileRec | null>,
  viewer: Pick<User, 'id' | 'name' | 'email'> | null,
): string {
  const actorIsViewer = viewer != null && row.actorId === viewer.id;
  const actor = actorIsViewer ? 'You' : displayName(profiles.get(row.actorId));
  const isViewer = (value: string | null | undefined): boolean =>
    viewer != null &&
    value != null &&
    (value === viewer.name || value.toLowerCase() === viewer.email.toLowerCase());
  const target = (fallback: string): string => {
    if (!isViewer(row.newValue)) return row.newValue ?? fallback;
    return actorIsViewer ? 'yourself' : 'you';
  };
  const task = row.taskTitle ? `"${row.taskTitle}"` : 'an item';

  switch (row.action) {
    case 'task_created':
      return `${actor} added ${task}`;
    case 'task_updated':
      return `${actor} updated ${task}`;
    case 'task_assigned':
      return `${actor} assigned ${task} to ${target('a member')}`;
    case 'task_unassigned':
      return `${actor} removed the assignee from ${task}`;
    case 'task_status_changed':
      return `${actor} moved ${task} from ${statusLabel(row.oldValue)} to ${statusLabel(row.newValue)}`;
    case 'task_priority_changed':
      return `${actor} changed the priority of ${task} to ${row.newValue ?? 'medium'}`;
    case 'task_due_date_changed':
      return `${actor} ${row.newValue ? `set the due date of ${task}` : `cleared the due date of ${task}`}`;
    case 'task_deleted':
      return `${actor} deleted ${task}`;
    case 'comment_added':
      return `${actor} commented on ${task}`;
    case 'list_created':
      return `${actor} created the list "${row.newValue ?? ''}"`;
    case 'list_updated':
      return `${actor} updated the list "${row.newValue ?? ''}"`;
    case 'list_deleted':
      return `${actor} deleted the list "${row.oldValue ?? ''}"`;
    case 'member_joined':
      return isViewer(row.newValue) || (row.newValue == null && actorIsViewer)
        ? 'You joined the group'
        : `${row.newValue ?? actor} joined the group`;
    case 'member_left':
      return `${actor} left the group`;
    case 'member_removed':
      return `${actor} removed ${target('a member')} from the group`;
    case 'member_role_changed':
      return isViewer(row.newValue)
        ? `${actor} changed ${actorIsViewer ? 'your own' : 'your'} role`
        : `${actor} changed ${row.newValue ?? 'a member'}'s role`;
    case 'group_created':
      return `${actor} created the group`;
    case 'group_updated':
      return `${actor} updated the group details`;
    case 'invitation_sent':
      return `${actor} invited ${target('someone')}`;
    default:
      return `${actor} made a change`;
  }
}

export function mapActivity(
  id: string,
  groupId: string,
  groupTitle: string | null,
  row: ActivityRec,
  profiles: Map<string, ProfileRec | null>,
  viewer: Pick<User, 'id' | 'name' | 'email'> | null,
): Activity {
  return {
    id,
    groupId,
    groupTitle,
    taskId: row.taskId ?? null,
    taskTitle: row.taskTitle ?? null,
    action: row.action,
    oldValue: row.oldValue ?? null,
    newValue: row.newValue ?? null,
    actor: summaryOf(row.actorId, profiles),
    summary: describe(row, profiles, viewer),
    createdAt: toIso(row.createdAt),
  };
}
