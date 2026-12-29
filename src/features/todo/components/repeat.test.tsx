import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore, type TodoView } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  // A Saturday.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const DAILY = { days: [0, 1, 2, 3, 4, 5, 6] };
async function start(more: Partial<Todo> = {}, view: TodoView = 'list') {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', [{ ...createTodo({ title: 'Run', x: 0, y: 10 }, []), id: 'a', updatedAt: 1, ...more }]);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const eventStore = createEventStore(storage);
  const planned = (await eventStore.load()) ?? [];
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: planned, store: eventStore })} view={{ initial: view, save: () => {} }} />;
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((t) => t.deletedAt === null);
  };
}
const menu = (item: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Run options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};
const click = (role: string, name: string | RegExp) => fireEvent.click(screen.getByRole(role, { name, hidden: true }));

it('repeats a task on the days you choose, from the first of them', async () => {
  const saved = await start();
  menu('Repeat');
  expect((screen.getByRole('radio', { name: 'Doesn’t repeat', hidden: true }) as HTMLInputElement).checked).toBe(true);
  click('radio', 'Every week on');
  // Starts with the day it is on.
  click('checkbox', 'Saturday');
  expect((screen.getByRole('button', { name: 'Save', hidden: true }) as HTMLButtonElement).disabled).toBe(true);
  click('checkbox', 'Monday');
  click('checkbox', 'Thursday');
  click('button', 'Save');
  expect((await saved())[0]).toMatchObject({ repeat: { days: [1, 4] }, due: '2026-12-28' });
  expect(screen.getByRole('img', { name: 'Repeats every Mon and Thu' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await saved())[0]).toMatchObject({ repeat: null, due: null });
});

it('stops repeating from the same place, or without a date', async () => {
  const saved = await start({ repeat: DAILY, due: '2026-12-26' });
  menu('Repeat');
  expect((screen.getByRole('radio', { name: 'Every day', hidden: true }) as HTMLInputElement).checked).toBe(true);
  click('radio', 'Doesn’t repeat');
  click('button', 'Save');
  expect((await saved())[0]).toMatchObject({ repeat: null, due: '2026-12-26' });
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  menu('Remove date');
  expect((await saved())[0]).toMatchObject({ repeat: null, due: null });
});

it.each(['board', 'list', 'calendar'] as const)('brings a finished one back for the next day, on the %s', async (view) => {
  const saved = await start({ repeat: DAILY, due: '2026-12-26' }, view);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Run' }));
  // Not beside the one that is about to go.
  expect(screen.getAllByRole('checkbox', { name: 'Run' })).toHaveLength(1);
  expect(screen.getByRole('status').textContent).toBe('Finished “Run”. Next: Tomorrow.');
  await waitFor(() => expect(screen.getAllByRole('checkbox', { name: 'Run', hidden: true })).toHaveLength(2), { timeout: 2000 });
  expect((await saved()).map((t) => [t.due, t.doneAt !== null])).toEqual([['2026-12-26', true], ['2026-12-27', false]]);
  // The finished one says nothing about repeating.
  expect(within(screen.getByRole('list', { name: 'Done', hidden: true })).queryByRole('img', { hidden: true })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await saved()).map((t) => [t.due, t.doneAt])).toEqual([['2026-12-26', null]]);
});
