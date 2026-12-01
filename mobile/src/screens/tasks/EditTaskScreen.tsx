import { useState } from 'react';
import { ErrorState, Loading } from '../../components/ui/States';
import { TaskForm, type TaskFormValues } from '../../components/TaskForm';
import { useAsync } from '../../hooks/useAsync';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import * as tasksApi from '../../api/tasks.api';
import type { RootScreenProps } from '../../navigation/types';

export function EditTaskScreen({ navigation, route }: RootScreenProps<'EditTask'>) {
  const { taskId } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);

  const task = useAsync(() => tasksApi.getTask(taskId), [taskId]);
  const groupId = task.data?.task.groupId;
  const members = useAsync(
    () => (groupId ? groupsApi.listMembers(groupId) : Promise.resolve({ members: [] })),
    [groupId],
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (values: TaskFormValues) => {
    setSubmitting(true);
    setError(null);
    try {
      await tasksApi.updateTask(taskId, {
        title: values.title,
        description: values.description || null,
        quantity: values.quantity || null,
        priority: values.priority,
        dueDate: values.dueDate,
      });
      // Assignment has its own endpoint so the right person gets notified.
      if ((task.data?.task.assignedTo?.id ?? null) !== values.assignedTo) {
        await tasksApi.assignTask(taskId, values.assignedTo);
      }
      invalidate();
      navigation.goBack();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your changes.');
    } finally {
      setSubmitting(false);
    }
  };

  if (task.loading && !task.data) return <Loading />;
  if (task.error && !task.data) return <ErrorState error={task.error} onRetry={task.reload} />;

  const current = task.data?.task;
  if (!current) return null;

  return (
    <TaskForm
      members={members.data?.members ?? []}
      submitLabel="Save changes"
      submitting={submitting}
      error={error}
      context={current.listTitle ? `In ${current.listTitle}` : undefined}
      initial={{
        title: current.title,
        description: current.description ?? '',
        quantity: current.quantity ?? '',
        priority: current.priority,
        dueDate: current.dueDate,
        assignedTo: current.assignedTo?.id ?? null,
      }}
      onSubmit={onSubmit}
      onCancel={() => navigation.goBack()}
    />
  );
}
