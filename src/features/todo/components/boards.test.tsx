import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dayStamp } from '../../../lib/backup';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createBoardStore, createTodoStore, loadTodoView, useTodos } from '..';
import { createEventStore, useEvents } from '../../events';
import { FIRST_BOARD } from '../logic/board';
import { createTodo, type Todo } from '../logic/todo';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const WORK = { ...FIRST_BOARD, id: 'work', name: 'Work', position: 5, createdAt: 5, updatedAt: 5 };
const TWO = [FIRST_BOARD, WORK];
const task = (title: string, boardId = FIRST_BOARD.id, more: Partial<Todo> = {}): Todo => ({
  ...createTodo({ id: title, title, boardId, x: 0.2, y: 10 }, []), updatedAt: 1, ...more,
});

async function start(todos: unknown[], boards: unknown[] | null = null, storage = createMemoryAdapter()) {
  if (todos.length > 0) await storage.set('todo.todos', todos);
  if (boards) await storage.set('todo.boards', boards);
  const store = createTodoStore(storage);
  const boardStore = createBoardStore(storage);
  const eventStore = createEventStore(storage);
  const [initial, view] = [(await store.load()) ?? [], await loadTodoView(storage)];
  const boardData = { initial: (await boardStore.load()) ?? [FIRST_BOARD], store: boardStore };
  function Page() {
    return <TodoFeature data={useTodos({ initial, store, boards: boardData })} events={useEvents({ initial: [], store: eventStore })} view={view} />;
  }
  render(<Page />);
  const saved = async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return { todos: (await store.load()) ?? [], boards: (await boardStore.load()) ?? [] };
  };
  return { saved, storage };
}
const picker = () => screen.getByRole('button', { name: /^Boards, / });
const pick = (name: string, role = 'menuitemradio') => {
  fireEvent.click(picker());
  fireEvent.click(screen.getByRole(role, { name }));
};
const choose = (view: string) => fireEvent.click(screen.getByRole('radio', { name: view }));
const shown = () => screen.queryAllByRole('checkbox').map((el) => el.getAttribute('aria-label'));
const name = (value: string, submit: string) => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: submit }));
};

it('keeps the tasks from before there were boards, on “My board”', async () => {
  await start([{ id: 'a', title: 'Old', x: 0.4, y: 30, updatedAt: 9 }]);
  expect(picker().textContent).toBe('My board');
  expect(shown()).toEqual(['Old']);
});

it('adds a board, opens it, and puts new tasks there', async () => {
  const { saved, storage } = await start([task('One')]);
  pick('New board', 'menuitem');
  expect(screen.getByRole('dialog', { name: 'New board' })).toBeTruthy();
  name('  Work ', 'Add');
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  fireEvent.change(document.activeElement!, { target: { value: 'Two' } });
  const { boards, todos } = await saved();
  expect(boards.map((b) => b.name)).toEqual(['My board', 'Work']);
  expect(todos.find((t) => t.title === 'Two')!.boardId).toBe(boards[1].id);
  pick('My board');
  expect(shown()).toEqual(['One']);
  pick('Work');
  cleanup();
  // The one you had open comes back.
  await start([], null, storage);
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual(['Two']);
});

it('renames a board, but not to a name another one has', async () => {
  const { saved } = await start([task('One')], TWO);
  pick('Rename board', 'menuitem');
  name('work', 'Save');
  expect(screen.getByRole('alert').textContent).toMatch(/already have a board/);
  name('Biology', 'Save');
  expect(picker().textContent).toBe('Biology');
  expect((await saved()).boards.map((b) => b.name)).toEqual(['Biology', 'Work']);
  expect(shown()).toEqual(['One']);
});

it('deletes a board with its tasks, with Undo', async () => {
  const { saved } = await start([task('One'), task('Two', 'work'), task('Before', 'work', { deletedAt: Date.now() - 5000 })], TWO);
  pick('Work');
  pick('Delete board', 'menuitem');
  expect(picker().textContent).toBe('My board');
  expect(shown()).toEqual(['One']);
  expect((await saved()).todos.filter((t) => t.deletedAt === null).map((t) => t.title)).toEqual(['One']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual(['Two']);
  expect((await saved()).todos.find((t) => t.title === 'Before')!.deletedAt).not.toBeNull();
});

it('keeps the last board', async () => {
  await start([task('One')]);
  fireEvent.click(picker());
  expect(screen.getByRole('menuitem', { name: 'Delete board' }).getAttribute('aria-disabled')).toBe('true');
});

it('restores a board from Recently deleted, as one thing with its tasks', async () => {
  await start([task('One'), task('Two', 'work')], TWO);
  pick('Work');
  pick('Delete board', 'menuitem');
  act(() => {
    window.location.hash = '#/todo/deleted';
    window.dispatchEvent(new Event('hashchange'));
  });
  const rows = within(screen.getByRole('list', { name: 'Recently deleted' })).getAllByRole('listitem');
  expect(rows).toHaveLength(1);
  expect(rows[0].textContent).toMatch(/Work.*Board with 1 task/);
  fireEvent.click(screen.getByRole('button', { name: 'Restore Work' }));
  act(() => {
    window.location.hash = '#/todo';
    window.dispatchEvent(new Event('hashchange'));
  });
  pick('Work');
  expect(shown()).toEqual(['Two']);
});

it('moves a task to another board, where it finds a free place, with Undo', async () => {
  const { saved } = await start([task('One'), task('Two')], TWO);
  fireEvent.click(screen.getByRole('button', { name: 'One options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Move to board' }));
  expect(within(screen.getByRole('radiogroup', { name: 'Board' })).getAllByRole('radio')).toHaveLength(2);
  fireEvent.click(screen.getByRole('radio', { name: 'Work' }));
  fireEvent.click(screen.getByRole('button', { name: 'Move' }));
  expect(shown()).toEqual(['Two']);
  expect((await saved()).todos.find((t) => t.title === 'One')).toMatchObject({ boardId: 'work', x: null, y: null });
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await saved()).todos.find((t) => t.title === 'One')).toMatchObject({ boardId: FIRST_BOARD.id, x: 0.2, y: 10 });
  expect(shown()).toEqual(['One', 'Two']);
});

it('offers no other board to move to while there is one', async () => {
  await start([task('One')]);
  fireEvent.click(screen.getByRole('button', { name: 'One options' }));
  expect(screen.queryByRole('menuitem', { name: 'Move to board' })).toBeNull();
});

it('lists the tasks of the board you are on, also the finished ones', async () => {
  await start([task('One'), task('Two', 'work'), task('Done here', undefined, { doneAt: 5 }), task('Done there', 'work', { doneAt: 5 })], TWO);
  choose('List');
  expect(within(screen.getByRole('list', { name: 'Tasks' })).getAllByRole('checkbox')).toHaveLength(1);
  expect(shown()).toEqual(['One', 'Done here']);
});

it('shows the tasks of all boards on the calendar, and says which they are on', async () => {
  const due = dayStamp();
  const { saved } = await start([task('One', undefined, { due }), task('Two', 'work', { due })], TWO);
  choose('Calendar');
  expect(shown()).toEqual(['One', 'Two']);
  expect(picker().textContent).toBe('All boards');
  expect(screen.getByRole('checkbox', { name: 'Two' }).closest('li')!.textContent).toContain('Work');
  fireEvent.click(screen.getByRole('button', { name: 'New task' }));
  fireEvent.change(document.activeElement!, { target: { value: 'Three' } });
  expect((await saved()).todos.find((t) => t.title === 'Three')!.boardId).toBe(FIRST_BOARD.id);
  // Picking one opens it.
  pick('Work');
  expect(screen.getByRole('radio', { name: 'Board' }).getAttribute('aria-checked')).toBe('true');
  expect(shown()).toEqual(['Two']);
});

it('opens the board of a task that a search found', async () => {
  await start([task('One'), task('Two', 'work')], TWO);
  act(() => {
    window.location.hash = '#/todo/Two';
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual(['Two']);
});

it('remembers how wide each board was arranged, and takes over the width from before', async () => {
  const storage = createMemoryAdapter();
  await storage.set('todo.boardWidth', 900);
  const view = await loadTodoView(storage);
  expect(view.widths).toEqual({ [FIRST_BOARD.id]: 900 });
  view.saveWidths!({ ...view.widths, work: 700 });
  expect((await loadTodoView(storage)).widths).toEqual({ [FIRST_BOARD.id]: 900, work: 700 });
});

const inMenu = () => {
  fireEvent.click(picker());
  const names = screen.getAllByRole('menuitemradio').map((el) => el.textContent);
  fireEvent.click(picker());
  return names;
};
const order = () => within(screen.getByRole('list', { name: 'Boards' })).getAllByRole('listitem');

it('reorders the boards with buttons, and stays on the one that is open', async () => {
  const { saved, storage } = await start([task('One')], [...TWO, { ...WORK, id: 'c', name: 'School', position: 6 }]);
  pick('Reorder boards', 'menuitem');
  expect(screen.getByRole('button', { name: 'Move My board up' }).getAttribute('aria-disabled')).toBe('true');
  const up = screen.getByRole('button', { name: 'Move School up' });
  up.focus();
  fireEvent.click(up);
  fireEvent.click(up);
  expect(order().map((li) => li.textContent)).toEqual(['School', 'My board', 'Work']);
  expect(document.activeElement).toBe(up);
  expect(screen.getByRole('log').textContent).toBe('School moved to position 1 of 3');
  fireEvent.click(up);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(inMenu()).toEqual(['School', 'My board', 'Work']);
  expect(picker().textContent).toBe('My board');
  expect(shown()).toEqual(['One']);
  await saved();
  cleanup();
  await start([], null, storage);
  expect(inMenu()).toEqual(['School', 'My board', 'Work']);
});

it('reorders the boards by dragging', async () => {
  await start([task('One')], TWO);
  pick('Reorder boards', 'menuitem');
  const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
  const [first, second] = order();
  fireEvent.dragStart(first, { dataTransfer });
  // In its lower half: nothing has a size here.
  fireEvent.dragOver(second, { dataTransfer, clientY: 5 });
  fireEvent.drop(second, { dataTransfer });
  expect(order().map((li) => li.textContent)).toEqual(['Work', 'My board']);
});

it('has nothing to reorder with one board', async () => {
  await start([task('One')]);
  fireEvent.click(picker());
  expect(screen.queryByRole('menuitem', { name: 'Reorder boards' })).toBeNull();
});
