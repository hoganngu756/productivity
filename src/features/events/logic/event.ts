import { dayStamp } from '../../../lib/backup';
import { addDays, dueLabel, isDay } from '../../../lib/day';
import { newId } from '../../../lib/id';
import { firstOn, isOn, nextAfter, repeatLabel, sanitizeRepeat, type Repeat } from '../../../lib/repeat';
import { sanitizeDoc, type RichDoc } from '../../../lib/richDoc';
import type { SearchEntry } from '../../../lib/search';
import type { Deletable } from '../../../lib/trash';
import { normalizeUrl } from '../../../lib/url';

/** Where a connected calendar is from. */
export type Service = 'google' | 'brightspace' | 'canvas' | 'other';
/** Of a connected calendar. Blue is for your own events. As in tokens.css. */
export const FEED_COLORS = ['green', 'purple', 'orange', 'pink', 'olive', 'gray'] as const;
export type FeedColor = (typeof FEED_COLORS)[number];

/** About an event from a connected calendar, which can't be changed here. One over several days is an event on each. */
export interface FeedInfo {
  /** The name of the calendar. */
  calendar: string;
  /** The same for each time that it repeats. */
  series: string;
  allDay: boolean;
  first: string;
  last: string;
  /** Epoch ms. */
  starts: number;
  ends: number;
  /** The link of its video call. */
  call: string | null;
  /** Its own page on the web. */
  page: string | null;
  service: Service;
  color: FeedColor;
}

/** Something that happens on a day, such as an interview. Unlike a task, there is nothing to check off. */
export interface CalendarEvent extends Deletable {
  id: string;
  title: string;
  /** As "2027-01-13". Of one that repeats, the first; or the one it is about, for a single time of it. */
  day: string;
  repeat?: Repeat;
  /** The last day on which it can happen again, or null when it goes on. Only for one that repeats. */
  until?: string | null;
  /** The days on which it would happen, but doesn't. */
  skipped?: string[];
  /** As "14:00", or null when it's for all day. */
  start: string | null;
  /** Later than the start. Only with one. */
  end: string | null;
  /** Where it is: an address, or a link to a call. */
  place: string;
  /** The notes without formatting, and with it. */
  notes: string;
  notesDoc: RichDoc | null;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
  /** Only for those from a connected calendar. They are never stored with your own. */
  feed?: FeedInfo;
}
/** What you fill in. */
export type EventFields = Pick<CalendarEvent, 'title' | 'day' | 'start' | 'end' | 'place' | 'notes' | 'notesDoc' | 'repeat' | 'until' | 'skipped'>;
/** For what happens a single time. */
export const ONCE = { repeat: undefined, until: undefined, skipped: undefined } satisfies Partial<EventFields>;

export const createEvent = (fields: Partial<EventFields> & { day: string }, now = Date.now()): CalendarEvent => ({
  id: newId(),
  title: '',
  start: null,
  end: null,
  place: '',
  notes: '',
  notesDoc: null,
  deletedAt: null,
  createdAt: now,
  updatedAt: now,
  ...fields,
});

const order = (e: CalendarEvent) => `${e.day} ${e.start ?? ''} ${e.end ?? ''} ${e.id}`;
const inOrder = (events: CalendarEvent[]) => events.sort((a, b) => (order(a) < order(b) ? -1 : 1));

type Times = Pick<CalendarEvent, 'day' | 'repeat' | 'until' | 'skipped'>;
const isLeftOut = ({ skipped }: Times, day: string) => !!skipped?.includes(day);
export const happensOn = (event: Times, day: string) =>
  event.repeat
    ? day >= event.day && (!event.until || day <= event.until) && !isLeftOut(event, day) && isOn(event.repeat, day)
    : event.day === day;
/** The first day on which it happens, from `from` on. */
export function nextDay(event: Times, from: string): string | null {
  const { day, repeat, until } = event;
  if (!repeat) return day >= from ? day : null;
  let next = firstOn(repeat, from > day ? from : day);
  while (isLeftOut(event, next)) next = nextAfter(repeat, next);
  return until && next > until ? null : next;
}
/** Null when it goes on, or never happens. */
export function lastDay(event: Times): string | null {
  if (!event.repeat) return event.day;
  if (!event.until) return null;
  let day = event.until;
  while (day >= event.day && !happensOn(event, day)) day = addDays(day, -1);
  return day >= event.day ? day : null;
}
/** One that repeats, as it is on that day. */
const timeOn = (event: CalendarEvent, day: string): CalendarEvent => (event.repeat ? { ...event, day } : event);

/** What happens on a day. One that repeats has that day there. */
export const eventsOn = (events: readonly CalendarEvent[], day: string) =>
  inOrder(events.filter((e) => happensOn(e, day)).map((e) => timeOn(e, day)));

const HOUR = 60;
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
/** How long it takes, in minutes: an hour unless it says. */
export const lengthOf = ({ start, end }: Pick<CalendarEvent, 'start' | 'end'>) => (start && end ? minutes(end) - minutes(start) : HOUR);
/** The end of something that takes this long. Events don't go on after midnight. */
export function shiftedEnd(start: string, length: number): string {
  const end = Math.min(minutes(start) + length, 24 * 60 - 1);
  return `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`;
}

export function isOver(event: CalendarEvent, now: number): boolean {
  const { day, start, end, feed } = event;
  if (feed) {
    const { starts, ends, last } = feed;
    // Of one over several days, each day ends by itself.
    return now >= (ends > starts ? ends : starts + HOUR * 60_000) || (day < last && day < dayStamp(now));
  }
  if (!start) return day < dayStamp(now);
  return now >= (end ? +new Date(`${day}T${end}`) : +new Date(`${day}T${start}`) + HOUR * 60_000);
}
/** The time that it happens next, or is happening now. */
function nextTime(event: CalendarEvent, now: number): CalendarEvent | null {
  if (!event.repeat) return isOver(event, now) ? null : event;
  const today = dayStamp(now);
  const day = nextDay(event, today);
  if (!day) return null;
  if (!isOver({ ...event, day }, now)) return timeOn(event, day);
  const after = nextDay(event, addDays(day, 1));
  return after ? timeOn(event, after) : null;
}
/** Of one that repeats, the time to show when you don't say which: the next, or else the last. */
export const timeToShow = (event: CalendarEvent, now: number) => nextTime(event, now) ?? timeOn(event, lastDay(event) ?? event.day);

/** Those to come. One that repeats is there once, on its next day. From a connected calendar, so is one that takes several days. */
export function upcoming(events: readonly CalendarEvent[], now: number): CalendarEvent[] {
  const seen = new Set<string>();
  return inOrder(events.flatMap((e) => nextTime(e, now) ?? [])).filter(({ feed }) => {
    if (!feed) return true;
    const isNew = !seen.has(feed.series);
    seen.add(feed.series);
    return isNew;
  });
}

// As the browser's language writes it, with 12 or 24 hours.
const format = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dateAt = (time: string) => new Date(`2026-01-15T${time}`);
export const startLabel = ({ start }: Pick<CalendarEvent, 'start'>) => (start ? format.format(dateAt(start)) : '');
export const timeLabel = ({ start, end }: Pick<CalendarEvent, 'start' | 'end'>) =>
  !start
    ? 'All day'
    : !end
      ? startLabel({ start })
      : end > start
        ? format.formatRange(dateAt(start), dateAt(end))
        : // Those from a connected calendar can go on after midnight.
          `${startLabel({ start })} – ${startLabel({ start: end })}`;
/** The last day of one over several days, for after its first. */
export function untilLabel({ day, feed }: CalendarEvent, today: string): string {
  if (!feed || feed.last <= day) return '';
  return `until ${feed.last === addDays(today, 1) ? 'tomorrow' : dueLabel(feed.last, today)}`;
}

/** As "repeats every Mon". */
export const repeatsLabel = ({ repeat }: Pick<CalendarEvent, 'repeat'>) => (repeat ? `repeats ${repeatLabel(repeat)}` : '');

export const eventName = (event: Pick<CalendarEvent, 'title'>) => event.title.trim() || 'Untitled';

/** The web address in a place, if it has one. */
export function placeLink(place: string): string | null {
  const text = place.match(/https?:\/\/\S+/i)?.[0] ?? place.trim();
  // Otherwise "St.James" would be a website.
  return /^www\.|\//i.test(text) ? normalizeUrl(text) || null : null;
}

/** What to open for it: a link in its place, or else its video call. */
export const eventLink = ({ place, feed }: CalendarEvent) => placeLink(place) ?? feed?.call ?? null;

export const EVENT_ADDRESS = '#/todo/event/';
export const eventHref = (event: Pick<CalendarEvent, 'id'>) => EVENT_ADDRESS + encodeURIComponent(event.id);

/** Those from a connected calendar have every time that they repeat. Only the next one is of use, or else the last. */
function oncePerSeries(events: readonly CalendarEvent[], now: number): CalendarEvent[] {
  const series = new Map<string, CalendarEvent>();
  for (const event of inOrder(events.filter((e) => e.feed))) {
    const best = series.get(event.feed!.series);
    if (!best || isOver(best, now)) series.set(event.feed!.series, event);
  }
  return [...events.filter((e) => !e.feed), ...series.values()];
}

/** What the app-wide search can find here. */
export const eventEntries = (events: readonly CalendarEvent[], now = Date.now()): SearchEntry[] =>
  oncePerSeries(events, now).map((event) => ({
    key: `event:${event.id}`,
    title: eventName(event),
    kind: 'Event',
    where: event.feed?.calendar,
    href: eventHref(event),
    texts: [{ text: event.place }, { text: event.notes }],
    updatedAt: event.updatedAt,
  }));

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const number = <T>(v: unknown, otherwise: T) => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);
const time = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

/** Drops anything in storage that isn't an event. */
export const sanitizeEvents = (raw: unknown): CalendarEvent[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string; day: string } => typeof v?.id === 'string' && isDay(v.day))
    .map((v) => {
      const start = time(v.start);
      const end = start && time(v.end);
      const repeat = sanitizeRepeat(v.repeat);
      return {
        id: v.id,
        title: text(v.title),
        day: v.day,
        start,
        end: end && start && end > start ? end : null,
        place: text(v.place),
        notes: text(v.notes),
        notesDoc: sanitizeDoc(v.notesDoc),
        deletedAt: number(v.deletedAt, null),
        createdAt: number(v.createdAt, 0),
        updatedAt: number(v.updatedAt, 0),
        ...(repeat && {
          repeat,
          until: isDay(v.until) ? v.until : null,
          skipped: Array.isArray(v.skipped) ? v.skipped.filter(isDay) : [],
        }),
      };
    });
