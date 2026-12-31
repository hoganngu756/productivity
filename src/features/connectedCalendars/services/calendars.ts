import { newId } from '../../../lib/id';
import type { Records } from '../../../lib/records';
import { FEED_COLORS, type CalendarEvent, type FeedColor, type Service } from '../../events';
import { addressProblem, calendarAddress, ownerOf, serviceOf } from '../logic/address';
import { readFeed, type FeedEvent } from '../logic/feed';

/** A connected calendar, as kept in this browser. */
export interface CalendarRecord {
  /** Lets anyone read the calendar, so it's never shown or put in a backup. */
  address: string;
  /** As the calendar calls itself, if it does. */
  name: string;
  /** These may be missing in calendars from before there were others than Google's. */
  service?: Service;
  color?: FeedColor;
  /** The name you gave it. */
  ownName?: string;
  hidden?: boolean;
  events: FeedEvent[];
  /** Epoch ms. */
  connectedAt: number;
  updatedAt: number;
  /** Why the last refresh didn't work, or nothing. */
  problem: string;
}
export interface ConnectedCalendar {
  id: string;
  name: string;
  service: Service;
  color: FeedColor;
  shown: boolean;
  updatedAt: number;
  problem: string;
}
export interface ConnectedCalendarsState {
  calendars: ConnectedCalendar[];
  events: CalendarEvent[];
  refreshing: boolean;
}

const CODES = ['gone', 'denied', 'page', 'large', 'failed', 'offline'] as const;
export type CalendarErrorCode = (typeof CODES)[number];
export class CalendarError extends Error {
  constructor(readonly code: CalendarErrorCode) {
    super(code);
  }
}
/** What each is called, also for a calendar without a name. */
export const SERVICES: Record<Service, string> = { google: 'Google Calendar', brightspace: 'Brightspace', canvas: 'Canvas', other: 'Calendar' };

function problemOf(error: unknown, service: Service): string {
  const site = service === 'google' ? 'Google' : service === 'other' ? 'The website' : SERVICES[service];
  switch (error instanceof CalendarError ? error.code : 'failed') {
    case 'gone':
      return `${site} doesn’t know this address. It may have been reset, so copy it again.`;
    case 'denied':
      return 'This link only works after you sign in, so Study Desk can’t read it. Look for a private or secret iCal link.';
    case 'page':
      return 'This link opens a web page, not a calendar. Copy the iCal link, which often ends in .ics.';
    case 'large':
      return 'This calendar is too big to show here.';
    case 'offline':
      return 'Couldn’t reach Study Desk. Check your internet connection.';
    case 'failed':
      return `Couldn’t get the calendar${service === 'other' ? '' : ` from ${site}`}. Try again in a few minutes.`;
  }
}

const serviceIn = (record: CalendarRecord) => record.service ?? 'google';
const nameIn = (record: CalendarRecord) => record.ownName || record.name || SERVICES[serviceIn(record)];
const colorIn = (record: CalendarRecord) => FEED_COLORS.find((color) => color === record.color) ?? FEED_COLORS[0];
/** With a number when others have the same name, or else nothing. */
function freeName(name: string, taken: string[]): string {
  if (!taken.includes(name)) return '';
  let n = 2;
  while (taken.includes(`${name} ${n}`)) n += 1;
  return `${name} ${n}`;
}
/** The first color that is still free. */
const freeColor = (records: CalendarRecord[]) => FEED_COLORS.find((color) => records.every((r) => colorIn(r) !== color)) ?? FEED_COLORS[records.length % FEED_COLORS.length]!;

/** Records are replaced, never changed, so each is only worked out once. */
const shownEvents = new WeakMap<CalendarRecord, CalendarEvent[]>();
function eventsIn(record: CalendarRecord): CalendarEvent[] {
  if (record.hidden) return [];
  let events = shownEvents.get(record);
  if (!events) {
    const about = { calendar: nameIn(record), service: serviceIn(record), color: colorIn(record) };
    events = record.events.map((event) => ({ ...event, feed: { ...event.feed, ...about } }));
    shownEvents.set(record, events);
  }
  return events;
}
/** Until there were others than Google's, what is now `feed` was called `google`. */
const upToDate = (record: CalendarRecord): CalendarRecord => ({
  ...record,
  events: record.events.map((event) => {
    const { google, ...rest } = event as FeedEvent & { google?: FeedEvent['feed'] };
    return google ? { ...rest, feed: google } : event;
  }),
});

/** Gets a calendar through functions/api/calendar.ts. */
export async function fetchCalendar(url: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
    if (response.ok && response.headers.get('Content-Type')?.startsWith('text/calendar')) return await response.text();
  } catch {
    throw new CalendarError('offline');
  }
  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  throw new CalendarError(CODES.find((code) => code === answer?.error) ?? 'failed');
}

const REFRESH_EVERY = 15 * 60_000;
/** Going back and forth between windows doesn't ask for them each time. */
const AT_MOST_EVERY = 60_000;

interface Options {
  records: Records<CalendarRecord>;
  get?: (address: string) => Promise<string>;
}

/** The calendars you connected. Their events are only shown, and are kept apart from your own. */
export function createConnectedCalendars({ records, get = fetchCalendar }: Options) {
  let state: ConnectedCalendarsState = { calendars: [], events: [], refreshing: false };
  let known = new Map<string, CalendarRecord>();
  const listeners = new Set<() => void>();
  const show = (patch: Partial<ConnectedCalendarsState> = {}) => {
    const all = [...known].sort(([, a], [, b]) => a.connectedAt - b.connectedAt);
    state = {
      ...state,
      calendars: all.map(([id, record]) => ({
        id,
        name: nameIn(record),
        service: serviceIn(record),
        color: colorIn(record),
        shown: !record.hidden,
        updatedAt: record.updatedAt,
        problem: record.problem,
      })),
      events: all.flatMap(([, record]) => eventsIn(record)),
      ...patch,
    };
    listeners.forEach((listener) => listener());
  };
  const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('productivity:google-calendars');
  // In Node, which runs the tests, it would keep the process alive.
  (tabs as { unref?: () => void } | null)?.unref?.();

  async function load() {
    try {
      const ids = await records.ids();
      const found = await Promise.all(ids.map(async (id) => [id, await records.get(id)] as const));
      known = new Map(found.flatMap(([id, record]) => (record ? [[id, upToDate(record)] as const] : [])));
      show();
    } catch (error) {
      console.warn('The connected calendars couldn’t be read.', error);
    }
  }

  async function refreshOne(id: string, record: CalendarRecord) {
    let news: Partial<CalendarRecord>;
    try {
      const feed = await readFeed(await get(record.address), { id, owner: ownerOf(record.address) });
      news = { ...feed, updatedAt: Date.now(), problem: '' };
    } catch (error) {
      const isGone = error instanceof CalendarError && error.code === 'gone';
      const service = serviceIn(record);
      news = { problem: isGone ? `The address was reset${service === 'google' ? ' in Google' : ' or no longer works'}. Remove this calendar, then connect it again.` : problemOf(error, service) };
    }
    // It may have been removed meanwhile, here or in another tab.
    if (!known.has(id) || !(await records.get(id).catch(() => undefined))) return;
    // You may have changed its name or color meanwhile.
    const latest = known.get(id);
    if (!latest) return;
    const next = { ...latest, ...news };
    known.set(id, next);
    // Without room to keep it, it can still be shown.
    await records.set(id, next).catch(() => {});
    if (!known.has(id)) await records.remove(id).catch(() => {});
  }

  let running: Promise<void> | null = null;
  let triedAt = 0;
  const refresh = () =>
    (running ??= (async () => {
      triedAt = Date.now();
      show({ refreshing: true });
      await Promise.all([...known].map(([id, record]) => refreshOne(id, record)));
      running = null;
      show({ refreshing: false });
      tabs?.postMessage('changed');
    })());

  return {
    state: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Reads what is kept in this browser. */
    load,
    refresh,

    /** Resolves to what went wrong, if anything did. */
    async connect(text: string, chosen: Service = 'google'): Promise<string> {
      const address = calendarAddress(text);
      if (!address) return addressProblem(text, chosen);
      const service = serviceOf(address, chosen);
      const owner = ownerOf(address);
      const same = [...known.values()].find((record) => record.address === address || (owner && ownerOf(record.address) === owner));
      if (same) return `“${nameIn(same)}” is already connected.`;
      const id = newId();
      let record: CalendarRecord;
      try {
        const feed = await readFeed(await get(address), { id, owner });
        record = { address, service, color: freeColor([...known.values()]), ...feed, connectedAt: Date.now(), updatedAt: Date.now(), problem: '' };
        record.ownName = freeName(nameIn(record), [...known.values()].map(nameIn));
      } catch (error) {
        return problemOf(error, service);
      }
      try {
        await records.set(id, record);
      } catch {
        return 'This browser couldn’t save the calendar.';
      }
      known.set(id, record);
      show();
      tabs?.postMessage('changed');
      return '';
    },
    /** An empty name brings its usual one back. */
    async change(id: string, { name, color, shown }: { name?: string; color?: FeedColor; shown?: boolean }) {
      const record = known.get(id);
      if (!record) return;
      const next: CalendarRecord = { ...record };
      if (name !== undefined) next.ownName = name.trim() === record.name ? '' : name.trim();
      if (color) next.color = color;
      if (shown !== undefined) next.hidden = !shown;
      known.set(id, next);
      show();
      await records.set(id, next).catch(() => {});
      tabs?.postMessage('changed');
    },
    async remove(id: string) {
      known.delete(id);
      show();
      await records.remove(id).catch(() => {});
      tabs?.postMessage('changed');
    },

    /** Keeps them up to date until the returned function is called. */
    start() {
      const look = () => {
        const newest = Math.max(triedAt, ...[...known.values()].map((record) => record.updatedAt));
        if (known.size === 0 || document.hidden || Date.now() - newest < AT_MOST_EVERY) return;
        void refresh();
      };
      const onTab = () => void load();
      look();
      const timer = setInterval(look, REFRESH_EVERY);
      window.addEventListener('focus', look);
      window.addEventListener('online', look);
      document.addEventListener('visibilitychange', look);
      tabs?.addEventListener('message', onTab);
      return () => {
        clearInterval(timer);
        window.removeEventListener('focus', look);
        window.removeEventListener('online', look);
        document.removeEventListener('visibilitychange', look);
        tabs?.removeEventListener('message', onTab);
      };
    },
  };
}
export type ConnectedCalendars = ReturnType<typeof createConnectedCalendars>;
