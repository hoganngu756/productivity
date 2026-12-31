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
const inMenu = () => {
  fireEvent.click(picker());
  const names = screen.getAllByRole('menuitemradio').map((el) => el.textContent);
  fireEvent.click(picker());
  return names;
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
  pick('My board');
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
});

it('shows one board or all of them, in the list as on the calendar', async () => {
  const due = dayStamp();
  const { saved, storage } = await start([task('One', undefined, { due }), task('Two', 'work', { due, position: 1 })], TWO);
  choose('Calendar');
  pick('Work');
  expect(screen.getByRole('radio', { name: 'Calendar' }).getAttribute('aria-checked')).toBe('true');
  expect(shown()).toEqual(['Two']);
  expect(screen.getByRole('checkbox', { name: 'Two' }).closest('li')!.textContent).not.toContain('Work');
  choose('List');
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual(['Two']);
  pick('All boards');
  expect(shown()).toEqual(['One', 'Two']);
  expect(screen.getByRole('checkbox', { name: 'Two' }).closest('li')!.textContent).toContain('Work');
  // The board shows the one you had open last.
  choose('Board');
  expect(picker().textContent).toBe('Work');
  expect(shown()).toEqual(['Two']);
  expect(inMenu()).toEqual(['My board', 'Work']);
  choose('List');
  expect(picker().textContent).toBe('All boards');
  await saved();
  cleanup();
  await start([], null, storage);
  expect(picker().textContent).toBe('All boards');
  pick('Work');
  await saved();
  cleanup();
  await start([], null, storage);
  expect(picker().textContent).toBe('Work');
});

it('adds to the list of all boards, and puts it in order, across them', async () => {
  const { saved } = await start([task('One', 'work'), task('Two', undefined, { position: 1 }), task('Three', 'work', { position: 2 })], TWO);
  pick('Work');
  choose('List');
  pick('All boards');
  const field = screen.getByRole('textbox', { name: 'Add a task to Work' });
  fireEvent.change(field, { target: { value: 'New' } });
  fireEvent.submit(field.closest('form')!);
  expect((await saved()).todos.find((t) => t.title === 'New')!.boardId).toBe('work');
  fireEvent.click(screen.getByRole('button', { name: 'Two options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Move up' }));
  expect(shown()).toEqual(['Two', 'One', 'Three', 'New']);
  // Under the one you're writing, on its board.
  fireEvent.keyDown(screen.getByDisplayValue('Two'), { key: 'Enter' });
  fireEvent.change(document.activeElement!, { target: { value: 'After two' } });
  expect(shown()).toEqual(['Two', 'After two', 'One', 'Three', 'New']);
  expect((await saved()).todos.find((t) => t.title === 'After two')!.boardId).toBe(FIRST_BOARD.id);
});

it('says which other boards have something overdue', async () => {
  const late = { due: '2020-01-01' };
  await start([task('One', undefined, late), task('Two', 'work', late), task('Three', 'work', late), task('Done', 'work', { ...late, doneAt: 5 })], TWO);
  expect(picker().getAttribute('aria-label')).toBe('Boards, on My board. Overdue on Work');
  expect(inMenu()).toEqual(['My board1 overdue', 'Work2 overdue']);
  fireEvent.click(picker());
  fireEvent.click(screen.getByRole('menuitemradio', { name: /^Work/ }));
  expect(picker().getAttribute('aria-label')).toBe('Boards, on Work. Overdue on My board');
  choose('List');
  pick('All boards');
  expect(picker().getAttribute('aria-label')).toBe('Boards, showing all');
});

it('calls the only board by its name everywhere', async () => {
  await start([task('One')]);
  choose('Calendar');
  expect(picker().textContent).toBe('My board');
  expect(inMenu()).toEqual(['My board']);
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

it('leaves room for the name of the board on a phone: the second button is in the menu', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  await start([task('One')], TWO);
  const inOptions = (label: string) => {
    expect(screen.queryByRole('button', { name: label })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'To-do options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: label }));
  };
  expect(screen.getByRole('button', { name: 'New note' })).toBeTruthy();
  inOptions('New event');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  choose('Calendar');
  expect(screen.getByRole('button', { name: 'New event' })).toBeTruthy();
  inOptions('New task');
  expect(document.activeElement?.tagName).toBe('TEXTAREA');
  vi.unstubAllGlobals();
});

it('lets you choose the board of a task you add on the calendar', async () => {
  const { saved } = await start([task('One', undefined, { due: dayStamp() })], TWO);
  choose('Calendar');
  const boardOf = async (title: string) => (await saved()).todos.find((t) => t.title === title)!.boardId;
  const write = (value: string) => fireEvent.change(document.activeElement!, { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'New task' }));
  const menu = () => screen.queryByRole('button', { name: /^Board of the new task, / });
  expect(menu()!.textContent).toBe('My board');
  act(() => menu()!.focus());
  fireEvent.click(menu()!);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Work' }));
  // It is still there, and you go on writing.
  expect(menu()!.textContent).toBe('Work');
  expect(document.activeElement?.tagName).toBe('TEXTAREA');
  write('Two');
  expect(await boardOf('Two')).toBe('work');
  // The next one starts on the same board. The one before only says where it is.
  fireEvent.click(screen.getByRole('button', { name: 'New task' }));
  write('Three');
  expect(screen.getAllByRole('button', { name: /^Board of the new task, / })).toHaveLength(1);
  expect(await boardOf('Three')).toBe('work');
  act(() => (document.activeElement as HTMLElement).blur());
  expect(menu()).toBeNull();
  // The board you had open stays the one that opens.
  choose('Board');
  expect(picker().textContent).toBe('My board');
});

it('has no board to choose for a new task when the calendar shows one', async () => {
  await start([task('One')], TWO);
  pick('Work');
  choose('Calendar');
  fireEvent.click(screen.getByRole('button', { name: 'New task' }));
  expect(document.activeElement?.tagName).toBe('TEXTAREA');
  expect(screen.queryByRole('button', { name: /^Board of the new task/ })).toBeNull();
});

const zoom = (way: 'in' | 'out') => fireEvent.click(screen.getByRole('button', { name: `Zoom ${way}` }));
const scale = () => screen.getByRole('list', { name: 'Board' }).style.scale;

it('zooms out of a board, which each board remembers', async () => {
  const { saved, storage } = await start([task('One'), task('Two', 'work')], TWO);
  expect(scale()).toBe('');
  expect(screen.getByRole('button', { name: 'Zoom in' }).getAttribute('aria-disabled')).toBe('true');
  zoom('in');
  expect(scale()).toBe('');
  zoom('out');
  expect(scale()).toBe('0.9');
  zoom('out');
  expect(screen.getByRole('button', { name: 'Zoom is 75%. Back to 100%' }).textContent).toBe('75%');
  pick('Work');
  expect(scale()).toBe('');
  await saved();
  cleanup();
  await start([], null, storage);
  pick('My board');
  expect(scale()).toBe('0.75');
  zoom('out');
  zoom('out');
  zoom('out');
  expect(scale()).toBe('0.5');
  expect(screen.getByRole('button', { name: 'Zoom out' }).getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: /^Zoom is 50%/ }));
  expect(scale()).toBe('');
  choose('List');
  expect(screen.queryByRole('button', { name: 'Zoom out' })).toBeNull();
});

it('keeps notes under the mouse while zoomed out', async () => {
  const { saved } = await start([task('One')]);
  zoom('out');
  zoom('out');
  zoom('out');
  zoom('out');
  const note = screen.getByRole('checkbox', { name: 'One' }).closest('li')!;
  const at = (type: string, x: number, y: number, buttons = 1) =>
    fireEvent(note, new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }));
  at('pointerdown', 100, 50);
  at('pointermove', 150, 80);
  at('pointerup', 150, 80, 0);
  // Twice as far on the board as on the screen. It is 1000 wide here, and a note 190.
  const { x, y } = (await saved()).todos[0];
  expect([Math.round(x! * 810), y]).toEqual([262, 70]);
  fireEvent.doubleClick(screen.getByRole('list', { name: 'Board' }), { clientX: 212, clientY: 112 });
  const added = (await saved()).todos[1];
  expect([Math.round(added.x! * 810), added.y]).toEqual([400, 200]);
});

it('ignores a zoom that makes no sense', async () => {
  const storage = createMemoryAdapter();
  await storage.set('todo.boardZoom', { board: 0, work: 'big', c: 0.75, d: 7 });
  expect((await loadTodoView(storage)).zooms).toEqual({ c: 0.75 });
});

it('shows a note at its full size while you write on it, zoomed out', async () => {
  await start([task('One'), task('Two')]);
  const card = (name: string) => screen.getByRole('checkbox', { name }).closest('li')!;
  const write = (name: string) => act(() => card(name).querySelector('textarea')!.focus());
  write('One');
  expect(card('One').dataset.writing).toBeUndefined();
  zoom('out');
  write('Two');
  expect([card('One').dataset.writing, card('Two').dataset.writing]).toEqual([undefined, 'true']);
  // Pressing it to drag it doesn't end that, or it would shrink away from the mouse.
  expect(fireEvent.mouseDown(card('Two'))).toBe(false);
  expect(fireEvent.mouseDown(card('Two').querySelector('textarea')!)).toBe(true);
  expect(fireEvent.mouseDown(card('One'))).toBe(true);
  // Also while you use its buttons after that, but not for those alone.
  act(() => screen.getByRole('button', { name: 'Two options' }).focus());
  expect(card('Two').dataset.writing).toBe('true');
  act(() => screen.getByRole('checkbox', { name: 'One' }).focus());
  expect([card('One').dataset.writing, card('Two').dataset.writing]).toEqual([undefined, undefined]);
});

it('zooms from beside the other buttons, where it covers no notes', async () => {
  await start([task('One')]);
  expect(screen.getByRole('group', { name: 'Zoom' }).closest('header')).toBeTruthy();
});

it('says on the calendar which board a task is on when you point at it, to leave room for its name', async () => {
  await start([task('One', undefined, { due: dayStamp() }), task('Two', 'work')], TWO);
  choose('Calendar');
  const item = (title: string) => screen.getByRole('checkbox', { name: title }).closest('li')!;
  expect(item('One').querySelector('.cal-task__board')!.className).toContain('visually-hidden');
  expect(item('One').title).toBe('One (My board)');
  // Beside the month there is room.
  expect(item('Two').querySelector('.cal-task__board')!.className).not.toContain('visually-hidden');
});
