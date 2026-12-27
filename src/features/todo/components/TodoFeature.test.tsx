import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayStamp } from '../../../lib/backup';
import { createMemoryAdapter } from '../../../lib/storage';
import { createTodoStore, loadTodoView, type TodoView } from '..';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature, type TodoViewStore } from './TodoFeature';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TODAY = dayStamp();
const task = (id: string, title: string, position: number, more: Partial<Todo> = {}): Todo => ({
  ...createTodo({ title, x: 0.1 * position, y: 10 }, []), id, position, updatedAt: 1, ...more,
});

async function start(todos: Todo[] = [], view: TodoView = 'board', more: Partial<TodoViewStore> = {}) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const saveView = vi.fn();
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} view={{ initial: view, save: saveView, ...more }} />;
  }
  render(<Page />);
  const saved = async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((t) => t.deletedAt === null);
  };
  return { saved, saveView };
}
const titles = (name = 'Board') => {
  const list = screen.queryByRole('list', { name });
  return list ? within(list).getAllByRole('textbox').map((el) => (el as HTMLTextAreaElement).value) : [];
};
const note = (title: string) => screen.getByRole('checkbox', { name: title }).closest('li')!;
const text = (title: string) => within(note(title)).getByRole('textbox');
const write = (el: Element, value: string) => fireEvent.change(el, { target: { value } });
const menu = (title: string, item: string, role = 'menuitem') => {
  fireEvent.click(screen.getByRole('button', { name: `${title} options` }));
  fireEvent.click(screen.getByRole(role, { name: item }));
};
const choose = (view: string) => fireEvent.click(screen.getByRole('radio', { name: view }));
/** jsdom has no pointer events with a place. */
const pointer = (el: Element, type: string, x: number, y: number) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  fireEvent(el, event);
};

it('adds a note to write on', async () => {
  const { saved } = await start();
  expect(screen.getByText(/Double-click/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  const field = document.activeElement!;
  expect(field.tagName).toBe('TEXTAREA');
  write(field, 'Buy milk\nand eggs');
  fireEvent.blur(field);
  const [todo] = await saved();
  expect(todo.title).toBe('Buy milk\nand eggs');
  expect(todo.x).not.toBeNull();
});

it('adds a note where you double-click, and drops it when nothing is written', async () => {
  const { saved } = await start([task('a', 'One', 0)]);
  const board = screen.getByRole('list', { name: 'Board' });
  fireEvent.doubleClick(board, { clientX: 400, clientY: 300 });
  expect(titles()).toEqual(['One', '']);
  expect((await saved())[1].y).toBeGreaterThan(200);
  fireEvent.blur(document.activeElement!);
  expect(titles()).toEqual(['One']);
  fireEvent.doubleClick(note('One'));
  expect(titles()).toEqual(['One']);
});

it('moves a note by dragging, on top of the others', async () => {
  const { saved } = await start([task('a', 'One', 0), task('b', 'Two', 1, { z: 4 })]);
  const el = note('One');
  pointer(el, 'pointerdown', 50, 50);
  pointer(el, 'pointermove', 150, 130);
  pointer(el, 'pointerup', 150, 130);
  const moved = (await saved()).find((t) => t.id === 'a')!;
  expect(moved.y).toBe(90);
  expect(moved.x).toBeGreaterThan(0);
  expect(moved.z).toBeGreaterThan(4);
  expect(document.activeElement).not.toBe(text('One'));
});

it('writes on a note after a click, and moves it with the keyboard', async () => {
  const { saved } = await start([task('a', 'One', 0)]);
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointerup', 51, 50);
  expect(document.activeElement).toBe(text('One'));
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'One' }), { key: 'ArrowDown' });
  expect((await saved())[0].y).toBe(34);
});

it('gives tasks from before the board, and from the list, a place of their own', async () => {
  const { saved } = await start([task('a', 'One', 0, { x: null, y: null }), task('b', 'Two', 1, { x: null, y: null })]);
  const [a, b] = await saved();
  expect(a.x).not.toBeNull();
  expect([a.x, a.y]).not.toEqual([b.x, b.y]);
});

it('changes the color, which the next note then has too', async () => {
  const { saved } = await start([task('a', 'One', 0)]);
  menu('One', 'Pink', 'menuitemradio');
  expect((await saved())[0].color).toBe('pink');
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  expect((await saved())[1].color).toBe('pink');
});

it('plans a note and takes its date away', async () => {
  const { saved } = await start([task('a', 'One', 0)]);
  menu('One', 'Today');
  expect((await saved())[0].due).toBe(TODAY);
  menu('One', 'Remove date');
  expect((await saved())[0].due).toBeNull();
  // A year that is still being typed.
  write(screen.getByLabelText('Date for One'), '0002-12-26');
  expect((await saved())[0].due).toBeNull();
});

it('points out what is overdue, unless it is done', async () => {
  await start([task('a', 'Late', 0, { due: '2020-01-02' }), task('b', 'Now', 1, { due: TODAY }), task('c', 'Did it', 2, { due: '2020-01-02', doneAt: 5 })]);
  expect(note('Late').querySelector('[data-overdue]')!.textContent).toMatch(/^Overdue, /);
  expect(note('Now').querySelector('[data-overdue]')).toBeNull();
  const done = screen.getByRole('checkbox', { name: 'Did it', hidden: true }).closest('li')!;
  expect(done.textContent).not.toContain('Overdue');
});

it('leaves a finished note in place for a moment, then moves it to Done, and back', async () => {
  const { saved } = await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  expect(titles()).toEqual(['One', 'Two']);
  await waitFor(() => expect(titles()).toEqual(['Two']), { timeout: 2500 });
  expect((await saved()).find((t) => t.id === 'a')!.doneAt).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('checkbox', { name: 'One', hidden: true }));
  expect(titles()).toEqual(['One', 'Two']);
});

it('tidies up and can undo it', async () => {
  const { saved } = await start([task('a', 'One', 0, { x: 0.5, y: 333 }), task('b', 'Two', 1, { x: 0.52, y: 340 })]);
  fireEvent.click(screen.getByRole('button', { name: 'Tidy up' }));
  expect((await saved()).map((t) => t.y)).toEqual([24, 24]);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await saved()).map((t) => t.y)).toEqual([333, 340]);
});

it('forgets about tidying up once the board is gone, but not about deleting', async () => {
  await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  fireEvent.click(screen.getByRole('button', { name: 'Tidy up' }));
  choose('List');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  menu('One', 'Delete');
  choose('Board');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(titles()).toEqual(['One', 'Two']);
});

it('deletes a note and can undo it', async () => {
  await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  menu('One', 'Delete');
  expect(titles()).toEqual(['Two']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(titles()).toEqual(['One', 'Two']);
});

it('restores what was deleted before the last thing', async () => {
  const { saved } = await start([task('a', 'One', 0, { y: 77 }), task('b', 'Two', 1, { doneAt: 5 }), task('c', '', 2, { deletedAt: Date.now() })]);
  menu('One', 'Delete');
  fireEvent.click(screen.getByRole('button', { name: 'Clear all', hidden: true }));
  menu('To-do', 'Recently deleted');
  await screen.findByRole('heading', { name: 'Recently deleted' });
  // The empty one was never anything.
  expect(screen.getAllByRole('button', { name: /^Restore/ })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Restore One' }));
  expect(screen.getByRole('status').textContent).toContain('Restored “One”.');
  expect((await saved()).map((t) => [t.title, t.y])).toEqual([['One', 77]]);
  fireEvent.click(screen.getByRole('link', { name: 'To-do' }));
  await waitFor(() => expect(titles()).toEqual(['One']));
});

it('leaves recently deleted with Back, also when the app was opened without an address', async () => {
  history.replaceState(null, '', location.pathname);
  await start([task('a', 'One', 0)]);
  menu('To-do', 'Recently deleted');
  await screen.findByRole('heading', { name: 'Nothing deleted' });
  history.back();
  await waitFor(() => expect(titles()).toEqual(['One']));
});

it('shows the text of a deleted task once', async () => {
  history.replaceState(null, '', '#/todo/deleted');
  await start([task('a', 'Groceries\neggs', 0, { deletedAt: Date.now() })]);
  expect(screen.getAllByText(/eggs/)).toHaveLength(1);
});

it('erases what was deleted for good', async () => {
  history.replaceState(null, '', '#/todo/deleted');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await start([task('a', 'One', 0, { deletedAt: Date.now() }), task('b', 'Two', 1)]);
  fireEvent.click(screen.getByRole('button', { name: 'Delete all for good' }));
  expect(screen.getByRole('heading', { name: 'Nothing deleted' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'To-do' }));
  await waitFor(() => expect(titles()).toEqual(['Two']));
});

it('switches to a list of the same tasks and remembers it', async () => {
  const { saveView } = await start([task('b', 'Two', 1), task('a', 'One', 0)]);
  choose('List');
  expect(titles('Tasks')).toEqual(['One', 'Two']);
  expect(screen.queryByRole('list', { name: 'Board' })).toBeNull();
  expect(saveView).toHaveBeenCalledWith('list');
  write(text('One'), 'One more');
  choose('Board');
  expect(titles()).toContain('One more');
});

it('writes the list like a bulleted text', async () => {
  await start([task('a', 'One', 0), task('b', 'Two', 1)], 'list');
  fireEvent.keyDown(text('One'), { key: 'Enter' });
  expect(titles('Tasks')).toEqual(['One', '', 'Two']);
  expect(document.activeElement).toBe(screen.getAllByRole('textbox')[1]);
  write(document.activeElement!, 'Between');
  expect(titles('Tasks')).toEqual(['One', 'Between', 'Two']);
  write(document.activeElement!, '');
  fireEvent.keyDown(document.activeElement!, { key: 'Backspace' });
  expect(titles('Tasks')).toEqual(['One', 'Two']);
  expect(document.activeElement).toBe(text('One'));
  const add = screen.getByRole('textbox', { name: 'Add a task' });
  write(add, 'Three');
  fireEvent.submit(add.closest('form')!);
  expect(titles('Tasks')).toEqual(['One', 'Two', 'Three']);
  menu('Three', 'Move up');
  expect(titles('Tasks')).toEqual(['One', 'Three', 'Two']);
});

it('shows the task that a search opened, also a finished one', async () => {
  history.replaceState(null, '', '#/todo/a');
  await start([task('a', 'One', 0, { doneAt: 5 }), task('b', 'Two', 1)]);
  expect(note('One').className).toContain('found-block');
  expect(note('One').closest('details')!.open).toBe(true);
  fireEvent.pointerDown(document.body);
  expect(note('One').className).not.toContain('found-block');
});

describe('in a window that got narrower', () => {
  const left = (title: string) => parseFloat(note(title).style.left);
  const setUp = async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
    const saveWidth = vi.fn();
    const todos = [task('a', 'One', 0, { x: 0, y: 40 }), task('b', 'Two', 1, { x: 0.3, y: 40 })];
    return { ...(await start(todos, 'board', { width: 1000, saveWidth })), saveWidth };
  };
  const drag = (title: string) => {
    pointer(note(title), 'pointerdown', 50, 50);
    pointer(note(title), 'pointermove', 50, 150);
    pointer(note(title), 'pointerup', 50, 150);
  };

  it('spreads out notes that would cover each other, and keeps your layout', async () => {
    const { saved, saveWidth } = await setUp();
    expect(left('Two') - left('One')).toBeGreaterThan(190);
    expect((await saved()).map((t) => t.x)).toEqual([0, 0.3]);
    fireEvent.click(screen.getByRole('button', { name: 'New note' }));
    expect((await saved()).slice(0, 2).map((t) => t.x)).toEqual([0, 0.3]);
    expect(saveWidth).not.toHaveBeenCalled();
  });

  it('makes what you see the layout once you move a note, which can be undone', async () => {
    const { saved, saveWidth } = await setUp();
    const two = left('Two');
    drag('One');
    expect(left('Two')).toBeCloseTo(two);
    expect((await saved())[1].x).toBeCloseTo(two / 310);
    expect((await saved())[0].y).toBe(124);
    expect(saveWidth).toHaveBeenLastCalledWith(500);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect((await saved()).map((t) => [t.x, t.y])).toEqual([[0, 40], [0.3, 40]]);
    expect(saveWidth).toHaveBeenLastCalledWith(1000);
  });
});

it('says that a task is finished, and can undo it', async () => {
  const { saved } = await start([task('a', 'One', 0), task('b', 'Two', 1)]);
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  expect(screen.getByRole('status').textContent).toBe('Finished “One”.');
  await waitFor(() => expect(titles()).toEqual(['Two']), { timeout: 2500 });
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(titles()).toEqual(['One', 'Two']);
  expect((await saved())[0].doneAt).toBeNull();
  // Unchecking it yourself leaves nothing to undo.
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('makes today stand out', async () => {
  await start([task('a', 'Now', 0, { due: TODAY }), task('b', 'Later', 1, { due: '2999-01-02' })]);
  expect(note('Now').querySelector('[data-today]')!.textContent).toBe('Today');
  expect(note('Later').querySelector('[data-today]')).toBeNull();
});

it('sorts the list by date and back, once a task has one', async () => {
  const saveSort = vi.fn();
  await start([task('a', 'Whenever', 0), task('b', 'Later', 1, { due: '2999-01-02' }), task('c', 'Now', 2)], 'list', { saveSort });
  const sort = (value: string) => fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value } });
  sort('date');
  expect(titles('Tasks')).toEqual(['Later', 'Whenever', 'Now']);
  expect(saveSort).toHaveBeenCalledWith('date');
  menu('Now', 'Today');
  expect(titles('Tasks')).toEqual(['Now', 'Later', 'Whenever']);
  // The dates decide the order now.
  expect(document.querySelector('.task-line__handle')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Now options' }));
  expect(screen.queryByRole('menuitem', { name: 'Move up' })).toBeNull();
  sort('mine');
  expect(titles('Tasks')).toEqual(['Whenever', 'Later', 'Now']);
  cleanup();
  await start([task('a', 'One', 0)], 'list');
  expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull();
});

it('opens the calendar from a date', async () => {
  const showPicker = vi.fn();
  Object.defineProperty(HTMLInputElement.prototype, 'showPicker', { value: showPicker, configurable: true });
  await start([task('a', 'One', 0, { due: TODAY }), task('b', 'Did it', 1, { due: TODAY, doneAt: 5 })]);
  fireEvent.click(screen.getByRole('button', { name: 'Today, change date of One' }));
  expect(showPicker.mock.contexts).toEqual([screen.getByLabelText('Date for One')]);
  // Nothing left to plan.
  expect(screen.queryByRole('button', { name: /change date of Did it/, hidden: true })).toBeNull();
  delete (HTMLInputElement.prototype as Partial<HTMLInputElement>).showPicker;
});

it('goes to the end of the list to add a task', async () => {
  await start([task('a', 'One', 0)], 'list');
  fireEvent.click(screen.getByRole('button', { name: 'New task' }));
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Add a task' }));
});

it('goes up and down the list with the arrow keys', async () => {
  await start([task('a', 'One', 0), task('b', 'Two\nlines', 1), task('c', 'Three', 2)], 'list');
  const at = () => {
    const el = document.activeElement as HTMLTextAreaElement;
    return [el.value, el.selectionStart];
  };
  const press = (key: string, more = {}) => fireEvent.keyDown(document.activeElement!, { key, ...more });
  const put = (title: string, caret: number) => {
    const el = text(title) as HTMLTextAreaElement;
    el.focus();
    el.setSelectionRange(caret, caret);
  };
  put('One', 2);
  press('ArrowDown', { shiftKey: true });
  expect(at()).toEqual(['One', 2]);
  press('ArrowDown');
  expect(at()).toEqual(['Two\nlines', 2]);
  // First to its own second line, which the browser does.
  expect(press('ArrowDown')).toBe(true);
  expect(at()[0]).toBe('Two\nlines');
  put('Two lines', 6);
  press('ArrowDown');
  expect(at()).toEqual(['Three', 2]);
  press('ArrowUp');
  expect(at()).toEqual(['Two\nlines', 6]);
  put('Three', 5);
  press('ArrowDown');
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Add a task' }));
  press('ArrowUp');
  expect(at()[0]).toBe('Three');
});

it('outlines a text in the list only when you tab to it', async () => {
  await start([task('a', 'One', 0)], 'list');
  act(() => text('One').focus());
  const ring = () => document.querySelector('[data-tabbed]');
  expect(ring()).toBeNull();
  fireEvent.keyUp(text('One'), { key: 'Tab' });
  expect(ring()).toBeTruthy();
  fireEvent.blur(text('One'));
  expect(ring()).toBeNull();
});

it('gives new notes the color picked last, not that of a note you moved', async () => {
  const saveColor = vi.fn();
  const { saved } = await start([task('a', 'One', 0, { color: 'blue', createdAt: 1 }), task('b', 'Two', 1, { color: 'green', createdAt: 2 })], 'board', { saveColor });
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'One' }), { key: 'ArrowDown' });
  const add = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'New note' }));
    write(document.activeElement!, 'New');
    return (await saved()).at(-1)!.color;
  };
  expect(await add()).toBe('green');
  menu('One', 'Pink', 'menuitemradio');
  expect(saveColor).toHaveBeenCalledWith('pink');
  menu('Two', 'Today');
  expect(await add()).toBe('pink');
});

it('has a color for the very first note', async () => {
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  expect(document.activeElement!.closest('li')!.dataset.color).toBe('yellow');
});

it('puts the cursor where you click on a note', async () => {
  await start([task('a', 'One two', 0)]);
  const el = text('One two') as HTMLTextAreaElement;
  Object.assign(document, { caretPositionFromPoint: () => ({ offsetNode: el, offset: 3 }) });
  pointer(note('One two'), 'pointerdown', 50, 50);
  pointer(note('One two'), 'pointerup', 50, 50);
  expect(document.activeElement).toBe(el);
  expect(el.selectionStart).toBe(3);
  delete (document as Partial<Document>).caretPositionFromPoint;
});

it('remembers how the board and the list were left', async () => {
  const storage = createMemoryAdapter();
  const first = await loadTodoView(storage);
  expect(first).toMatchObject({ initial: 'board', width: null, sort: 'mine' });
  first.save('list');
  first.saveWidth!(800);
  first.saveSort!('date');
  first.saveColor!('pink');
  expect(await loadTodoView(storage)).toMatchObject({ initial: 'list', width: 800, sort: 'date', color: 'pink' });
});
