/**
 * Quick add: turns one line of text into a task.
 *
 *   "Milk 2 litres tomorrow @Priya !high"
 *     -> title "Milk", quantity "2 litres", due tomorrow, assigned to Priya, high priority
 *
 * Recognised pieces are removed from the title. Anything not recognised stays
 * in the title, so typing a normal name always works.
 */
import type { TaskPriority } from '../types/api';

export interface QuickAddPerson {
  id: string;
  name: string;
}

export interface QuickAddResult {
  title: string;
  quantity: string | null;
  dueDate: string | null;
  /** Human wording for the date that was found, e.g. "Tomorrow" or "Fri". */
  dueLabel: string | null;
  assignee: QuickAddPerson | null;
  priority: TaskPriority | null;
  /** True when anything at all was picked out of the text. */
  matched: boolean;
}

/**
 * Due dates are about the day, not the minute: use 6 pm, or the end of the
 * day if 6 pm has already passed, so nothing is overdue the moment it's added.
 */
export function dueOn(day: Date, now: Date = new Date()): string {
  const date = new Date(day);
  date.setHours(18, 0, 0, 0);
  if (date.getTime() <= now.getTime()) date.setHours(23, 59, 0, 0);
  return date.toISOString();
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const WEEKDAY_SHORT = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const UNITS =
  'kg|kgs|g|gm|gms|grams?|l|ltr|litres?|liters?|ml|pcs|pieces?|packs?|packets?|bottles?|boxes|box|dozen|loaf|loaves|cans?|bags?|rolls?';

const PRIORITY_WORDS: Record<string, TaskPriority> = {
  urgent: 'urgent',
  high: 'high',
  medium: 'medium',
  normal: 'medium',
  low: 'low',
};

function addDays(base: Date, days: number): Date {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return date;
}

function weekdayIndex(word: string): number {
  const lower = word.toLowerCase();
  const full = WEEKDAYS.indexOf(lower);
  if (full >= 0) return full;
  return WEEKDAY_SHORT.indexOf(lower.slice(0, 3));
}

/** Next occurrence of a weekday (today counts only if it's still before 6 pm). */
function nextWeekday(now: Date, target: number): Date {
  let diff = (target - now.getDay() + 7) % 7;
  if (diff === 0 && now.getHours() >= 18) diff = 7;
  return addDays(now, diff);
}

function weekday(now: Date, word: string): { date: Date; label: string } | null {
  const index = weekdayIndex(word);
  if (index < 0) return null;
  const name = WEEKDAYS[index]!;
  return { date: nextWeekday(now, index), label: name.charAt(0).toUpperCase() + name.slice(1, 3) };
}

interface DateMatch {
  date: Date;
  label: string;
  pattern: RegExp;
}

/** Tries each date phrase in turn; the first match wins. */
function findDate(text: string, now: Date): DateMatch | null {
  const candidates: {
    pattern: RegExp;
    resolve: (m: RegExpMatchArray) => { date: Date; label: string } | null;
  }[] = [
    {
      pattern: /\b(?:by\s+|on\s+)?day after tomorrow\b/i,
      resolve: () => ({ date: addDays(now, 2), label: 'Day after tomorrow' }),
    },
    {
      pattern: /\b(?:by\s+)?(?:today|tonight|tonite)\b/i,
      resolve: () => ({ date: now, label: 'Today' }),
    },
    {
      pattern: /\b(?:by\s+)?(?:tomorrow|tmrw|tmr|tomorow)\b/i,
      resolve: () => ({ date: addDays(now, 1), label: 'Tomorrow' }),
    },
    {
      pattern: /\b(?:by\s+)?(?:next week)\b/i,
      resolve: () => ({ date: addDays(now, 7), label: 'Next week' }),
    },
    {
      pattern: /\bin\s+(\d{1,2})\s+(days?|weeks?)\b/i,
      resolve: (m) => {
        const amount = Number(m[1]);
        const days = /week/i.test(m[2] ?? '') ? amount * 7 : amount;
        if (!amount) return null;
        return { date: addDays(now, days), label: `In ${days} ${days === 1 ? 'day' : 'days'}` };
      },
    },
    {
      // Full day names anywhere: "friday", "by monday", "next saturday".
      pattern:
        /\b(?:(?:by|on|next)\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
      resolve: (m) => weekday(now, m[1] ?? ''),
    },
    {
      // Short names only after "on"/"by", so "Sun cream" stays a title.
      pattern: /\b(?:by|on)\s+(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)\b/i,
      resolve: (m) => weekday(now, m[1] ?? ''),
    },
    {
      // 25/12 or 25-12 (day first)
      pattern: /\b(?:by\s+|on\s+)?(\d{1,2})[/-](\d{1,2})\b/,
      resolve: (m) => {
        const day = Number(m[1]);
        const month = Number(m[2]) - 1;
        if (day < 1 || day > 31 || month < 0 || month > 11) return null;
        return yearAhead(now, month, day);
      },
    },
    {
      // 25 dec / 25th december
      pattern:
        /\b(?:by\s+|on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/i,
      resolve: (m) =>
        yearAhead(now, MONTHS.indexOf((m[2] ?? '').slice(0, 3).toLowerCase()), Number(m[1])),
    },
    {
      // dec 25 / december 25th
      pattern:
        /\b(?:by\s+|on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/i,
      resolve: (m) =>
        yearAhead(now, MONTHS.indexOf((m[1] ?? '').slice(0, 3).toLowerCase()), Number(m[2])),
    },
  ];

  for (const candidate of candidates) {
    const match = text.match(candidate.pattern);
    if (!match) continue;
    const resolved = candidate.resolve(match);
    if (resolved) return { ...resolved, pattern: candidate.pattern };
  }
  return null;
}

/** A day/month without a year means the next time that date comes round. */
function yearAhead(now: Date, month: number, day: number): { date: Date; label: string } | null {
  if (month < 0 || day < 1 || day > 31) return null;
  const date = new Date(now.getFullYear(), month, day);
  if (date.getMonth() !== month) return null; // e.g. 31 Feb
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date < startOfToday) date.setFullYear(date.getFullYear() + 1);
  return {
    date,
    label: `${day} ${MONTHS[month]!.charAt(0).toUpperCase()}${MONTHS[month]!.slice(1)}`,
  };
}

/** "@pri" / "@Priya" / "@priya.n" -> the member whose first or full name matches. */
function findPerson(
  text: string,
  people: QuickAddPerson[],
  me: QuickAddPerson | null,
): { person: QuickAddPerson; raw: string } | null {
  const mentions = text.matchAll(/(^|\s)@([\p{L}][\p{L}\p{N}_.'-]*)/gu);
  for (const mention of mentions) {
    const handle = (mention[2] ?? '').toLowerCase().replace(/[.'-]+$/, '');
    if (!handle) continue;
    if ((handle === 'me' || handle === 'myself') && me)
      return { person: me, raw: `@${mention[2]}` };
    const exact = people.find(
      (p) => p.name.toLowerCase() === handle || p.name.split(/\s+/)[0]!.toLowerCase() === handle,
    );
    const partial = exact ?? people.find((p) => p.name.toLowerCase().startsWith(handle));
    if (partial) return { person: partial, raw: `@${mention[2]}` };
  }
  return null;
}

function tidy(title: string): string {
  return title
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[\s,;:-]+|[\s,;:-]+$/g, '')
    .trim();
}

/**
 * Parses one line of quick-add text. `people` is the group's members; `me` is
 * the signed-in user (for "@me"). `now` is injectable for tests.
 */
export function parseQuickAdd(
  input: string,
  people: QuickAddPerson[],
  me: QuickAddPerson | null = null,
  now: Date = new Date(),
): QuickAddResult {
  let text = ` ${input} `;
  let matched = false;

  // @person
  let assignee: QuickAddPerson | null = null;
  const person = findPerson(text, people, me);
  if (person) {
    assignee = person.person;
    text = text.replace(person.raw, ' ');
    matched = true;
  }

  // !priority / !! / !!!
  let priority: TaskPriority | null = null;
  const bang = text.match(/(^|\s)(!{1,3})([a-z]+)?(?=\s)/i);
  if (bang) {
    const word = (bang[3] ?? '').toLowerCase();
    const fromWord = word ? PRIORITY_WORDS[word] : undefined;
    if (fromWord || !word) {
      priority =
        fromWord ?? (bang[2]!.length >= 3 ? 'urgent' : bang[2]!.length === 2 ? 'high' : 'high');
      text = text.replace(bang[0], ' ');
      matched = true;
    }
  }

  // Due date
  let dueDate: string | null = null;
  let dueLabelText: string | null = null;
  const date = findDate(text, now);
  if (date) {
    dueDate = dueOn(date.date, now);
    dueLabelText = date.label;
    text = text.replace(date.pattern, ' ');
    matched = true;
  }

  // Quantity: "2 kg", "500g", "x3", "3x"
  let quantity: string | null = null;
  const unit = text.match(
    new RegExp(`(^|\\s)(\\d+(?:[.,]\\d+)?)\\s?(${UNITS})(?=\\s|[,.]|$)`, 'i'),
  );
  const times = text.match(/(^|\s)(?:x\s?(\d{1,4})|(\d{1,4})\s?x)(?=\s|$)/i);
  if (unit) {
    quantity = `${unit[2]} ${unit[3]}`;
    text = text.replace(unit[0], ' ');
    matched = true;
  } else if (times) {
    quantity = `${times[2] ?? times[3]}`;
    text = text.replace(times[0], ' ');
    matched = true;
  }

  return {
    title: tidy(text),
    quantity,
    dueDate,
    dueLabel: dueLabelText,
    assignee,
    priority,
    matched,
  };
}
