import { dayStamp } from './backup';

/** Days are text, as "2026-12-31", and months as "2026-12". At noon, so that no change of the clocks moves one to another day. */
export const dateOf = (day: string) => new Date(`${day}T12:00:00`);
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(v) && !Number.isNaN(+dateOf(v)) && dayStamp(+dateOf(v)) === v;

export function addDays(day: string, days: number): string {
  const date = dateOf(day);
  date.setDate(date.getDate() + days);
  return dayStamp(+date);
}

export const monthOf = (day: string) => day.slice(0, 7);
export function stepMonth(month: string, by: number): string {
  const date = dateOf(`${month}-01`);
  date.setMonth(date.getMonth() + by);
  return monthOf(dayStamp(+date));
}

export const dayName = (day: string) => dateOf(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** Closer than this, a day without its year can't be taken for one of another year. */
const NEAR = 183;

/** `overdue` says so, and leaves out the day of the week to make room for it. */
export function dueLabel(due: string, today: string, overdue = false): string {
  const near = { [addDays(today, -1)]: overdue ? 'yesterday' : 'Yesterday', [today]: 'Today', [addDays(today, 1)]: 'Tomorrow' };
  const close = due > addDays(today, -NEAR) && due < addDays(today, NEAR);
  const year = close || due.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  const weekday = overdue ? undefined : 'short';
  const day = near[due] ?? dateOf(due).toLocaleDateString(undefined, { weekday, month: 'short', day: 'numeric', year });
  return overdue ? `Overdue, ${day}` : day;
}
