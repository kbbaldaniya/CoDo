import * as Notifications from 'expo-notifications';
import * as tasksApi from '../api/tasks.api';
import * as notificationsApi from '../api/notifications.api';

/**
 * Due-date reminders scheduled on the phone itself, replacing the server's
 * reminder job (free, and they still fire with no connection). Covers items
 * assigned to the signed-in person that are not done yet.
 */

const DUE_SOON_BEFORE_MS = 24 * 60 * 60 * 1000;
/** iOS keeps at most 64 scheduled notifications per app. */
const MAX_SCHEDULED = 50;

let running: Promise<void> | null = null;

export function syncReminders(): Promise<void> {
  running = running ?? doSync().finally(() => (running = null));
  return running;
}

async function doSync(): Promise<void> {
  try {
    const [{ items }, { preferences }] = await Promise.all([
      tasksApi.listMyTasks({ status: ['pending', 'in_progress'], sort: 'due_date', order: 'asc' }, 1, 200),
      notificationsApi.getPreferences(),
    ]);
    const wants = (type: 'task_due_soon' | 'task_overdue') =>
      preferences.find((pref) => pref.type === type)?.push !== false;

    // Replace what we scheduled last time.
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((item) => item.content.data?.kind === 'reminder')
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    );

    const now = Date.now();
    let count = 0;
    for (const task of items) {
      if (count >= MAX_SCHEDULED) break;
      const due = task.dueDate ? new Date(task.dueDate).getTime() : NaN;
      if (!Number.isFinite(due) || due <= now) continue;
      const where = task.groupTitle ?? 'your group';
      const data = { kind: 'reminder', taskId: task.id, groupId: task.groupId };

      if (wants('task_due_soon')) {
        const at = Math.max(due - DUE_SOON_BEFORE_MS, now + 60_000);
        if (at < due) {
          await Notifications.scheduleNotificationAsync({
            content: { title: 'Task due soon', body: `"${task.title}" in ${where} is due soon.`, data },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
          });
          count += 1;
        }
      }
      if (wants('task_overdue') && count < MAX_SCHEDULED) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Task overdue', body: `"${task.title}" in ${where} is past its due date.`, data },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(due + 60_000) },
        });
        count += 1;
      }
    }
  } catch {
    /* reminders are best-effort */
  }
}

export async function clearReminders(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((item) => item.content.data?.kind === 'reminder')
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    );
  } catch {
    /* nothing scheduled */
  }
}
