import type ICALModule from 'ical.js';
import { dayStamp } from '../../../lib/backup';
import { addDays } from '../../../lib/day';
import { normalizeUrl } from '../../../lib/url';
import type { CalendarEvent } from '../../events';

type Component = InstanceType<typeof ICALModule.Component>;
type Time = InstanceType<typeof ICALModule.Time>;

interface Source {
  /** Of the calendar, here. */
  id: string;
  /** Whose calendar it is, to know what you declined. */
  owner: string;
  now?: number;
}
export interface Feed {
  name: string;
  events: CalendarEvent[];
}

const DAY = 24 * 60 * 60_000;
/** Each way from today. */
const RANGE = 365;
/** Of one series, in case its rule never ends. */
const MAX_REPEATS = 50_000;

/** Google's descriptions can have HTML in them. */
export function plainText(text: string): string {
  if (!/<\/?[a-z][^>]*>/i.test(text)) return text.trim();
  // Nothing in such a document runs or loads.
  const { body } = new DOMParser().parseFromString(text, 'text/html');
  body.querySelectorAll('script, style').forEach((el) => el.remove());
  for (const link of body.querySelectorAll('a')) {
    const href = link.getAttribute('href') ?? '';
    if (/^https?:/i.test(href) && link.textContent!.trim() !== href) link.append(` (${href})`);
  }
  body.querySelectorAll('br, p, div, li, h1, h2, h3').forEach((el) => el.after('\n'));
  return body.textContent!.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

const clock = (ms: number) => {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};
const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (time: Time) => `${time.year}-${pad(time.month)}-${pad(time.day)}`;
const text = (component: Component, name: string) => {
  const value = component.getFirstPropertyValue(name);
  return value === null ? '' : String(value);
};
const time = (component: Component, name: string) => component.getFirstPropertyValue(name) as Time | null;
const epoch = (value: Time) => value.toJSDate().getTime();

/** How long it takes: in days when it's for all day, or else in ms. */
function lengthOf(component: Component, start: Time): number {
  const end = time(component, 'dtend');
  const duration = component.getFirstPropertyValue('duration') as { toSeconds(): number } | null;
  if (!start.isDate) return Math.max(0, end ? epoch(end) - epoch(start) : (duration?.toSeconds() ?? 0) * 1000);
  // Both at midnight, in a time without changes of the clock.
  const days = end ? (end.toUnixTime() - start.toUnixTime()) / 86400 : (duration?.toSeconds() ?? 0) / 86400;
  return Math.max(1, Math.round(days));
}

/** Reads the feed of a Google calendar. Repeating events become one for each time. */
export async function readFeed(source: string, { id, owner, now = Date.now() }: Source): Promise<Feed> {
  // Only for those who connect a calendar.
  const { default: ICAL } = await import('ical.js');
  const calendar = new ICAL.Component(ICAL.parse(source) as unknown[]);
  if (calendar.name !== 'vcalendar') throw new Error('Not a calendar.');
  const name = text(calendar, 'x-wr-calname').trim() || 'Google Calendar';
  const today = dayStamp(now);
  const from = addDays(today, -RANGE);
  const to = addDays(today, RANGE);
  const events: CalendarEvent[] = [];

  const isDeclined = (component: Component) =>
    component.getAllProperties('attendee').some((guest) => {
      const who = String(guest.getFirstValue()).replace(/^mailto:/i, '');
      return guest.getFirstParameter('partstat') === 'DECLINED' && who.toLowerCase() === owner.toLowerCase();
    });

  /** What is the same each time. Read once, as it takes a while. */
  const details = (component: Component) => {
    const changed = time(component, 'last-modified');
    return {
      uid: text(component, 'uid'),
      call: normalizeUrl(text(component, 'x-google-conference')) || null,
      fields: {
        title: text(component, 'summary'),
        place: text(component, 'location').trim(),
        notes: plainText(text(component, 'description')),
        notesDoc: null,
        deletedAt: null,
        createdAt: 0,
        updatedAt: changed ? epoch(changed) : 0,
      },
    };
  };
  const read = new Map<Component, ReturnType<typeof details>>();

  /** Adds it for one time, on each of its days. `key` stays the same when that time is moved. */
  const add = (component: Component, start: Time, length: number, key: number) => {
    const allDay = start.isDate;
    const starts = allDay ? +new Date(`${dayOf(start)}T00:00`) : epoch(start);
    const first = allDay ? dayOf(start) : dayStamp(starts);
    // Something at night belongs to the evening it starts in.
    const last = allDay ? addDays(first, length - 1) : length < DAY ? first : dayStamp(starts + length - 1);
    const ends = allDay ? +new Date(`${addDays(last, 1)}T00:00`) : starts + length;
    if (last < from || first > to) return;
    if (!read.has(component)) read.set(component, details(component));
    const { uid, call, fields } = read.get(component)!;
    const occurrence = `google:${id}:${uid}:${key}`;
    const shared = { ...fields, google: { calendar: name, series: `google:${id}:${uid}`, allDay, first, last, starts, ends, call } };
    for (let day = first < from ? from : first; day <= last && day <= to; day = addDays(day, 1)) {
      const timed = !allDay && day === first;
      events.push({
        ...shared,
        id: `${occurrence}:${day}`,
        day,
        start: timed ? clock(starts) : null,
        end: timed && first === last && length > 0 ? clock(ends) : null,
      });
    }
  };

  // A series is one component, and one more for each time that was changed.
  const series = new Map<string, Component[]>();
  for (const component of calendar.getAllSubcomponents('vevent')) {
    const uid = text(component, 'uid');
    series.set(uid, [...(series.get(uid) ?? []), component]);
  }
  for (const components of series.values()) {
    const changed = new Set<number>();
    for (const component of [...components].sort((a, b) => Number(b.hasProperty('recurrence-id')) - Number(a.hasProperty('recurrence-id')))) {
      try {
        const replaces = time(component, 'recurrence-id');
        if (replaces) changed.add(epoch(replaces));
        const start = time(component, 'dtstart');
        if (!start || text(component, 'status').toUpperCase() === 'CANCELLED' || isDeclined(component)) continue;
        const length = lengthOf(component, start);
        if (replaces) {
          add(component, start, length, epoch(replaces));
          continue;
        }
        const repeats = new ICAL.RecurExpansion({ component, dtstart: start });
        for (let i = 0; i < MAX_REPEATS; i += 1) {
          const next = repeats.next();
          if (!next || dayOf(next) > addDays(to, 1)) break;
          if (!changed.has(epoch(next))) add(component, next, length, epoch(next));
        }
      } catch (error) {
        // The others can still be shown.
        console.warn('An event from Google Calendar couldn’t be read.', error);
      }
    }
  }
  const order = (e: CalendarEvent) => `${e.day} ${e.start ?? ''}`;
  return { name, events: events.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0)) };
}
