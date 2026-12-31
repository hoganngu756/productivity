import type ICALModule from 'ical.js';
import { dayStamp } from '../../../lib/backup';
import { addDays } from '../../../lib/day';
import { normalizeUrl } from '../../../lib/url';
import type { CalendarEvent, FeedInfo } from '../../events';
import { readCalendars } from './parse';

type Component = InstanceType<typeof ICALModule.Component>;
type Time = InstanceType<typeof ICALModule.Time>;

/** An event as its calendar has it. Where it's from and its color are added when it's shown. */
export type FeedEvent = Omit<CalendarEvent, 'feed'> & { feed: Omit<FeedInfo, 'service' | 'color' | 'calendar'> };

interface Source {
  /** Of the calendar, here. */
  id: string;
  /** Whose calendar it is, if known, to know what you declined. */
  owner: string;
  now?: number;
}
export interface Feed {
  name: string;
  events: FeedEvent[];
}

const DAY = 24 * 60 * 60_000;
/** Each way from today. */
const RANGE = 365;
/** Of one series, in case its rule never ends. */
const MAX_REPEATS = 50_000;

/** Some feeds write "&amp;" for "&". */
function withoutCodes(text: string): string {
  if (!/&(#\d+|#x[\da-f]+|[a-z]+\d*);/i.test(text)) return text;
  return new DOMParser().parseFromString(text.replaceAll('<', '&lt;'), 'text/html').body.textContent!;
}

/** Descriptions can have HTML in them. */
export function plainText(text: string): string {
  if (!/<\/?[a-z][^>]*>/i.test(text)) return withoutCodes(text).trim();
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
const pageOf = (url: string) => (/^https?:/i.test(url) && normalizeUrl(url)) || null;
const time = (component: Component, name: string) => component.getFirstPropertyValue(name) as Time | null;
const epoch = (value: Time) => value.toJSDate().getTime();

/** For a to-do, when it's due. */
const startOf = (component: Component) => time(component, component.name === 'vtodo' ? 'due' : 'dtstart');

/** How long it takes: in days when it's for all day, or else in ms. */
function lengthOf(component: Component, start: Time): number {
  if (component.name === 'vtodo') return start.isDate ? 1 : 0;
  const end = time(component, 'dtend');
  const duration = component.getFirstPropertyValue('duration') as { toSeconds(): number } | null;
  if (!start.isDate) return Math.max(0, end ? epoch(end) - epoch(start) : (duration?.toSeconds() ?? 0) * 1000);
  // Both at midnight, in a time without changes of the clock.
  const days = end ? (end.toUnixTime() - start.toUnixTime()) / 86400 : (duration?.toSeconds() ?? 0) / 86400;
  return Math.max(1, Math.round(days));
}

/** Reads the feed of a calendar. Repeating events become one for each time. */
export async function readFeed(source: string, { id, owner, now = Date.now() }: Source): Promise<Feed> {
  // Only for those who connect a calendar.
  const { default: ICAL } = await import('ical.js');
  const calendars = readCalendars(ICAL, source, now);
  const name = calendars.map((calendar) => text(calendar, 'x-wr-calname').trim()).find(Boolean) ?? '';
  const today = dayStamp(now);
  const from = addDays(today, -RANGE);
  const to = addDays(today, RANGE);
  const events: FeedEvent[] = [];

  const isDeclined = (component: Component) =>
    component.getAllProperties('attendee').some((guest) => {
      const who = String(guest.getFirstValue()).replace(/^mailto:/i, '');
      return guest.getFirstParameter('partstat') === 'DECLINED' && who.toLowerCase() === owner.toLowerCase();
    });

  const ids = new Map<Component, string>();

  /** What is the same each time. Read once, as it takes a while. */
  const details = (component: Component) => {
    const changed = time(component, 'last-modified');
    return {
      uid: ids.get(component)!,
      page: pageOf(text(component, 'url')),
      call: normalizeUrl(text(component, 'x-google-conference')) || null,
      fields: {
        title: withoutCodes(text(component, 'summary')),
        place: withoutCodes(text(component, 'location')).trim(),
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
    const { uid, call, page, fields } = read.get(component)!;
    const occurrence = `google:${id}:${uid}:${key}`;
    const shared = { ...fields, feed: { series: `google:${id}:${uid}`, allDay, first, last, starts, ends, call, page } };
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
  const skip = (error: unknown) => console.warn('An event from a connected calendar couldn’t be read.', error);
  const sort = (component: Component) => {
    const uid = text(component, 'uid');
    // Some feeds leave out the id, or give different events the same.
    const own = `${uid}#${text(component, 'summary')}@${startOf(component)}`;
    const isChange = component.hasProperty('recurrence-id');
    const first = series.get(uid)?.find((other) => !other.hasProperty('recurrence-id'));
    const id = uid && (isChange || !first) ? uid : own;
    if (!isChange && (series.has(own) || (first && own === `${uid}#${text(first, 'summary')}@${startOf(first)}`))) return;
    ids.set(component, id);
    series.set(id, [...(series.get(id) ?? []), component]);
  };
  const all = (kind: string) => calendars.flatMap((calendar) => calendar.getAllSubcomponents(kind));
  const sortAll = (components: Component[]) => {
    for (const component of components) {
      try {
        sort(component);
      } catch (error) {
        skip(error);
      }
    }
  };
  sortAll(all('vevent'));
  // To-dos may be there as an event too.
  const known = new Set(series.keys());
  sortAll(all('vtodo').filter((todo) => !known.has(text(todo, 'uid')) && text(todo, 'status').toUpperCase() !== 'COMPLETED'));
  for (const components of series.values()) {
    const changed = new Set<number>();
    for (const component of [...components].sort((a, b) => Number(b.hasProperty('recurrence-id')) - Number(a.hasProperty('recurrence-id')))) {
      try {
        const replaces = time(component, 'recurrence-id');
        if (replaces) changed.add(epoch(replaces));
        const start = startOf(component);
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
        skip(error);
      }
    }
  }
  const order = (e: FeedEvent) => `${e.day} ${e.start ?? ''}`;
  return { name, events: events.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : 0)) };
}
