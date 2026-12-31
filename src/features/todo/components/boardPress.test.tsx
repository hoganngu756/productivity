import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

const scrollBy = vi.fn();
beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  scrollBy.mockClear();
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('scrollBy', scrollBy);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function start(todos: Partial<Todo>[] = [{ id: 'a', title: 'One' }]) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos.map((t, i) => ({ ...createTodo({ x: 0, y: 10 }, []), position: i, ...t })));
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  const Page = () => <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: 'board', save: vi.fn() }} />;
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!;
  };
}
const board = () => screen.getByRole('list', { name: 'Board' });
const menu = () => screen.queryByRole('menu', { name: 'Add here' });
const item = (name: string) => screen.getByRole('menuitem', { name });
const pointer = (el: Element, type: string, x: number, y: number, buttons = 1, more: object = {}) =>
  fireEvent(el, Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }), more));
/** As the browser does it, in order. */
const press = (el: Element, x: number, y: number, more?: object) => {
  pointer(el, 'pointerdown', x, y, 1, more);
  // Pressing something without focus of its own.
  act(() => (document.activeElement as HTMLElement).blur());
  pointer(el, 'pointerup', x, y, 0, more);
  fireEvent.click(el, { clientX: x, clientY: y, detail: 1 });
};
const scrollable = () => {
  vi.spyOn(document.documentElement, 'scrollWidth', 'get').mockReturnValue(3000);
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
};

it('offers what to add when you click an empty spot, and adds a note there', async () => {
  const saved = await start();
  press(board(), 400, 300);
  expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Note', 'Picture or file', 'Event']);
  fireEvent.click(item('Note'));
  expect(menu()).toBeNull();
  expect(document.activeElement!.tagName).toBe('TEXTAREA');
  const added = (await saved())[1]!;
  expect(added.y).toBe(276);
  expect(added.x).toBeCloseTo(376 / (1000 - 190));
});

it('adds an event', async () => {
  await start();
  press(board(), 400, 300);
  fireEvent.click(item('Event'));
  expect(screen.getByRole('dialog', { name: /event/i })).toBeTruthy();
});

it('pins a file where you clicked', async () => {
  const saved = await start([]);
  press(board(), 400, 300);
  const picker = screen.getByLabelText<HTMLInputElement>('Files to attach');
  const opened = vi.spyOn(picker, 'click');
  fireEvent.click(item('Picture or file'));
  expect(opened).toHaveBeenCalled();
  expect(await saved()).toEqual([]);
  fireEvent.change(picker, { target: { files: [new File(['x'], 'plan.txt', { type: 'text/plain' })] } });
  await act(() => new Promise((r) => setTimeout(r, 30)));
  const [added] = await saved();
  expect(added).toMatchObject({ title: 'plan', y: 300 - 85 });
  expect(added!.files).toHaveLength(1);
});

it('doesn’t open for a click that ends something else', async () => {
  await start();
  press(board(), 400, 300);
  press(board(), 600, 300);
  expect(menu()).toBeNull();
  act(() => screen.getAllByRole('textbox')[0]!.focus());
  press(board(), 400, 300);
  expect(menu()).toBeNull();
  // On a tablet, a tap beside a note takes its corner away.
  act(() => screen.getByRole('checkbox', { name: 'One' }).focus());
  press(board(), 400, 300, { pointerType: 'touch' });
  expect(menu()).toBeNull();
  press(board(), 400, 300, { pointerType: 'mouse' });
  expect(menu()).toBeTruthy();
});

it('doesn’t open on a note, or for the second click of two', async () => {
  await start();
  press(screen.getByRole('checkbox', { name: 'One' }).closest('li')!, 50, 50);
  expect(menu()).toBeNull();
  fireEvent.click(board(), { clientX: 400, clientY: 300, detail: 2 });
  expect(menu()).toBeNull();
});

it('moves the page with the board when you drag it, and doesn’t count that as a click', async () => {
  scrollable();
  await start();
  pointer(board(), 'pointermove', 600, 300, 0);
  expect('movable' in board().dataset).toBe(true);
  pointer(board(), 'pointerdown', 600, 300);
  pointer(board(), 'pointermove', 602, 301);
  expect(scrollBy).not.toHaveBeenCalled();
  pointer(board(), 'pointermove', 450, 330);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: 150, top: -30, behavior: 'instant' });
  // Only by as much as it moved since, as the wheel may have scrolled too.
  pointer(board(), 'pointermove', 440, 330);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: 10, top: -0, behavior: 'instant' });
  pointer(board(), 'pointermove', 450, 330);
  expect('moving' in board().dataset).toBe(true);
  pointer(board(), 'pointerup', 450, 330, 0);
  fireEvent.click(board(), { clientX: 450, clientY: 330, detail: 1 });
  expect(menu()).toBeNull();
  expect('moving' in board().dataset).toBe(false);
});

it('stops when the button was let go elsewhere, and leaves fingers and notes alone', async () => {
  scrollable();
  await start();
  pointer(board(), 'pointerdown', 600, 300);
  pointer(board(), 'pointermove', 500, 300);
  scrollBy.mockClear();
  pointer(board(), 'pointermove', 400, 300, 0);
  pointer(board(), 'pointerdown', 600, 300, 1, { pointerType: 'touch' });
  pointer(board(), 'pointermove', 500, 300, 1, { pointerType: 'touch' });
  const note = screen.getByRole('checkbox', { name: 'One' }).closest('li')!;
  pointer(note, 'pointerdown', 50, 50);
  pointer(note, 'pointermove', 150, 90);
  pointer(note, 'pointerup', 150, 90, 0);
  expect(scrollBy).not.toHaveBeenCalled();
});

it('has no hand when all of it is in the window, or all but a few pixels', async () => {
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(8);
  await start();
  pointer(board(), 'pointermove', 600, 300, 0);
  expect('movable' in board().dataset).toBe(false);
});

it('keeps your own layout when notes are in rows and you pick no file', async () => {
  let width = 1200;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  let resized = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(call: () => void) {
        resized = call;
      }
      observe() {}
      disconnect() {}
    },
  );
  const saved = await start([
    { id: 'a', title: 'One', x: 0.3 },
    { id: 'b', title: 'Two', x: 0.5 },
    { id: 'c', title: 'Three', x: 0.7 },
  ]);
  width = 700;
  act(() => resized());
  const left = (await saved()).map((t) => t.x);
  press(board(), 400, 400);
  fireEvent.click(item('Picture or file'));
  expect((await saved()).map((t) => t.x)).toEqual(left);
  fireEvent.change(screen.getByLabelText('Files to attach'), { target: { files: [new File(['x'], 'plan.txt', { type: 'text/plain' })] } });
  await act(() => new Promise((r) => setTimeout(r, 30)));
  const now = await saved();
  expect(now).toHaveLength(4);
  expect(now.slice(0, 3).map((t) => t.x)).not.toEqual(left);
});
