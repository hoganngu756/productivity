import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createBoardStore, createTodoStore, loadTodoView, useTodos } from '..';
import { createEventStore, useEvents } from '../../events';
import { FIRST_BOARD } from '../logic/board';
import { createTodo, type Todo } from '../logic/todo';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const WORK = { ...FIRST_BOARD, id: 'work', name: 'Work', position: 5, createdAt: 5, updatedAt: 5 };
const note = (id: string, x: number, more: Partial<Todo> = {}): Todo => ({ ...createTodo({ id, title: id, x, y: 100 }, []), updatedAt: 1, ...more });
const NOTES = [note('One', 0, { position: 1 }), note('Two', 0.5, { position: 2 }), note('Three', 1, { position: 3 })];

async function start(todos: Todo[], boards = [FIRST_BOARD]) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  await storage.set('todo.boards', boards);
  const store = createTodoStore(storage);
  const boardStore = createBoardStore(storage);
  const eventStore = createEventStore(storage);
  const [initial, view] = [(await store.load())!, await loadTodoView(storage)];
  const boardData = { initial: boards, store: boardStore };
  function Page() {
    return <TodoFeature data={useTodos({ initial, store, boards: boardData })} events={useEvents({ initial: [], store: eventStore })} view={view} />;
  }
  const { container } = render(<Page />);
  return {
    container,
    saved: async () => {
      await act(() => new Promise((r) => setTimeout(r, 5)));
      return Object.fromEntries((await store.load())!.map((t) => [t.id, t]));
    },
  };
}
const card = (name: string) => screen.getByRole('button', { name: `${name} options` }).closest('li')!;
const text = (name: string) => card(name).querySelector('textarea')!;
const shown = () => screen.queryAllByRole('checkbox').map((el) => el.getAttribute('aria-label'));
const press = (key: string, more: KeyboardEventInit = {}, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key, ...more });
// jsdom isn't a Mac.
const undo = () => press('z', { ctrlKey: true });
const redo = () => press('Z', { ctrlKey: true, shiftKey: true });
const menu = (name: string, item: string) => {
  fireEvent.click(screen.getByRole('button', { name: `${name} options` }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};
const connect = (name: string, to: string) => {
  menu(name, 'Connect');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: to }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};
const strings = () => document.querySelectorAll('.string').length;

it('undoes one change after another, and does them again', async () => {
  const { saved } = await start(NOTES);
  connect('One', 'Two');
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Three' }), { key: 'ArrowDown' });
  menu('Two', 'Delete');
  expect(shown()).toEqual(['One', 'Three']);
  undo();
  expect(shown()).toEqual(['One', 'Two', 'Three']);
  expect(screen.getByText('Undone: Deleted “Two”.')).toBeTruthy();
  expect((await saved()).Three.y).toBe(124);
  undo();
  expect((await saved()).Three.y).toBe(100);
  expect(strings()).toBe(1);
  undo();
  expect(strings()).toBe(0);
  // Nothing left.
  expect(undo()).toBe(true);
  redo();
  redo();
  press('y', { ctrlKey: true });
  expect(shown()).toEqual(['One', 'Three']);
  expect((await saved()).Three.y).toBe(124);
  expect(redo()).toBe(true);
});

it('forgets what was undone once you change something else', async () => {
  await start(NOTES);
  connect('One', 'Two');
  undo();
  menu('Three', 'Delete');
  redo();
  expect([strings(), shown()]).toEqual([0, ['One', 'Two']]);
});

it('takes the Undo button and the keys as the same thing', async () => {
  await start(NOTES);
  menu('Three', 'Delete');
  connect('One', 'Two');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect([strings(), shown().length]).toEqual([0, 2]);
  undo();
  expect([strings(), shown().length]).toEqual([0, 3]);
  redo();
  redo();
  expect([strings(), shown().length]).toEqual([1, 2]);
});

it('leaves typing to the browser, and undoes all of it once you left the note', async () => {
  await start(NOTES);
  menu('Three', 'Delete');
  act(() => text('One').focus());
  // Nothing typed here yet.
  expect(undo()).toBe(false);
  expect(shown()).toHaveLength(3);
  const box = text('One');
  fireEvent.change(box, { target: { value: 'One m' } });
  fireEvent.change(box, { target: { value: 'One more' } });
  expect(undo()).toBe(true);
  expect(box.value).toBe('One more');
  act(() => box.blur());
  undo();
  expect(box.value).toBe('One');
});

it('takes back a new note, with what you wrote on it', async () => {
  const { saved } = await start(NOTES);
  press('n', {}, document.body);
  const box = document.activeElement as HTMLTextAreaElement;
  expect(box.tagName).toBe('TEXTAREA');
  fireEvent.change(box, { target: { value: 'New' } });
  act(() => box.blur());
  expect(shown()).toHaveLength(4);
  undo();
  expect(shown()).toHaveLength(3);
  // Not lost: it's in Recently deleted.
  expect(Object.values(await saved()).find((t) => t.title === 'New')!.deletedAt).not.toBeNull();
  redo();
  expect(shown()).toContain('New');
  // One without anything on it just goes.
  press('n', {}, document.body);
  undo();
  expect(shown()).toHaveLength(4);
});

it('undoes finishing a repeating task, without leaving its next one behind', async () => {
  const { saved } = await start([note('Daily', 0, { due: '2026-01-01', repeat: { days: [0, 1, 2, 3, 4, 5, 6] } })]);
  const ids = Object.keys(await saved());
  fireEvent.click(screen.getByRole('checkbox', { name: 'Daily' }));
  undo();
  const after = await saved();
  expect(Object.keys(after)).toEqual(ids);
  expect(after.Daily.doneAt).toBeNull();
});

it('opens the board where something was undone', async () => {
  await start([note('One', 0), note('Far', 0, { boardId: 'work' })], [FIRST_BOARD, WORK]);
  menu('One', 'Delete');
  fireEvent.click(screen.getByRole('button', { name: /^Boards, / }));
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Work' }));
  expect(shown()).toEqual(['Far']);
  undo();
  expect(shown()).toEqual(['One']);
});

it('undoes nothing that was erased for good', async () => {
  vi.stubGlobal('confirm', () => true);
  await start(NOTES);
  menu('Two', 'Delete');
  fireEvent.click(screen.getByRole('button', { name: 'To-do options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Recently deleted' }));
  await act(() => new Promise((r) => setTimeout(r, 5)));
  expect(undo()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Delete all for good' }));
  act(() => {
    history.replaceState(null, '', '#/todo');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(undo()).toBe(true);
  expect(shown()).toEqual(['One', 'Three']);
});

it('has keys for the views, zooming, and new things', async () => {
  await start(NOTES);
  const scale = () => screen.getByRole('list', { name: 'Board' }).style.scale;
  press('-');
  press('-');
  expect(scale()).toBe('0.75');
  press('=');
  expect(scale()).toBe('0.9');
  press('0');
  expect(scale()).toBe('');
  press('l');
  expect(screen.getByRole('radio', { name: 'List' }).getAttribute('aria-checked')).toBe('true');
  press('n');
  expect(document.activeElement!.closest('.todos')).toBeTruthy();
  expect(['INPUT', 'TEXTAREA']).toContain(document.activeElement!.tagName);
  // It's a letter there.
  expect(press('b')).toBe(true);
  expect(screen.getByRole('radio', { name: 'List' }).getAttribute('aria-checked')).toBe('true');
  press('c', {}, document.body);
  expect(screen.getByRole('radio', { name: 'Calendar' }).getAttribute('aria-checked')).toBe('true');
  press('e', {}, document.body);
  expect(screen.getByRole('dialog')).toBeTruthy();
});

it('leaves keys alone with others held down, in a window, or on another tab of the app', async () => {
  const { container } = await start(NOTES);
  for (const held of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) expect(press('l', held)).toBe(true);
  menu('One', 'Delete');
  container.hidden = true;
  expect([press('l', {}, document.body), press('z', { ctrlKey: true }, document.body)]).toEqual([true, true]);
  container.hidden = false;
  press('?', { shiftKey: true }, document.body);
  const list = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  expect(list.textContent).toContain('Ctrl+Z');
  expect(undo()).toBe(true);
  fireEvent.click(within(list).getByRole('button', { name: 'Close' }));
  undo();
  expect(shown()).toHaveLength(3);
});
