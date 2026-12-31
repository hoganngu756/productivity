import { act, cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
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
