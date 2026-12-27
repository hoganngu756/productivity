import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dayStamp } from '../../../lib/backup';
import { createMemoryAdapter } from '../../../lib/storage';
import { createTodoStore, type TodoView } from '..';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(cleanup);

const TODAY = dayStamp();
const task = (id: string, title: string, position: number, more: Partial<Todo> = {}): Todo => ({
  ...createTodo({ title, x: 0.1 * position, y: 10 }, []), id, position, updatedAt: 1, ...more,
});

async function start(todos: Todo[] = [], view: TodoView = 'board') {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const saveView = vi.fn();
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} view={{ initial: view, save: saveView }} />;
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
