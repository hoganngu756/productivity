import { dayStamp } from '../../lib/backup';
import { addDays } from '../../lib/day';
import { createEvent, type CalendarEvent } from '../events/logic/event';

/** For tests: an event as the feed gives it, on each of its days. */
export function googleEvent(title: string, first: string, more: { start?: string; end?: string; last?: string; series?: string; place?: string; notes?: string; call?: string } = {}): CalendarEvent[] {
  const { start = null, end = null, last = first, series = title, place = '', notes = '', call = null } = more;
  const starts = +new Date(`${first}T${start ?? '00:00'}`);
  const ends = end ? +new Date(`${end < start! ? addDays(last, 1) : last}T${end}`) : start ? starts : +new Date(`${addDays(last, 1)}T00:00`);
  const events: CalendarEvent[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) {
    const isFirst = day === first;
    events.push({
      ...createEvent({ title, day, place, notes, start: isFirst ? start : null, end: first === last ? end : null }),
      id: `google:c:${series}:${first}:${day}`,
      updatedAt: 1,
      google: { calendar: 'Personal', series, allDay: !start, first: dayStamp(starts), last, starts, ends, call },
    });
  }
  return events;
}
