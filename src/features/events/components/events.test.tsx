import { act, cleanup, createEvent as domEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createTodoStore, loadTodoView, useTodos } from '../../todo';
import { createEventStore, useEvents, type CalendarEvent } from '..';
import { createEvent } from '../logic/event';

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 16, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const event = (title: string, day: string, more: Partial<CalendarEvent> = {}): CalendarEvent => ({ ...createEvent({ title, day }), id: title, updatedAt: 1, ...more });

async function start(events: CalendarEvent[] = [], shown = 'calendar') {
  const storage = createMemoryAdapter();
  await storage.set('calendar.events', events);
  await storage.set('todo.view', shown);
  const store = createEventStore(storage);
  const todoStore = createTodoStore(storage);
  const initial = (await store.load())!;
  const view = await loadTodoView(storage);
  function Page() {
    return <TodoFeature data={useTodos({ initial: [], store: todoStore })} events={useEvents({ initial, store })} view={view} />;
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((e) => e.deletedAt === null);
  };
}
const cell = (day: string) => document.querySelector<HTMLElement>(`td[data-day="${day}"]`)!;
const inDay = (day: string) => [...cell(day).querySelectorAll('[data-event]')].map((el) => el.textContent!.replace(/\s+/g, ' ').trim());
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const value = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
const opened = () => screen.queryByRole('dialog');
const month = () => screen.getByRole('heading', { level: 2, name: /\d{4}$/ }).textContent;

it('adds an event on the day you click, which can be undone', async () => {
  const saved = await start();
  fireEvent.click(cell('2026-12-24'));
  fireEvent.click(screen.getByRole('menuitem', { name: 'New event' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Title'));
  expect(value('Date')).toBe('2026-12-24');
  fill('Title', ' Interview ');
  fill('Start', '14:00');
  expect(value('End')).toBe('15:00');
  fill('Place or link', 'zoom.us/j/1');
  press('Add event');
  expect(opened()).toBeNull();
  expect(inDay('2026-12-24')).toEqual(['2:00 PM Interview']);
  expect(await saved()).toMatchObject([{ title: 'Interview', day: '2026-12-24', start: '14:00', end: '15:00', place: 'zoom.us/j/1' }]);
  press('Undo');
  expect(await saved()).toEqual([]);
});

it('shows the month of an event added on another one', async () => {
  await start();
  press('New event');
  expect(value('Date')).toBe('2026-12-16');
  fill('Title', 'Interview');
  fill('Date', '2027-02-03');
  press('Add event');
  expect(month()).toBe('February 2027');
});

it('says what is missing or wrong', async () => {
  const saved = await start();
  press('New event');
  press('Add event');
  expect(screen.getByText('Give it a title.')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText('Title'));
  fill('Title', 'Interview');
  fill('Start', '14:00');
  fill('End', '13:00');
  expect(screen.getByText('The end must be after the start.')).toBeTruthy();
  press('Add event');
  fill('Start', '');
  expect(screen.getByText('Add a start time too.')).toBeTruthy();
  press('Add event');
  expect(await saved()).toEqual([]);
  fill('End', '');
  fill('Date', '');
  press('Add event');
  expect(screen.getByText('Choose a date.')).toBeTruthy();
});

it('changes and deletes an event', async () => {
  const saved = await start([event('Interview', '2026-12-18', { start: '14:00', end: '14:30' })]);
  press('2:00 PM Interview');
  fill('Start', '16:00');
  expect(value('End')).toBe('16:30');
  press('Save');
  expect(inDay('2026-12-18')).toEqual(['4:00 PM Interview']);
  press('4:00 PM Interview');
  press('Delete');
  expect(await saved()).toEqual([]);
  press('Undo');
  expect((await saved())[0]).toMatchObject({ start: '16:00', end: '16:30' });
});

it('asks before what you filled in is lost', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  await start();
  press('New event');
  fill('Title', 'Interview');
  fireEvent.keyDown(screen.getByLabelText('Title'), { key: 'Escape' });
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(opened()).toBeTruthy();
  confirm.mockReturnValue(true);
  press('Cancel');
  expect(opened()).toBeNull();
  press('New event');
  fireEvent.keyDown(screen.getByLabelText('Title'), { key: 'Escape' });
  expect(opened()).toBeNull();
  expect(confirm).toHaveBeenCalledTimes(2);
});

it('closes with Escape too when nothing in it has the focus', async () => {
  await start();
  press('New event');
  act(() => (document.activeElement as HTMLElement).blur());
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(opened()).toBeNull();
});

it('leaves the notes with Escape, without closing', async () => {
  await start();
  press('New event');
  const notes = await screen.findByRole('textbox', { name: 'Notes' });
  act(() => notes.focus());
  fireEvent.keyDown(notes, { key: 'Escape' });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add event' }));
  expect(opened()).toBeTruthy();
});

it('moves an event by dragging, but not to where tasks without a date are', async () => {
  await start([event('Interview', '2026-12-18')]);
  const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
  const over = (to: Element) => {
    const e = domEvent.dragOver(to, { dataTransfer });
    fireEvent(to, e);
    return e.defaultPrevented;
  };
  fireEvent.dragStart(cell('2026-12-18').querySelector('.cal-event')!, { dataTransfer });
  expect(over(screen.getByRole('region', { name: 'No date' }))).toBe(false);
  expect(over(cell('2026-12-21'))).toBe(true);
  fireEvent.drop(cell('2026-12-21'), { dataTransfer });
  expect(inDay('2026-12-21')).toEqual(['Interview']);
  press('Undo');
  expect(inDay('2026-12-18')).toEqual(['Interview']);
});

it('lists what is coming up, with its link', async () => {
  await start([
    event('Over', '2026-12-16', { start: '09:00', end: '10:00' }),
    event('Call', '2026-12-17', { start: '14:00', end: '15:00', place: 'https://zoom.us/j/1' }),
    event('Today thing', '2026-12-16'),
  ]);
  const list = within(screen.getByRole('region', { name: 'Coming up' }));
  expect(list.getAllByRole('button').map((b) => b.textContent!.replace(/\s/g, ' '))).toEqual(['Today thingToday', 'CallTomorrow, 2:00 – 3:00 PM']);
  expect(list.getByRole('link').getAttribute('href')).toBe('https://zoom.us/j/1');
  expect(cell('2026-12-16').querySelectorAll('[data-past]')).toHaveLength(1);
});

it('opens the event in the address, from any view', async () => {
  history.replaceState(null, '', '#/todo/event/Interview');
  await start([event('Interview', '2027-03-20')], 'board');
  expect(value('Title')).toBe('Interview');
  press('Cancel');
  expect(month()).toBe('March 2027');
  // And again.
  act(() => {
    window.location.hash = '#/todo/event/Interview';
    window.dispatchEvent(new Event('hashchange'));
  });
  await waitFor(() => expect(opened()).toBeTruthy());
});

it('keeps deleted events for a while', async () => {
  history.replaceState(null, '', '#/todo/deleted');
  const saved = await start([event('Interview', '2026-12-18', { deletedAt: Date.now() })]);
  expect(screen.getByText(/^Event on Fri, Dec 18, 30 days left/)).toBeTruthy();
  press('Restore Interview');
  expect(await saved()).toHaveLength(1);
});

it('takes over what another window adds', async () => {
  const listeners: (() => void)[] = [];
  let stored = [event('Mine', '2026-12-18')];
  const store = { load: async () => stored, save: async () => true, subscribe: (l: () => void) => (listeners.push(l), () => {}) };
  const seen: string[][] = [];
  function Page() {
    seen.push(useEvents({ initial: [stored[0]], store }).events.map((e) => e.title).sort());
    return null;
  }
  render(<Page />);
  stored = [...stored, event('Theirs', '2026-12-19')];
  await act(async () => listeners.forEach((l) => l()));
  await waitFor(() => expect(seen.at(-1)).toEqual(['Mine', 'Theirs']));
});

it('offers both on a phone, where days only have dots', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  await start([event('Interview', '2026-12-18')]);
  fireEvent.click(within(cell('2026-12-18')).getByRole('button', { name: 'Fri, Dec 18, 1 event' }));
  expect(screen.getByRole('list', { name: 'Events on Fri, Dec 18' }).textContent).toContain('Interview');
  press('Add an event on Fri, Dec 18');
  expect(value('Date')).toBe('2026-12-18');
});

const key = (name: string, more: KeyboardEventInit = {}, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key: name, ...more });

it('goes to other months with Page Up and Page Down, and back to today with T', async () => {
  await start();
  key('PageDown');
  expect(month()).toBe('January 2027');
  key('PageUp');
  key('PageUp');
  expect(month()).toBe('November 2026');
  key('t');
  expect(month()).toBe('December 2026');
  const today = cell('2026-12-16').querySelector('button');
  expect(document.activeElement).toBe(today);
  // Also when that month shows already.
  key('ArrowRight');
  expect(document.activeElement).not.toBe(today);
  key('t');
  expect(document.activeElement).toBe(today);
});

it('keeps to the same day of the month, or its last', async () => {
  await start();
  act(() => cell('2026-12-16').querySelector('button')!.focus());
  key('PageDown');
  expect(document.activeElement).toBe(cell('2027-01-16').querySelector('button'));
  act(() => cell('2027-01-31').querySelector('button')!.focus());
  key('PageDown');
  expect(document.activeElement).toBe(cell('2027-02-28').querySelector('button'));
});

it('saves an event with ⌘Enter from anywhere in its window, if it can be', async () => {
  const saved = await start();
  press('New event');
  const notes = await screen.findByRole('textbox', { name: 'Notes' });
  expect(key('Enter', { ctrlKey: true }, notes)).toBe(false);
  expect(opened()).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText('Title'));
  fill('Title', 'Exam');
  key('Enter', { ctrlKey: true }, notes);
  expect(opened()).toBeNull();
  press('New event');
  fill('Title', 'Quiz');
  key('Enter', { ctrlKey: true }, document.body);
  expect((await saved()).map((e) => e.title)).toEqual(['Exam', 'Quiz']);
  expect((await saved())[0].notes).toBe('');
});
