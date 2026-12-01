import { patchCache } from './cache';
import type { Comment, Task } from '../types/api';

/**
 * Applies offline changes to the saved screens, so a task completed or added
 * without a connection shows up everywhere straight away.
 */

type Paged<T> = { items: T[]; meta?: { total?: number } & Record<string, unknown> };

function isPaged(data: unknown): data is Paged<unknown> {
  return typeof data === 'object' && data !== null && Array.isArray((data as Paged<unknown>).items);
}

function isTaskLike(value: unknown): value is Task {
  return typeof value === 'object' && value !== null && 'listId' in value && 'title' in value;
}

/** Updates one task in every saved list and on its own saved screen. */
export function patchTaskEverywhere(taskId: string, changes: Partial<Task>): void {
  patchCache((_key, data) => {
    if (isPaged(data) && data.items.some((item) => isTaskLike(item) && item.id === taskId)) {
      return {
        ...data,
        items: data.items.map((item) =>
          isTaskLike(item) && item.id === taskId ? { ...item, ...changes } : item,
        ),
      };
    }
    const detail = data as { task?: unknown } | null;
    if (detail && isTaskLike(detail.task) && detail.task.id === taskId) {
      return { ...detail, task: { ...detail.task, ...changes } };
    }
    return undefined;
  });
}

/** Puts a not-yet-synced task at the top of its list's saved first page. */
export function addTaskToList(listId: string, task: Task): void {
  patchCache((key, data) => {
    if (!key.startsWith(`/lists/${listId}/tasks`) || !isPaged(data)) return undefined;
    if (/[?&]page=(?!1\b)/.test(key)) return undefined;
    return { ...data, items: [task, ...data.items] };
  });
}

/** Shows a not-yet-synced comment under its task. */
export function addCommentToTask(taskId: string, comment: Comment): void {
  patchCache((key, data) => {
    if (key.startsWith(`/tasks/${taskId}/comments`) && isPaged(data)) {
      return { ...data, items: [...data.items, comment] };
    }
    return undefined;
  });
}
