import { act, cleanup, createEvent as domEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { EventBanner } from '../../app/EventBanner';
import { createMemoryAdapter } from '../../test/memoryAdapter';
import { createEventStore, eventEntries, isOver, sanitizeEvents, upcoming, useEvents, type CalendarEvent } from '../events';
import { createEvent, eventLink, timeLabel } from '../events/logic/event';
import { TodoFeature, createTodoStore, loadTodoView, useTodos } from '../todo';
import { feedEvent } from './testEvent';

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#/todo');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 16, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const plain = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim();
const own = (title: string, day: string): CalendarEvent => ({ ...createEvent({ title, day }), id: title });

async function start(google: CalendarEvent[], shown = 'calendar', events: CalendarEvent[] = []) {
  const storage = createMemoryAdapter();
  await storage.set('calendar.events', events);
  await storage.set('todo.view', shown);
  const store = createEventStore(storage);
  const todoStore = createTodoStore(storage);
  const initial = (await store.load())!;
  const view = await loadTodoView(storage);
  const Page = () => <TodoFeature data={useTodos({ initial: [], store: todoStore })} events={useEvents({ initial, store })} feedEvents={google} view={view} />;
  render(<Page />);
  await act(async () => {});
  return store;
}
const cell = (day: string) => document.querySelector<HTMLElement>(`td[data-day="${day}"]`)!;
const inDay = (day: string) => [...cell(day).querySelectorAll('[data-event]')].map((el) => plain(el.textContent));
const comingUp = () => within(screen.getByRole('region', { name: 'Coming up' })).getAllByRole('listitem').map((li) => plain(li.textContent));

it('is over once it ends, on whichever day that is', () => {
  const [night] = feedEvent('Party', '2026-12-16', { start: '22:00', end: '02:00' });
  expect(isOver(night!, +new Date(2026, 11, 17, 1))).toBe(false);
  expect(isOver(night!, +new Date(2026, 11, 17, 2))).toBe(true);
  expect(plain(timeLabel(night!))).toBe('10:00 PM – 2:00 AM');
  const retreat = feedEvent('Retreat', '2026-12-15', { start: '15:00', end: '16:00', last: '2026-12-17' });
  const now = +new Date(2026, 11, 16, 12);
  expect(retreat.map((e) => isOver(e, now))).toEqual([true, false, false]);
  expect(isOver(retreat[2]!, +new Date(2026, 11, 17, 16))).toBe(true);
  // Without an end, it takes an hour, like your own.
  const [short] = feedEvent('Call', '2026-12-16', { start: '11:30' });
  expect(isOver(short!, now)).toBe(false);
});

it('comes up once, however many days it takes', () => {
  const trip = feedEvent('Trip', '2026-12-15', { last: '2026-12-18' });
  expect(upcoming([...trip, own('Exam', '2026-12-17')], Date.now()).map((e) => [e.title, e.day])).toEqual([
    ['Trip', '2026-12-16'],
    ['Exam', '2026-12-17'],
  ]);
});

it('comes up once however often it repeats, at its next time', () => {
  const lab = ['2026-12-10', '2026-12-17', '2026-12-24'].flatMap((day) => feedEvent('Lab', day, { series: 'lab' }));
  expect(upcoming(lab, Date.now()).map((e) => e.day)).toEqual(['2026-12-17']);
});

it('is found once per series, at its next time', () => {
  const lab = ['2026-12-01', '2026-12-20', '2026-12-27'].flatMap((day) => feedEvent('Lab', day, { series: 'lab' }));
  const entries = eventEntries([...lab, ...feedEvent('Old', '2026-12-01'), own('Exam', '2026-12-17')]);
  expect(entries.map((e) => [e.title, e.where]).sort()).toEqual([['Exam', undefined], ['Lab', 'Personal'], ['Old', 'Personal']]);
  expect(decodeURIComponent(entries.find((e) => e.title === 'Lab')!.href)).toBe(`#/todo/event/${lab[1]!.id}`);
});

it('never gets into the stored events', () => expect(sanitizeEvents(feedEvent('Exam', '2026-12-17'))[0]).not.toHaveProperty('feed'));

it('opens the link of the place, or else of the call', () => {
  const link = (more: object) => eventLink(feedEvent('A', '2026-12-17', more)[0]!);
  expect(link({ place: 'Room 4', call: 'https://meet.google.com/abc' })).toBe('https://meet.google.com/abc');
  expect(link({ place: 'https://zoom.us/j/1', call: 'https://meet.google.com/abc' })).toBe('https://zoom.us/j/1');
  expect(link({ place: 'Room' })).toBeNull();
});

it('is on the calendar beside your own, and can’t be dragged', async () => {
  await start([...feedEvent('Trip', '2026-12-17', { last: '2026-12-18' }), ...feedEvent('Lab', '2026-12-17', { start: '14:00', end: '15:00' })], 'calendar', [own('Exam', '2026-12-17')]);
  expect(inDay('2026-12-17').sort()).toEqual(['2:00 PM Lab', 'Exam', 'Trip']);
  expect(inDay('2026-12-18')).toEqual(['Trip']);
  const row = (name: string) => within(cell('2026-12-17')).getByRole('button', { name }).closest('li')!;
  expect(row('Trip').draggable).toBe(false);
  expect(row('Trip').dataset.feed).toBeDefined();
  expect(row('Exam').draggable).toBe(true);
  expect(row('Exam').dataset.feed).toBeUndefined();
  expect(comingUp()).toEqual(['ExamTomorrow', 'TripTomorrow, until Fri, Dec 18', 'LabTomorrow, 2:00 – 3:00 PM']);
  const over = domEvent.dragOver(cell('2026-12-20'), { dataTransfer: { types: ['application/x-event'] } });
  fireEvent.dragStart(row('Trip'), { dataTransfer: { setData() {} } });
  fireEvent(cell('2026-12-20'), over);
  expect(over.defaultPrevented).toBe(false);
});

it('shows above the board', async () => {
  await start(feedEvent('Lab', '2026-12-17', { start: '14:00', end: '15:00', call: 'https://meet.google.com/abc' }), 'board');
  expect(comingUp()).toEqual(['Tomorrow, 2:00 PMLabOpen link']);
  expect(screen.getByRole('link', { name: 'Open link of Lab' }).getAttribute('href')).toBe('https://meet.google.com/abc');
});

it('opens to read, not to change', async () => {
  const store = await start(
    feedEvent('Lab', '2026-12-17', { start: '14:00', end: '15:00', place: 'Room 4', call: 'https://meet.google.com/abc', notes: 'Read https://x.example/a.\n<b>Bring</b> ID' }),
  );
  fireEvent.click(within(cell('2026-12-17')).getByRole('button', { name: /Lab/ }));
  const dialog = screen.getByRole('dialog', { name: 'Lab' });
  const text = plain(dialog.textContent)!;
  expect(text).toMatch(/Thu, Dec 17, 2026, 2:00 – 3:00 PM/);
  expect(text).toContain('Room 4');
  expect(text).toContain('<b>Bring</b> ID');
  expect(text).toContain('Personal');
  expect(within(dialog).queryAllByRole('textbox')).toEqual([]);
  expect(within(dialog).queryByRole('button', { name: 'Delete' })).toBeNull();
  const href = (name: string) => within(dialog).getByRole('link', { name }).getAttribute('href');
  expect(href('Open link')).toBe('https://meet.google.com/abc');
  expect(href('https://x.example/a')).toBe('https://x.example/a');
  expect(href('Open in Google Calendar')).toBe('https://calendar.google.com/calendar/r/day/2026/12/17');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await store.load()).toEqual([]);
});

it.each([
  [feedEvent('A', '2026-12-17'), 'Thu, Dec 17, 2026, all day'],
  [feedEvent('A', '2026-12-17', { last: '2026-12-19' }), 'Thu, Dec 17, 2026 – Sat, Dec 19, 2026'],
  [feedEvent('A', '2026-12-17', { start: '15:00', end: '10:00', last: '2026-12-17' }), 'Thu, Dec 17, 2026, 3:00 PM – Fri, Dec 18, 2026, 10:00 AM'],
  [feedEvent('A', '2026-12-17', { start: '15:00' }), 'Thu, Dec 17, 2026, 3:00 PM'],
])('says when it is', async (events, when) => {
  await start(events);
  fireEvent.click(within(cell('2026-12-17')).getByRole('button', { name: /(^| )A$/ }));
  expect(plain(within(screen.getByRole('dialog')).getByText(/2026/).textContent)).toBe(when);
});

it('opens from a link, as from the search', async () => {
  const [event] = feedEvent('Lab', '2027-02-17');
  history.replaceState(null, '', `#/todo/event/${encodeURIComponent(event!.id)}`);
  await start([event!], 'list');
  expect(screen.getByRole('dialog', { name: 'Lab' })).toBeTruthy();
  expect(inDay('2027-02-17')).toEqual(['Lab']);
});

it('is in the line under the header', async () => {
  render(<EventBanner events={feedEvent('Trip', '2026-12-15', { last: '2026-12-18' })} />);
  await act(async () => {});
  expect(plain(screen.getByRole('region', { name: 'Next event' }).querySelector('p')!.textContent)).toBe('Today: Trip');
});

it('has the color of its calendar', async () => {
  await start([...feedEvent('Lab', '2026-12-17', { color: 'purple' }), ...feedEvent('Trip', '2026-12-18')]);
  expect([...document.querySelectorAll<HTMLElement>('[data-feed]')].map((el) => el.dataset.feed).sort()).toEqual(['green', 'green', 'purple', 'purple']);
});

it('leads to its own page when it isn’t from Google', async () => {
  await start(feedEvent('Essay', '2026-12-17', { service: 'brightspace', page: 'https://learn.school.example/1' }));
  fireEvent.click(within(cell('2026-12-17')).getByRole('button', { name: 'Essay' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog.textContent).not.toMatch(/Google/);
  expect(within(dialog).getByText('From “Personal” in Brightspace, where you can change it.')).toBeTruthy();
  expect(within(dialog).getByRole('link', { name: 'Open in Brightspace' }).getAttribute('href')).toBe('https://learn.school.example/1');
});

it('has no such button without a page', async () => {
  await start(feedEvent('Match', '2026-12-17', { service: 'other' }));
  fireEvent.click(within(cell('2026-12-17')).getByRole('button', { name: 'Match' }));
  expect(screen.getByText('From “Personal”. You can’t change it here.')).toBeTruthy();
  expect(within(screen.getByRole('dialog')).queryAllByRole('link')).toEqual([]);
});
