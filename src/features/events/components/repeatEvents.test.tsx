import { act, cleanup, createEvent as domEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createTodoStore, loadTodoView, useTodos } from '../../todo';
import { createEventStore, useEvents, type CalendarEvent } from '..';
import { createEvent } from '../logic/event';

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  // A Wednesday.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 16, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const LECTURE: CalendarEvent = { ...createEvent({ title: 'Lecture', day: '2026-12-02', start: '09:00', end: '10:00' }), id: 'l', updatedAt: 1, repeat: { days: [3] }, until: null, skipped: [] };
async function start(events: CalendarEvent[] = [LECTURE]) {
  const storage = createMemoryAdapter();
  await storage.set('calendar.events', events);
  await storage.set('todo.view', 'calendar');
  const store = createEventStore(storage);
  const todoStore = createTodoStore(storage);
  const initial = (await store.load())!;
  const view = await loadTodoView(storage);
  const Page = () => <TodoFeature data={useTodos({ initial: [], store: todoStore })} events={useEvents({ initial, store })} view={view} />;
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((e) => e.deletedAt === null);
  };
}
const cell = (day: string) => document.querySelector<HTMLElement>(`td[data-day="${day}"]`)!;
const shown = () => [...document.querySelectorAll<HTMLElement>('td [data-event]')].map((el) => `${el.closest('td')!.dataset.day!.slice(5)} ${el.textContent!.replace(/^.*M/, '').trim()}`);
const ALL = ['12-02 Lecture', '12-09 Lecture', '12-16 Lecture', '12-23 Lecture', '12-30 Lecture'];
const without = (day: string) => ALL.filter((one) => !one.startsWith(day));
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openOn = (day: string) => fireEvent.click(cell(day).querySelector('[data-event]')!);
/** Answers whether it is about one of them, or all. */
const answer = (which: RegExp, button: string) => {
  const asked = within(document.querySelector<HTMLElement>('dialog')!);
  fireEvent.click(asked.getByRole('radio', { name: which }));
  fireEvent.click(asked.getByRole('button', { name: button, hidden: true }));
};
const ONE = /^Only this one/;
const EACH = 'All of them';

it('adds one for some days of the week, up to a day', async () => {
  const saved = await start([]);
  press('New event');
  fill('Title', 'Lecture');
  expect(screen.queryByLabelText('Until')).toBeNull();
  fill('Repeat', 'days');
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Wednesday' }).checked).toBe(true);
  // It goes along with the date, until you pick days yourself.
  fill('Date', '2026-12-17');
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Thursday' }).checked).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Thursday' }));
  press('Add event');
  expect(screen.getByText('Choose at least one day.')).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Monday' }));
  fill('Until', '2026-12-18');
  press('Add event');
  expect(screen.getByText('It has to happen at least once by then.')).toBeTruthy();
  fill('Until', '2026-12-28');
  press('Add event');
  expect(shown()).toEqual(['12-21 Lecture', '12-28 Lecture']);
  expect(await saved()).toMatchObject([{ day: '2026-12-21', repeat: { days: [1] }, until: '2026-12-28' }]);
  expect(screen.getByText('Added “Lecture”. It repeats every Mon.')).toBeTruthy();
});

it('changes only one of them, or all', async () => {
  const saved = await start();
  expect(shown()).toEqual(ALL);
  openOn('2026-12-09');
  fill('Title', 'Exam');
  press('Save');
  answer(ONE, 'Save');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(shown()).toEqual(ALL.map((one) => (one.startsWith('12-09') ? '12-09 Exam' : one)));
  expect((await saved()).find((e) => e.title === 'Exam')!.repeat).toBeUndefined();
  press('Undo');
  expect(shown()).toEqual(ALL);
  openOn('2026-12-09');
  fill('Title', 'Seminar');
  press('Save');
  answer(new RegExp(EACH), 'Save');
  expect(shown()).toEqual(ALL.map((one) => one.replace('Lecture', 'Seminar')));
});

it('moves only the one whose date you change or that you drag', async () => {
  await start();
  openOn('2026-12-09');
  fill('Date', '2026-12-10');
  expect(screen.getByText('A new date only moves this one.')).toBeTruthy();
  press('Save');
  expect(document.querySelector('dialog')).toBeNull();
  expect(shown().sort()).toEqual([...without('12-09'), '12-10 Lecture'].sort());
  const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
  fireEvent.dragStart(cell('2026-12-23').querySelector('.cal-event')!, { dataTransfer });
  expect(document.querySelectorAll('[data-dragging]')).toHaveLength(1);
  fireEvent(cell('2026-12-22'), domEvent.dragOver(cell('2026-12-22'), { dataTransfer }));
  fireEvent.drop(cell('2026-12-22'), { dataTransfer });
  expect(shown()).toContain('12-22 Lecture');
  expect(shown()).not.toContain('12-23 Lecture');
  press('Undo');
  expect(shown()).toContain('12-23 Lecture');
  expect(shown()).not.toContain('12-22 Lecture');
});

it('changes all of them when you change how it repeats', async () => {
  await start();
  openOn('2026-12-16');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Friday' }));
  fill('Until', '2026-12-11');
  press('Save');
  expect(shown()).toEqual(['12-02 Lecture', '12-04 Lecture', '12-09 Lecture', '12-11 Lecture']);
  openOn('2026-12-09');
  fill('Repeat', 'none');
  press('Save');
  expect(shown()).toEqual(['12-09 Lecture']);
});

it('deletes one or all, from its window and with the key', async () => {
  const saved = await start();
  openOn('2026-12-09');
  press('Delete');
  answer(ONE, 'Delete');
  expect(shown()).toEqual(without('12-09'));
  expect(screen.getByText('Deleted “Lecture” on Wed, Dec 9.')).toBeTruthy();
  const el = cell('2026-12-23').querySelector<HTMLElement>('[data-event]')!;
  act(() => el.focus());
  fireEvent.keyDown(el, { key: 'Delete' });
  answer(ONE, 'Delete');
  expect(shown()).toEqual(['12-02 Lecture', '12-16 Lecture', '12-30 Lecture']);
  await waitFor(() => expect(document.activeElement).toBe(cell('2026-12-23').querySelector('.cal__day')));
  openOn('2026-12-02');
  press('Delete');
  answer(new RegExp(EACH), 'Delete');
  expect(shown()).toEqual([]);
  expect(await saved()).toEqual([]);
});

it('goes altogether with the last one', async () => {
  const saved = await start([{ ...LECTURE, until: '2026-12-08' }]);
  openOn('2026-12-02');
  press('Delete');
  answer(ONE, 'Delete');
  expect(await saved()).toEqual([]);
});

it('duplicates only the one you selected', async () => {
  const saved = await start();
  const el = cell('2026-12-09').querySelector<HTMLElement>('[data-event]')!;
  act(() => el.focus());
  fireEvent.keyDown(el, { key: 'd', ctrlKey: true });
  expect(shown()).toHaveLength(6);
  expect((await saved())[1]).toMatchObject({ day: '2026-12-09' });
});

it('stays in the month you see after an undo there', async () => {
  await start();
  press('Next month');
  openOn('2027-01-20');
  press('Delete');
  answer(ONE, 'Delete');
  press('Undo');
  expect(screen.getByRole('heading', { level: 2, name: 'January 2027' })).toBeTruthy();
  expect(shown()).toContain('01-20 Lecture');
});

it('lists it once under Coming up, and opens the next one from a search', async () => {
  history.replaceState(null, '', '#/todo/event/l');
  await start();
  expect(screen.getByLabelText<HTMLInputElement>('Date').value).toBe('2026-12-23');
  press('Cancel');
  expect(within(screen.getByRole('region', { name: 'Coming up' })).getAllByRole('button')).toHaveLength(1);
});
