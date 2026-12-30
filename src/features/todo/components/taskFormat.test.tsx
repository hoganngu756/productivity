import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { useEvents, createEventStore } from '../../events';
import { TodoFeature, createTodoStore, useTodos, type TodoView } from '..';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(cleanup);

async function start(view: TodoView, more: object = {}) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', [{ id: 't', title: 'Buy milk', due: null, x: 0.1, y: 10, z: 1, position: 1, createdAt: 1, updatedAt: 1, ...more }]);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  const Page = () => <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: view, save: () => {} }} />;
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())![0];
  };
}
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Task' });
const select = (from: number, to: number) => {
  field().focus();
  field().setSelectionRange(from, to);
};
const press = (key: string) => fireEvent.keyDown(field(), { key, ctrlKey: true });
const shown = (tag: string) => [...document.querySelectorAll(`.task-text__copy .task-${tag}`)].map((el) => el.textContent);

it.each(['board', 'list', 'calendar'] as const)('makes selected words bold and italic with the keyboard on the %s', async (view) => {
  const saved = await start(view);
  select(4, 8);
  expect(press('b')).toBe(false);
  press('i');
  expect([shown('bold'), shown('italic')]).toEqual([['milk'], ['milk']]);
  expect([field().selectionStart, field().selectionEnd]).toEqual([4, 8]);
  const todo = await saved();
  expect(todo.title).toBe('Buy milk');
  expect(todo.marks).toEqual([{ kind: 'bold', from: 4, to: 8 }, { kind: 'italic', from: 4, to: 8 }]);
  press('b');
  expect(shown('bold')).toEqual([]);
});

it('starts and stops bold while typing', async () => {
  await start('list');
  const type = (text: string) => {
    const value = field().value + text;
    fireEvent.change(field(), { target: { value } });
  };
  select(8, 8);
  press('b');
  type('!');
  type('!');
  expect(shown('bold')).toEqual(['!!']);
  press('b');
  type('?');
  expect(shown('bold')).toEqual(['!!']);
});

it('keeps the formatting when it is saved, and when the text is put back', async () => {
  const saved = await start('list', { marks: [{ kind: 'underline', from: 0, to: 3 }] });
  expect(shown('underline')).toEqual(['Buy']);
  field().focus();
  fireEvent.change(field(), { target: { value: '' } });
  fireEvent.blur(field());
  expect(shown('underline')).toEqual(['Buy']);
  expect((await saved()).marks).toEqual([{ kind: 'underline', from: 0, to: 3 }]);
});
