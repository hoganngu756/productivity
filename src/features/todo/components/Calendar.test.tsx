import { act, cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore, loadTodoView } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 16, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const task = (id: string, title: string, due: string | null, more: Partial<Todo> = {}): Todo => ({
  ...createTodo({ title, due }, []), id, updatedAt: 1, ...more,
});

async function start(todos: Todo[] = []) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  await storage.set('todo.view', 'calendar');
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const view = await loadTodoView(storage);
  const eventStore = createEventStore(storage);
  const planned = (await eventStore.load()) ?? [];
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: planned, store: eventStore })} view={view} />;
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((t) => t.deletedAt === null);
  };
}
const cell = (day: string) => document.querySelector<HTMLElement>(`td[data-day="${day}"]`)!;
const inDay = (day: string) => [...cell(day).querySelectorAll('textarea')].map((el) => el.value);
const inList = (name: string) => {
  const list = screen.queryByRole('list', { name });
  return list ? within(list).getAllByRole('textbox').map((el) => (el as HTMLTextAreaElement).value) : [];
};
const row = (title: string) => screen.getByRole('checkbox', { name: title }).closest('li')!;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pick = (item: string) => fireEvent.click(screen.getByRole('menuitem', { name: item }));
const heading = () => screen.getByRole('heading', { level: 2, name: /\d{4}$/ }).textContent;
const drag = (title: string, to: Element) => {
  const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(row(title), { dataTransfer });
  const over = createEvent.dragOver(to, { dataTransfer });
  fireEvent(to, over);
  expect(over.defaultPrevented).toBe(true);
  fireEvent.drop(to, { dataTransfer });
};

it('opens at this month, with each task on its day', async () => {
  await start([task('a', 'Rent', '2026-12-18'), task('b', 'Someday', null), task('c', 'Later', '2027-01-20')]);
  expect(heading()).toBe('December 2026');
  expect(inDay('2026-12-18')).toEqual(['Rent']);
  expect(inList('No date')).toEqual(['Someday']);
  expect(screen.queryByDisplayValue('Later')).toBeNull();
  expect(screen.getByRole('button', { current: 'date' }).textContent).toBe('16');
});

it('goes to other months and back to today', async () => {
  await start([task('c', 'Later', '2027-01-20')]);
  press('Next month');
  expect(heading()).toBe('January 2027');
  expect(inDay('2027-01-20')).toEqual(['Later']);
  press('Today');
  expect(heading()).toBe('December 2026');
  press('Previous month');
  expect(heading()).toBe('November 2026');
});

it('only closes the menu of a day when you click elsewhere', async () => {
  await start();
  fireEvent.click(cell('2026-12-24'));
  expect(screen.getByRole('menu', { name: 'Add on Thu, Dec 24' })).toBeTruthy();
  fireEvent.pointerDown(cell('2026-12-10'));
  act(() => (document.activeElement as HTMLElement).blur());
  fireEvent.click(cell('2026-12-10'));
  expect(screen.queryByRole('menu')).toBeNull();
});

it('adds a task on the day you click, and drops it when nothing is written', async () => {
  const saved = await start();
  fireEvent.click(cell('2026-12-24'));
  pick('New task');
  const field = document.activeElement as HTMLTextAreaElement;
  expect(field.closest('td')).toBe(cell('2026-12-24'));
  fireEvent.change(field, { target: { value: 'Wrap gifts' } });
  // Clicking elsewhere only ends the writing.
  fireEvent.pointerDown(cell('2026-12-10'));
  act(() => field.blur());
  fireEvent.click(cell('2026-12-10'));
  expect(screen.queryByRole('menu')).toBeNull();
  expect((await saved()).map((t) => [t.title, t.due])).toEqual([['Wrap gifts', '2026-12-24']]);
  fireEvent.click(within(cell('2026-12-25')).getByRole('button', { name: /^Add on/ }));
  pick('New task');
  act(() => (document.activeElement as HTMLElement).blur());
  expect(await saved()).toHaveLength(1);
});

it('adds one without a date with New task', async () => {
  const saved = await start();
  press('New task');
  fireEvent.change(document.activeElement!, { target: { value: 'Read' } });
  expect((await saved()).map((t) => t.due)).toEqual([null]);
});

it('moves a task by dragging, which can be undone', async () => {
  const saved = await start([task('a', 'Rent', '2026-12-18'), task('b', 'Someday', null)]);
  drag('Rent', cell('2026-12-21'));
  expect(inDay('2026-12-21')).toEqual(['Rent']);
  press('Undo');
  expect(inDay('2026-12-18')).toEqual(['Rent']);
  drag('Someday', cell('2026-12-18'));
  expect(inDay('2026-12-18')).toEqual(['Rent', 'Someday']);
  drag('Rent', screen.getByRole('region', { name: 'No date' }));
  expect((await saved()).map((t) => t.due)).toEqual([null, '2026-12-18']);
});

it('keeps the focus on a task moved from its menu', async () => {
  await start([task('b', 'Someday', null)]);
  press('Someday options');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Tomorrow' }));
  expect(inDay('2026-12-17')).toEqual(['Someday']);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Someday options' }));
});

it('lists what is overdue from before the days you see', async () => {
  await start([task('a', 'Old', '2026-10-02'), task('b', 'Recent', '2026-12-14'), task('c', 'Did it', '2026-10-02', { doneAt: 5 })]);
  expect(inList('Overdue')).toEqual(['Old']);
  expect(inDay('2026-12-14')).toEqual(['Recent']);
  press('Next month');
  expect(inList('Overdue')).toEqual(['Old', 'Recent']);
});

it('marks what is overdue on its own day', async () => {
  await start([task('a', 'Late', '2026-12-14'), task('b', 'Now', '2026-12-16'), task('c', 'Did it', '2026-12-14', { doneAt: 5 })]);
  expect(row('Late').textContent).toContain('Overdue');
  expect(row('Now').textContent).not.toContain('Overdue');
  expect(screen.getAllByText('Overdue')).toHaveLength(1);
});

it('says on a phone which days have something overdue', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 640px)', addEventListener: () => {}, removeEventListener: () => {} }));
  await start([task('a', 'Late', '2026-12-14'), task('b', 'Now', '2026-12-16')]);
  expect(within(cell('2026-12-14')).getByRole('button', { name: 'Mon, Dec 14, 1 task, 1 overdue' })).toBeTruthy();
  expect(cell('2026-12-14').querySelectorAll('[data-overdue]')).toHaveLength(1);
  expect(within(cell('2026-12-16')).getByRole('button', { name: 'Wed, Dec 16, 1 task' })).toBeTruthy();
});

it('goes from day to day with the arrow keys, also into the next month', async () => {
  await start();
  const day = () => document.activeElement!.closest('td')!.dataset.day;
  act(() => screen.getByRole('button', { current: 'date' }).focus());
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
  expect(day()).toBe('2026-12-17');
  for (let i = 0; i < 3; i++) fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect(day()).toBe('2027-01-07');
  expect(heading()).toBe('January 2027');
  expect(document.querySelectorAll('td button[tabindex="0"]')).toHaveLength(1);
});

it('shows the month of a task that a search opened', async () => {
  history.replaceState(null, '', '#/todo/c');
  await start([task('c', 'Later', '2027-03-20')]);
  expect(heading()).toBe('March 2027');
});

it('lists the tasks of the day you pick where a month is too narrow for them', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  const saved = await start([task('a', 'Rent', '2026-12-18'), task('b', 'Now', '2026-12-16')]);
  expect(inList('Wed, Dec 16')).toEqual(['Now']);
  fireEvent.click(within(cell('2026-12-18')).getByRole('button', { name: /Dec 18, 1 task$/ }));
  expect(inList('Fri, Dec 18')).toEqual(['Rent']);
  press('Add a task on Fri, Dec 18');
  fireEvent.change(document.activeElement!, { target: { value: 'Call' } });
  expect((await saved()).at(-1)!.due).toBe('2026-12-18');
});

it('lists what is due today at T, also in a narrow window', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 640px)', addEventListener: () => {}, removeEventListener: () => {} }));
  await start([task('b', 'Now', '2026-12-16')]);
  fireEvent.click(cell('2026-12-14').querySelector('button')!);
  expect(screen.queryByRole('checkbox', { name: 'Now' })).toBeNull();
  fireEvent.keyDown(document.body, { key: 't' });
  expect(screen.getByRole('checkbox', { name: 'Now' })).toBeTruthy();
});

const type = (text: string) => fireEvent.change(document.activeElement!, { target: { value: text } });
const key = (name: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(document.activeElement!, { key: name, ...more });

it('starts the next task on the same day with Enter, and stops at an empty one', async () => {
  const saved = await start([task('a', 'Rent', '2026-12-18')]);
  press('Add on Fri, Dec 18');
  pick('New task');
  type('Milk');
  key('Enter');
  type('Eggs');
  expect(key('Enter', { shiftKey: true })).toBe(true);
  key('Enter');
  expect(inDay('2026-12-18')).toEqual(['Rent', 'Milk', 'Eggs', '']);
  key('Enter');
  expect(inDay('2026-12-18')).toEqual(['Rent', 'Milk', 'Eggs']);
  expect(document.activeElement).toBe(within(cell('2026-12-18')).getByRole('button', { name: 'Add on Fri, Dec 18' }));
  expect((await saved()).map((t) => [t.title, t.due])).toEqual([['Rent', '2026-12-18'], ['Milk', '2026-12-18'], ['Eggs', '2026-12-18']]);
});

it('does not carry over a repeat, nor add to what is overdue', async () => {
  const saved = await start([task('a', 'Quiz', '2026-12-18', { repeat: { days: [5] } }), task('b', 'Late', '2026-10-02')]);
  act(() => row('Quiz').querySelector('textarea')!.focus());
  key('Enter');
  type('Milk');
  expect((await saved()).find((t) => t.title === 'Milk')!.repeat).toBeNull();
  act(() => row('Late').querySelector('textarea')!.focus());
  key('Enter');
  expect(inList('Overdue')).toEqual(['Late']);
  expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Late' }));
});

const laterOn = (now: Date) => {
  vi.setSystemTime(now);
  act(() => void vi.advanceTimersByTime(31_000));
};
it('goes along to the next month at midnight, but not while you write', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date(2026, 11, 31, 23, 59) });
  await start([task('a', 'Rent', '2026-12-18')]);
  const text = row('Rent').querySelector('textarea')!;
  act(() => text.focus());
  laterOn(new Date(2027, 0, 1, 0, 1));
  expect(heading()).toBe('December 2026');
  act(() => text.blur());
  laterOn(new Date(2027, 0, 1, 0, 2));
  expect(heading()).toBe('January 2027');
});

it('stays in a month you went to', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date(2026, 11, 31, 23, 59) });
  await start();
  press('Previous month');
  laterOn(new Date(2027, 0, 1, 0, 1));
  expect(heading()).toBe('November 2026');
});

it('lists the new day on a phone after midnight, unless you picked another', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date(2026, 11, 16, 23, 59) });
  await start([task('a', 'Rent', '2026-12-17')]);
  laterOn(new Date(2026, 11, 17, 0, 1));
  expect(inList('Thu, Dec 17')).toEqual(['Rent']);
  fireEvent.click(within(cell('2026-12-20')).getByRole('button'));
  laterOn(new Date(2026, 11, 18, 0, 1));
  expect(within(cell('2026-12-20')).getByRole('button').getAttribute('aria-pressed')).toBe('true');
});

it('goes to the month of what was undone or done again', async () => {
  await start([task('a', 'Rent', '2026-12-18')]);
  drag('Rent', cell('2026-12-22'));
  press('Next month');
  press('Next month');
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect(heading()).toBe('December 2026');
  expect(inDay('2026-12-18')).toEqual(['Rent']);
  press('Next month');
  press('Next month');
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: true });
  expect(heading()).toBe('December 2026');
});

it('goes to the day of an event that is undone, and stays where that shows already', async () => {
  await start();
  press('Next month');
  fireEvent.click(cell('2027-01-31').querySelector('.cal__day')!);
  pick('New event');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Exam' } });
  press('Add event');
  press('Next month');
  // The first week of February has the end of January too.
  expect(cell('2027-01-31')).toBeNull();
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect(heading()).toBe('January 2027');
});

it('keeps the keys on the calendar when it goes along at midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date(2026, 11, 31, 23, 59) });
  await start();
  fireEvent.keyDown(document.body, { key: 't' });
  laterOn(new Date(2027, 0, 1, 0, 1));
  expect(document.activeElement!.closest('td')!.dataset.day).toBe('2027-01-01');
});

it('splits a task where you press Enter, on its day', async () => {
  const saved = await start([task('a', 'Milk eggs', '2026-12-18')]);
  const text = row('Milk eggs').querySelector('textarea')!;
  act(() => text.focus());
  text.setSelectionRange(4, 4);
  key('Enter');
  expect((await saved()).map((t) => [t.title, t.due])).toEqual([['Milk', '2026-12-18'], ['eggs', '2026-12-18']]);
});

it('starts a new event in the month you see, or on the day that has the focus', async () => {
  await start();
  const date = () => screen.getByLabelText<HTMLInputElement>('Date').value;
  press('New event');
  expect(date()).toBe('2026-12-16');
  press('Cancel');
  press('Next month');
  press('New event');
  expect(date()).toBe('2027-01-01');
  press('Cancel');
  act(() => cell('2027-01-20').querySelector<HTMLElement>('.cal__day')!.focus());
  key('e');
  expect(date()).toBe('2027-01-20');
});

it('goes back to a task that is looked for twice', async () => {
  await start([task('c', 'Later', '2027-03-20')]);
  const search = () =>
    act(async () => {
      window.location.hash = '#/todo/c';
      await new Promise((r) => setTimeout(r, 20));
    });
  await search();
  expect(heading()).toBe('March 2027');
  fireEvent.pointerDown(document.body);
  press('Next month');
  await search();
  expect(heading()).toBe('March 2027');
});

const busy = (n: number, due = '2026-12-18') => Array.from({ length: n }, (_, i) => task(`b${i}`, `Busy ${i + 1}`, due, { position: i }));
const more = (day: string) => cell(day).querySelector<HTMLButtonElement>('.cal__more');

it('shows three of a full day, and the rest when you ask for them', async () => {
  await start([...busy(7), ...busy(4, '2026-12-21').map((t) => ({ ...t, id: `c${t.id}` }))]);
  expect(inDay('2026-12-18')).toEqual(['Busy 1', 'Busy 2', 'Busy 3']);
  expect(more('2026-12-18')!.textContent).toBe('+4 more');
  // Hiding only one would save no room.
  expect(inDay('2026-12-21')).toHaveLength(4);
  expect(more('2026-12-21')).toBeNull();
  press('4 more on Fri, Dec 18');
  expect(inDay('2026-12-18')).toHaveLength(7);
  expect(screen.queryByRole('menu')).toBeNull();
  press('Show less of Fri, Dec 18');
  expect(inDay('2026-12-18')).toHaveLength(3);
});

it('opens a full day for a task you add to it', async () => {
  await start(busy(6));
  fireEvent.click(cell('2026-12-18'));
  pick('New task');
  expect(inDay('2026-12-18')).toHaveLength(7);
  type('Call');
  expect(document.activeElement).toBe(within(cell('2026-12-18')).getByDisplayValue('Call'));
});

it('opens a full day for a task you move to it', async () => {
  await start([...busy(6), task('m', 'Move me', '2026-12-21', { position: 9 })]);
  drag('Move me', cell('2026-12-18'));
  expect(inDay('2026-12-18')).toContain('Move me');
});

it('opens a full day for a task that a search opened', async () => {
  await start(busy(6));
  act(() => {
    history.replaceState(null, '', '#/todo/b5');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  await waitFor(() => expect(inDay('2026-12-18')).toContain('Busy 6'));
});

it('lists the tasks of a day under the month on a tablet too', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(hover: none) and (max-width: 1200px)', addEventListener() {}, removeEventListener() {} }));
  await start([task('b', 'Now', '2026-12-16')]);
  expect(inDay('2026-12-16')).toEqual([]);
  expect(inList('Wed, Dec 16')).toEqual(['Now']);
});

it('opens the menu of a day beside its number too', async () => {
  await start();
  fireEvent.click(cell('2026-12-24').querySelector('.menu')!);
  expect(screen.getByRole('menu', { name: 'Add on Thu, Dec 24' })).toBeTruthy();
});
