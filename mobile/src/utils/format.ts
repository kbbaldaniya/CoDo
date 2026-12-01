import {
  format,
  formatDistanceToNowStrict,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
} from 'date-fns';

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = parseISO(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2 hours ago", used in activity feeds and notifications. */
export function relativeTime(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '';
  return `${formatDistanceToNowStrict(date)} ago`;
}

/** "Today, 18:30" / "Tomorrow" / "12 Mar" - what a due date should read like. */
export function dueLabel(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return 'No due date';
  if (isToday(date)) return `Today, ${format(date, 'HH:mm')}`;
  if (isTomorrow(date)) return `Tomorrow, ${format(date, 'HH:mm')}`;
  if (isYesterday(date)) return `Yesterday, ${format(date, 'HH:mm')}`;
  return format(date, 'd MMM yyyy');
}

export function dateTimeLabel(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '-';
  return format(date, 'd MMM yyyy, HH:mm');
}

export function shortDate(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '';
  return format(date, 'd MMM');
}

export function hoursUntil(value: string | null | undefined): number | null {
  const date = toDate(value);
  if (!date) return null;
  return Math.round((date.getTime() - Date.now()) / 3_600_000);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

/** Deterministic avatar tint from a user id, so a person keeps the same colour. */
const AVATAR_TINTS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-sky-500',
  'bg-violet-500',
  'bg-teal-500',
  'bg-orange-500',
];

export function avatarTint(seed: number | string): string {
  const numeric =
    typeof seed === 'number'
      ? seed
      : seed.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return AVATAR_TINTS[Math.abs(numeric) % AVATAR_TINTS.length];
}
