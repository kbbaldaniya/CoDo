import type {
  ActivityPoint,
  ChartSlice,
  DashboardPayload,
  GroupAnalyticsPayload,
  MemberWorkload,
  TaskPriority,
} from '../types/api';
import type { TaskRec } from './model';
import { isOverdue, statsOf, type GroupBundle } from './groupData';
import { displayName, loadProfiles } from './people';

/** Dashboard and group charts, worked out on the phone from the group's tasks. */

function dayKey(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function activityChart(tasks: TaskRec[], days: number): ActivityPoint[] {
  const safeDays = Math.min(Math.max(days, 1), 90);
  const buckets = new Map<string, ActivityPoint>();
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const key = dayKey(today.getTime() - i * 86_400_000);
    buckets.set(key, { date: key, completed: 0, created: 0 });
  }
  for (const task of tasks) {
    const created = buckets.get(dayKey(task.createdAt));
    if (created) created.created += 1;
    if (task.completedAt) {
      const done = buckets.get(dayKey(task.completedAt));
      if (done) done.completed += 1;
    }
  }
  return [...buckets.values()];
}

export function statusChart(tasks: TaskRec[]): ChartSlice[] {
  const stats = statsOf(tasks);
  return [
    { label: 'Pending', value: stats.pending, key: 'pending' },
    { label: 'In Progress', value: stats.inProgress, key: 'in_progress' },
    { label: 'Completed', value: stats.completed, key: 'completed' },
  ];
}

export function priorityChart(tasks: TaskRec[]): Record<TaskPriority, number> {
  const chart: Record<TaskPriority, number> = { low: 0, medium: 0, high: 0, urgent: 0 };
  for (const task of tasks) {
    if (task.status !== 'completed') chart[task.priority] += 1;
  }
  return chart;
}

export async function analyticsFor(bundle: GroupBundle, days: number): Promise<GroupAnalyticsPayload> {
  const tasks = bundle.tasks.map(([, task]) => task);
  const stats = statsOf(tasks);
  const profiles = await loadProfiles(Object.keys(bundle.members));
  const now = Date.now();

  const memberWorkload: MemberWorkload[] = Object.keys(bundle.members)
    .map((uid) => {
      const mine = tasks.filter((task) => task.assignedTo === uid);
      const profile = profiles.get(uid);
      return {
        userId: uid,
        name: displayName(profile),
        profileImage: profile?.profileImage ?? null,
        assigned: mine.length,
        completed: mine.filter((task) => task.status === 'completed').length,
        pending: mine.filter((task) => task.status !== 'completed').length,
        overdue: mine.filter((task) => isOverdue(task, now)).length,
      };
    })
    .sort((a, b) => b.assigned - a.assigned || a.name.localeCompare(b.name));

  return {
    summary: {
      totalTasks: stats.total,
      pending: stats.pending,
      inProgress: stats.inProgress,
      completed: stats.completed,
      overdue: stats.overdue,
      completionRate: stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0,
    },
    statusChart: statusChart(tasks),
    priorityChart: priorityChart(tasks),
    activityChart: activityChart(tasks, days),
    memberWorkload,
  };
}

export function dashboardFor(
  bundles: GroupBundle[],
  uid: string,
  days: number,
): Omit<DashboardPayload, 'recentActivity'> {
  const tasks = bundles.flatMap((bundle) => bundle.tasks.map(([, task]) => task));
  const stats = statsOf(tasks);
  return {
    summary: {
      totalGroups: bundles.length,
      totalTasks: stats.total,
      pending: stats.pending,
      inProgress: stats.inProgress,
      completed: stats.completed,
      overdue: stats.overdue,
      assignedToMe: tasks.filter((task) => task.assignedTo === uid && task.status !== 'completed')
        .length,
      createdByMe: tasks.filter((task) => task.createdBy === uid).length,
      completedByMe: tasks.filter((task) => task.completedBy === uid).length,
    },
    statusChart: statusChart(tasks),
    priorityChart: priorityChart(tasks),
    groupChart: bundles
      .map((bundle) => {
        const own = bundle.tasks.map(([, task]) => task);
        const s = statsOf(own);
        return {
          groupId: bundle.id,
          title: bundle.group.title,
          color: bundle.group.color,
          total: s.total,
          completed: s.completed,
          pending: s.pending,
          inProgress: s.inProgress,
          overdue: s.overdue,
          completionRate: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 12),
    activityChart: activityChart(tasks, days),
  };
}
