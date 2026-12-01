import { useState } from 'react';
import { Loading } from '../../components/ui/States';
import { TaskForm, type TaskFormValues } from '../../components/TaskForm';
import { useAsync } from '../../hooks/useAsync';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import * as tasksApi from '../../api/tasks.api';
import type { RootScreenProps } from '../../navigation/types';

export function CreateTaskScreen({ navigation, route }: RootScreenProps<'CreateTask'>) {
  const { listId, groupId, listTitle } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);

  const members = useAsync(() => groupsApi.listMembers(groupId), [groupId]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Saves the item; resolves true on success so the caller can move on. */
  const save = async (values: TaskFormValues): Promise<boolean> => {
    setSubmitting(true);
    setError(null);
    try {
      await tasksApi.createTask(listId, {
        title: values.title,
        description: values.description || null,
        quantity: values.quantity || null,
        priority: values.priority,
        dueDate: values.dueDate,
        assignedTo: values.assignedTo,
      });
      invalidate();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add the task. Please try again.');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  // Back to the list, where the new item now shows - no detour into its details.
  const onSubmit = async (values: TaskFormValues) => {
    if (await save(values)) navigation.goBack();
  };

  if (members.loading && !members.data) return <Loading />;

  return (
    <TaskForm
      members={members.data?.members ?? []}
      submitLabel="Add task"
      submitting={submitting}
      error={error}
      context={listTitle ? `Adding to ${listTitle}` : undefined}
      onSubmit={(values) => void onSubmit(values)}
      onCancel={() => navigation.goBack()}
    />
  );
}
