import { addDays, dateOf, monthOf, stepMonth } from './day';

/** On days of the week, Sunday being 0, or on a day of the month: its last one where it's too short. */
export type Repeat = { days: number[] } | { date: number };

/** In the order of the calendar. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];
export const EVERY_DAY: Repeat = { days: [0, 1, 2, 3, 4, 5, 6] };
export const WEEKDAYS: Repeat = { days: [1, 2, 3, 4, 5] };
export const weekdayOf = (day: string) => dateOf(day).getDay();
export const sameRepeat = (a: Repeat | null, b: Repeat | null) => JSON.stringify(a) === JSON.stringify(b);

/** As you choose it. */
export type RepeatChoice = 'none' | 'daily' | 'weekdays' | 'days' | 'month';
export const choiceOf = (repeat: Repeat | null): RepeatChoice =>
  repeat === null ? 'none' : 'date' in repeat ? 'month' : sameRepeat(repeat, EVERY_DAY) ? 'daily' : sameRepeat(repeat, WEEKDAYS) ? 'weekdays' : 'days';

/** The first day for it, from `day` on. */
export function firstOn(repeat: Repeat, day: string): string {
  if ('days' in repeat) {
    let next = day;
    while (!repeat.days.includes(weekdayOf(next))) next = addDays(next, 1);
    return next;
  }
  const inMonth = (month: string) => {
    const last = Number(addDays(`${stepMonth(month, 1)}-01`, -1).slice(8));
    return `${month}-${String(Math.min(repeat.date, last)).padStart(2, '0')}`;
  };
  const here = inMonth(monthOf(day));
  return here >= day ? here : inMonth(stepMonth(monthOf(day), 1));
}
export const isOn = (repeat: Repeat, day: string) => ('days' in repeat ? repeat.days.includes(weekdayOf(day)) : firstOn(repeat, day) === day);
export const nextAfter = (repeat: Repeat, day: string) => firstOn(repeat, addDays(day, 1));

// The first of November 2026 was a Sunday.
export const weekday = (day: number, weekday: 'short' | 'long') => dateOf(`2026-11-0${day + 1}`).toLocaleDateString(undefined, { weekday });

const ordinal = (n: number) => `${n}${(n % 100 > 10 && n % 100 < 14 ? undefined : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10]) ?? 'th'}`;
/** To go after "Repeats". */
export function repeatLabel(repeat: Repeat): string {
  if ('date' in repeat) return `every month on the ${ordinal(repeat.date)}`;
  if (sameRepeat(repeat, EVERY_DAY)) return 'every day';
  if (sameRepeat(repeat, WEEKDAYS)) return 'every weekday';
  const names = WEEK.filter((d) => repeat.days.includes(d)).map((d) => weekday(d, 'short'));
  return `every ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`;
}

export function sanitizeRepeat(raw: unknown): Repeat | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { days, date } = raw as Record<string, unknown>;
  if (Array.isArray(days)) {
    const valid = [0, 1, 2, 3, 4, 5, 6].filter((d) => days.includes(d));
    return valid.length > 0 ? { days: valid } : null;
  }
  return typeof date === 'number' && Number.isInteger(date) && date >= 1 && date <= 31 ? { date } : null;
}
