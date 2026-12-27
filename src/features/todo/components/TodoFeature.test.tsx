import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { dayStamp } from '../../../lib/backup';
import { createMemoryAdapter } from '../../../lib/storage';
import { createTodoStore } from '..';
import { useTodos } from '../hooks/useTodos';
import type { Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(cleanup);

const task = (id: string, title: string, position: number, more: Partial<Todo> = {}) => ({
  id, title, position, due: null, doneAt: null, deletedAt: null, createdAt: 1, updatedAt: 1, ...more,
});

async function start(todos: Todo[] = []) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} />;
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!;
  };
}
const list = () => screen.queryByRole('list', { name: 'Tasks' });
const titles = () =>
  list() ? within(list()!).getAllByRole('textbox').map((el) => (el as HTMLTextAreaElement).value) : [];
const add = (title: string) => {
  const field = screen.getByRole('textbox', { name: 'Add a task' });
  fireEvent.change(field, { target: { value: title } });
  fireEvent.submit(field.closest('form')!);
  return field as HTMLInputElement;
};
const menu = (title: string, item: string) => {
  fireEvent.click(screen.getByRole('button', { name: `${title} options` }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};

it('adds tasks and saves them, ready for the next one', async () => {
  const saved = await start();
  expect(screen.getByText('Nothing to do')).toBeTruthy();
  add('Read chapter 3');
  const field = add('  Email Sam ');
  add('   ');
  expect(field.value.trim()).toBe('');
  expect(titles()).toEqual(['Email Sam', 'Read chapter 3']);
  expect((await saved()).map((t) => t.title)).toHaveLength(2);
});

it('moves a finished task to Completed, and back', async () => {
  const saved = await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  expect(titles()).toEqual(['Two']);
  expect(screen.getByText('Completed (1)')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('checkbox', { name: 'Two' }));
  expect((await saved()).find((t) => t.id === 'a')!.doneAt).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('checkbox', { name: 'One', hidden: true }));
  expect(titles()).toEqual(['One', 'Two']);
});

it('changes the text in place, and doesn’t leave it empty', async () => {
  const saved = await start([task('a', 'One', 0)]);
  const field = screen.getByRole('textbox', { name: 'Task' });
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value: 'One more' } });
  expect((await saved())[0].title).toBe('One more');
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.blur(field);
  expect(titles()).toEqual(['One']);
});

it('sets and removes a due date', async () => {
  const saved = await start([task('a', 'One', 0)]);
  const today = dayStamp();
  fireEvent.change(screen.getByLabelText('Due date for One'), { target: { value: today } });
  expect(screen.getByText('Today')).toBeTruthy();
  expect((await saved())[0].due).toBe(today);
  menu('One', 'Remove due date');
  expect(screen.queryByText('Today')).toBeNull();
});

it('ignores a year that is still being typed', async () => {
  const saved = await start([task('a', 'One', 0)]);
  fireEvent.change(screen.getByLabelText('Due date for One'), { target: { value: '0002-12-26' } });
  expect((await saved())[0].due).toBeNull();
});

it('moves tasks from the menu', async () => {
  await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  menu('Two', 'Move up');
  expect(titles()).toEqual(['Two', 'One']);
});

it('deletes a task and can undo it', async () => {
  await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  menu('One', 'Delete');
  expect(titles()).toEqual(['Two']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(titles()).toEqual(['One', 'Two']);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('clears the completed ones and can undo it', async () => {
  await start([task('a', 'One', 0, { doneAt: 5 }), task('b', 'Two', 1, { doneAt: 6 }), task('c', 'Three', 2)]);
  menu('To-do', 'Clear completed');
  expect(screen.queryByText(/^Completed/)).toBeNull();
  expect(titles()).toEqual(['Three']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(screen.getByText('Completed (2)')).toBeTruthy();
});

it('shows the task that a search opened, also a completed one', async () => {
  history.replaceState(null, '', '#/todo/a');
  await start([task('a', 'One', 0, { doneAt: 5 }), task('b', 'Two', 1)]);
  const row = screen.getByRole('checkbox', { name: 'One' }).closest('li')!;
  expect(row.className).toContain('found-block');
  expect(row.closest('details')!.open).toBe(true);
  fireEvent.pointerDown(document.body);
  expect(row.className).not.toContain('found-block');
});
