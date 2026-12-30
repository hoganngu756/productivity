import { newId } from '../../../lib/id';
import type { Records } from '../../../lib/records';
import type { CalendarEvent } from '../../events';
import { addressProblem, calendarAddress, ownerOf } from '../logic/address';
import { readFeed } from '../logic/feed';

/** A connected calendar, as kept in this browser. */
export interface CalendarRecord {
  /** Lets anyone read the calendar, so it's never shown or put in a backup. */
  address: string;
  name: string;
  events: CalendarEvent[];
  /** Epoch ms. */
  connectedAt: number;
  updatedAt: number;
  /** Why the last refresh didn't work, or nothing. */
  problem: string;
}
export interface ConnectedCalendar {
  id: string;
  name: string;
  updatedAt: number;
  problem: string;
}
export interface GoogleCalendarsState {
  calendars: ConnectedCalendar[];
  events: CalendarEvent[];
  refreshing: boolean;
}

export type CalendarErrorCode = 'gone' | 'google' | 'large' | 'offline';
export class CalendarError extends Error {
  constructor(readonly code: CalendarErrorCode) {
    super(code);
  }
}
const PROBLEMS: Record<CalendarErrorCode, string> = {
  gone: 'Google doesn’t know this address. It may have been reset, so copy it again.',
  offline: 'Couldn’t reach Study Desk. Check your internet connection.',
  google: 'Couldn’t get the calendar from Google. Try again in a few minutes.',
  large: 'This calendar is too big to show here.',
};
const codeOf = (error: unknown) => (error instanceof CalendarError ? error.code : 'google');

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
  throw new CalendarError(answer?.error === 'gone' || answer?.error === 'large' ? answer.error : 'google');
}

const REFRESH_EVERY = 15 * 60_000;
/** Going back and forth between windows doesn't ask Google each time. */
const AT_MOST_EVERY = 60_000;

interface Options {
  records: Records<CalendarRecord>;
  get?: (address: string) => Promise<string>;
}

/** The Google calendars you connected. Their events are only shown, and are kept apart from your own. */
export function createGoogleCalendars({ records, get = fetchCalendar }: Options) {
  let state: GoogleCalendarsState = { calendars: [], events: [], refreshing: false };
  let known = new Map<string, CalendarRecord>();
  const listeners = new Set<() => void>();
  const show = (patch: Partial<GoogleCalendarsState> = {}) => {
    const all = [...known].sort(([, a], [, b]) => a.connectedAt - b.connectedAt);
    state = {
      ...state,
      calendars: all.map(([id, { name, updatedAt, problem }]) => ({ id, name, updatedAt, problem })),
      events: all.flatMap(([, record]) => record.events),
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
      known = new Map(found.filter((entry): entry is [string, CalendarRecord] => entry[1] !== undefined));
      show();
    } catch (error) {
      console.warn('The Google calendars couldn’t be read.', error);
    }
  }

  async function refreshOne(id: string, record: CalendarRecord) {
    let next: CalendarRecord;
    try {
      const feed = await readFeed(await get(record.address), { id, owner: ownerOf(record.address) });
      next = { ...record, ...feed, updatedAt: Date.now(), problem: '' };
    } catch (error) {
      const code = codeOf(error);
      const problem = code === 'gone' ? 'The address was reset in Google. Remove this calendar, then connect it again.' : PROBLEMS[code];
      next = { ...record, problem };
    }
    // It may have been removed meanwhile, here or in another tab.
    if (!known.has(id) || !(await records.get(id).catch(() => undefined))) return;
    // Without room to keep it, it can still be shown.
    await records.set(id, next).catch(() => {});
    if (known.has(id)) known.set(id, next);
    else await records.remove(id).catch(() => {});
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
    async connect(text: string): Promise<string> {
      const address = calendarAddress(text);
      if (!address) return addressProblem(text);
      const owner = ownerOf(address);
      const same = [...known.values()].find((record) => ownerOf(record.address) === owner);
      if (same) return `“${same.name}” is already connected.`;
      const id = newId();
      let record: CalendarRecord;
      try {
        const feed = await readFeed(await get(address), { id, owner });
        record = { address, ...feed, connectedAt: Date.now(), updatedAt: Date.now(), problem: '' };
      } catch (error) {
        return PROBLEMS[codeOf(error)];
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
export type GoogleCalendars = ReturnType<typeof createGoogleCalendars>;
