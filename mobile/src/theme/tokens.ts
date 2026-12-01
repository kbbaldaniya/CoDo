import type { TaskPriority, TaskStatus } from '../types/api';

/**
 * Tailwind class names, kept in one place so every screen renders a status or
 * priority the same way. Components consume these through `className` - there
 * are no inline styles or stylesheets in the app (§17).
 */
/**
 * Status styling from the design system (§11.1.6). People only ever see two
 * states - Pending (orange) and Completed (green); an older "in progress"
 * item simply reads as pending.
 */
export const statusMeta: Record<
  TaskStatus,
  { label: string; chip: string; dot: string; text: string }
> = {
  pending: {
    label: 'Pending',
    chip: 'bg-[#FFF1D8] dark:bg-[#F5A142]/15',
    dot: 'bg-status-pending',
    text: 'text-[#A87828] dark:text-[#F5C27A]',
  },
  in_progress: {
    label: 'Pending',
    chip: 'bg-[#FFF1D8] dark:bg-[#F5A142]/15',
    dot: 'bg-status-pending',
    text: 'text-[#A87828] dark:text-[#F5C27A]',
  },
  completed: {
    label: 'Completed',
    chip: 'bg-[#DDF5EA] dark:bg-[#3FBF8A]/15',
    dot: 'bg-status-completed',
    text: 'text-[#328C70] dark:text-[#83D9BD]',
  },
};

/** True for anything still to do (pending, or an older in-progress item). */
export const isOpen = (status: TaskStatus): boolean => status !== 'completed';

export const priorityMeta: Record<
  TaskPriority,
  { label: string; chip: string; dot: string; text: string }
> = {
  low: {
    label: 'Low',
    chip: 'bg-[#EFEDF3] dark:bg-[#777284]/25',
    dot: 'bg-priority-low',
    text: 'text-[#777284] dark:text-[#C9C4D6]',
  },
  medium: {
    label: 'Medium',
    chip: 'bg-[#DDEEFF] dark:bg-[#A9D5FA]/15',
    dot: 'bg-priority-medium',
    text: 'text-[#397CB6] dark:text-[#A9D5FA]',
  },
  high: {
    label: 'High',
    chip: 'bg-[#FFE4D8] dark:bg-[#FFC3A5]/15',
    dot: 'bg-priority-high',
    text: 'text-[#BA7657] dark:text-[#FFC3A5]',
  },
  urgent: {
    label: 'Urgent',
    chip: 'bg-[#FFE3E3] dark:bg-[#C45C65]/20',
    dot: 'bg-priority-urgent',
    text: 'text-[#C45C65] dark:text-[#E07F88]',
  },
};

/** Raw hex values, only for SVG charts which cannot take class names. */
export const chartColors = {
  pending: '#F5A142',
  in_progress: '#F5A142',
  completed: '#3FBF8A',
  overdue: '#C45C65',
  brand: '#8B78F6',
  brandSoft: '#D6CDFC',
  grid: '#EEEAF5',
  gridDark: '#443E59',
  low: '#A09BAC',
  medium: '#A9D5FA',
  high: '#FFB995',
  urgent: '#C45C65',
} as const;

/** Palette offered when creating a group. */
/**
 * Group colour identity (§11.1.5). Each group stores its icon/text colour; the
 * pastel background is the same colour at low opacity, so one value keeps the
 * group recognisable everywhere it appears.
 */
export const groupColors = [
  '#7057D9', // Home & Family
  '#328C70', // Grocery
  '#A87828', // Monthly Expenses
  '#397CB6', // Weekend Activities
  '#B85D83', // Cleaning
  '#BA7657', // Travel
];

export const groupIcons = [
  'home',
  'cart',
  'tools',
  'calendar',
  'sparkles',
  'bill',
  'trip',
  'users',
] as const;
