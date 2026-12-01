import { View } from 'react-native';
import { Chip, ChipRow } from './ui/Chip';
import type { TaskPriority, TaskStatus } from '../types/api';

export interface TaskFilterState {
  status: TaskStatus[];
  priority: TaskPriority[];
  overdue: boolean;
  scope?: 'assigned' | 'created' | 'all';
}

interface Props {
  value: TaskFilterState;
  onChange: (next: TaskFilterState) => void;
  /** Shows the assigned/created/all switch on the My Tasks tab. */
  showScope?: boolean;
  counts?: Partial<Record<TaskStatus | 'overdue', number>>;
}

/** Two states only; "Pending" also covers older in-progress items. */
const STATUSES: { key: TaskStatus; label: string; values: TaskStatus[] }[] = [
  { key: 'pending', label: 'Pending', values: ['pending', 'in_progress'] },
  { key: 'completed', label: 'Completed', values: ['completed'] },
];

const PRIORITIES: { key: TaskPriority; label: string }[] = [
  { key: 'urgent', label: 'Urgent' },
  { key: 'high', label: 'High' },
  { key: 'medium', label: 'Medium' },
  { key: 'low', label: 'Low' },
];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** Filter chips for status, priority, overdue and scope (§5 LI-11, §6). */
export function TaskFilterBar({ value, onChange, showScope = false, counts }: Props) {
  return (
    <View>
      {showScope ? (
        <ChipRow className="mb-1">
          <Chip
            label="Assigned to you"
            selected={value.scope === 'assigned'}
            onPress={() => onChange({ ...value, scope: 'assigned' })}
          />
          <Chip
            label="Added by you"
            selected={value.scope === 'created'}
            onPress={() => onChange({ ...value, scope: 'created' })}
          />
          <Chip
            label="Everything"
            selected={value.scope === 'all'}
            onPress={() => onChange({ ...value, scope: 'all' })}
          />
        </ChipRow>
      ) : null}

      <ChipRow>
        <Chip
          label="Overdue"
          selected={value.overdue}
          count={counts?.overdue}
          onPress={() => onChange({ ...value, overdue: !value.overdue })}
        />
        {STATUSES.map((status) => (
          <Chip
            key={status.key}
            label={status.label}
            count={counts?.[status.key]}
            selected={value.status.includes(status.key)}
            onPress={() => {
              const selected = value.status.includes(status.key);
              const rest = value.status.filter((item) => !status.values.includes(item));
              onChange({ ...value, status: selected ? rest : [...rest, ...status.values] });
            }}
          />
        ))}
        {PRIORITIES.map((priority) => (
          <Chip
            key={priority.key}
            label={priority.label}
            selected={value.priority.includes(priority.key)}
            onPress={() => onChange({ ...value, priority: toggle(value.priority, priority.key) })}
          />
        ))}
      </ChipRow>
    </View>
  );
}

export const defaultFilters: TaskFilterState = {
  status: [],
  priority: [],
  overdue: false,
  scope: 'assigned',
};
