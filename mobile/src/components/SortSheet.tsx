import { Sheet, SheetOption } from './ui/Sheet';
import type { TaskFilters } from '../types/api';

type SortField = NonNullable<TaskFilters['sort']>;

const OPTIONS: { field: SortField; order: 'asc' | 'desc'; label: string; description: string }[] = [
  {
    field: 'created_at',
    order: 'desc',
    label: 'Newest first',
    description: 'Most recently added at the top',
  },
  {
    field: 'created_at',
    order: 'asc',
    label: 'Oldest first',
    description: 'The things that have been waiting longest',
  },
  {
    field: 'due_date',
    order: 'asc',
    label: 'Due date',
    description: 'Soonest deadline first, undated items last',
  },
  { field: 'priority', order: 'desc', label: 'Priority', description: 'Urgent down to low' },
  {
    field: 'status',
    order: 'asc',
    label: 'Status',
    description: 'Pending, then in progress, then completed',
  },
  { field: 'title', order: 'asc', label: 'Name (A–Z)', description: 'Alphabetical' },
];

interface Props {
  visible: boolean;
  sort: SortField;
  order: 'asc' | 'desc';
  onSelect: (sort: SortField, order: 'asc' | 'desc') => void;
  onClose: () => void;
}

/** Sort options for item lists (§5 LI-11). */
export function SortSheet({ visible, sort, order, onSelect, onClose }: Props) {
  return (
    <Sheet visible={visible} title="Sort items" onClose={onClose}>
      {OPTIONS.map((option) => (
        <SheetOption
          key={`${option.field}-${option.order}`}
          label={option.label}
          description={option.description}
          selected={sort === option.field && order === option.order}
          onPress={() => {
            onSelect(option.field, option.order);
            onClose();
          }}
        />
      ))}
    </Sheet>
  );
}
