import { createElement } from 'react';

/**
 * Web only: an invisible browser date field laid over a button, so tapping
 * the button opens the phone's own date picker (the iOS wheel, Android's
 * calendar). The native DateTimePicker library draws nothing in a browser.
 * Render it inside a container with `position: relative`.
 */
export function WebDateInput({
  value,
  min,
  onPick,
  label = 'Pick a date',
}: {
  value: Date | null;
  min?: Date;
  onPick: (date: Date) => void;
  label?: string;
}) {
  return createElement('input', {
    type: 'date',
    'aria-label': label,
    value: value ? toInputValue(value) : '',
    min: min ? toInputValue(min) : undefined,
    onChange: (event: { target: { value: string } }) => {
      const [year, month, day] = event.target.value.split('-').map(Number);
      // "YYYY-MM-DD" is a local calendar day; build it without time-zone shifts.
      if (year && month && day) onPick(new Date(year, month - 1, day));
    },
    // Desktop browsers only open the calendar from its icon, so open it on any click.
    onClick: (event: { currentTarget: { showPicker?: () => void } }) => {
      try {
        event.currentTarget.showPicker?.();
      } catch {
        /* older browsers open it themselves */
      }
    },
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      opacity: 0,
      cursor: 'pointer',
      border: 0,
      margin: 0,
      padding: 0,
      // 16px stops iOS zooming the page when the field is tapped.
      fontSize: 16,
    },
  });
}

function toInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
