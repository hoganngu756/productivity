import { dayStamp } from '../../../lib/backup';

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
