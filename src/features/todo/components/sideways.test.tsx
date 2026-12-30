import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function start(todos: Partial<Todo>[]) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos.map((t, i) => ({ ...createTodo({ x: 0, y: 10 }, []), position: i, ...t })));
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: 'board', save: vi.fn() }} />;
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!;
  };
}
const note = (title: string) => screen.getByRole('checkbox', { name: title }).closest('li')!;
const board = () => screen.getByRole('list', { name: 'Board' });
const pointer = (el: Element, type: string, x: number, y: number, buttons = 1) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }));
const wide = () => 'wide' in board().dataset;
// Without a layout, the board counts as 1000 pixels wide.
const REACH = 1000 - 190;

it('is as wide as the window until a note is further to the right', async () => {
  await start([{ id: 'a', title: 'One', x: 1 }]);
  expect(board().style.width).toBe('1000px');
  expect(wide()).toBe(false);
});

it('gets wider when you drag a note past its right edge, with room for the next one', async () => {
  const saved = await start([{ id: 'a', title: 'One' }]);
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 1250, 50);
  expect(note('One').style.left).toBe('1200px');
  expect(parseFloat(board().style.width)).toBeGreaterThan(1390);
  expect(wide()).toBe(true);
  pointer(note('One'), 'pointerup', 1250, 50, 0);
  expect(note('One').style.left).toBe('1200px');
  expect(board().style.width).toBe('1510px');
  expect((await saved())[0].x).toBeCloseTo(1200 / REACH);
  fireEvent.click(screen.getByRole('button', { name: 'Tidy up' }));
  expect(note('One').style.left).toBe('24px');
  expect(wide()).toBe(false);
});

it('scrolls sideways when you drag to the edge of the window', async () => {
  await start([{ id: 'a', title: 'One' }]);
  const scrollBy = vi.fn();
  vi.stubGlobal('scrollBy', scrollBy);
  const wait = () => act(() => new Promise((r) => setTimeout(r, 60)));
  pointer(note('One'), 'pointerdown', 50, 150);
  pointer(note('One'), 'pointermove', 90, 150);
  await wait();
  expect(scrollBy).not.toHaveBeenCalled();
  pointer(note('One'), 'pointermove', window.innerWidth - 5, 150);
  await wait();
  expect(scrollBy.mock.lastCall![0].left).toBeGreaterThan(0);
  expect(scrollBy.mock.lastCall![0].top).toBe(0);
  pointer(note('One'), 'pointermove', 5, 150);
  await wait();
  expect(scrollBy.mock.lastCall![0].left).toBeLessThan(0);
  pointer(note('One'), 'pointerup', 5, 150, 0);
});

it('shows more of the board to the right when it is zoomed out', async () => {
  await start([{ id: 'a', title: 'One', x: 1300 / REACH }]);
  expect(wide()).toBe(true);
  for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
  expect(board().style.width).toBe('2000px');
  expect(wide()).toBe(false);
  expect(note('One').style.left).toBe('1300px');
});

it('puts a new note where you are looking', async () => {
  const saved = await start([{ id: 'a', title: 'One', x: 1500 / REACH }]);
  vi.stubGlobal('scrollX', 700);
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  const added = (await saved()).find((t) => t.id !== 'a')!;
  expect(added.x! * REACH).toBeCloseTo(724);
});

it('keeps a wide note at the right edge in view in another window, but not one that you put past it', async () => {
  await start([
    { id: 'a', title: 'Fits', x: 600 / REACH, width: 400, height: 200 },
    { id: 'b', title: 'Past', x: 1, y: 400, width: 400, height: 200 },
  ]);
  expect(note('Fits').style.left).toBe('600px');
  expect(note('Past').style.left).toBe('810px');
  expect(wide()).toBe(true);
});

it('starts slowly when what you drag was picked up near the edge', async () => {
  await start([{ id: 'a', title: 'One' }]);
  let sum = 0;
  vi.stubGlobal('scrollBy', ({ left }: { left: number }) => (sum += left));
  const wait = () => act(() => new Promise((r) => setTimeout(r, 200)));
  const edge = window.innerWidth;
  pointer(note('One'), 'pointerdown', edge - 20, 150);
  pointer(note('One'), 'pointermove', edge - 26, 150);
  pointer(note('One'), 'pointermove', edge - 8, 150);
  await wait();
  const slow = sum;
  expect(slow).toBeLessThan(50);
  pointer(note('One'), 'pointerup', edge - 8, 150, 0);
  sum = 0;
  pointer(note('One'), 'pointerdown', 400, 150);
  pointer(note('One'), 'pointermove', 420, 150);
  pointer(note('One'), 'pointermove', edge - 2, 150);
  await wait();
  expect(sum).toBeGreaterThan(2 * slow);
  pointer(note('One'), 'pointerup', edge - 2, 150, 0);
});

describe('where you are on a wide board', () => {
  /** A page that scrolls as far as it is wide. */
  function page() {
    const inner = window.innerWidth;
    const max = () => Math.max(0, parseFloat(board()?.style.width) * Number(board()?.style.scale || 1) - 1000);
    const to = (left: number) => {
      vi.stubGlobal('scrollX', Math.min(max(), Math.max(0, left)));
      fireEvent.scroll(window);
    };
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(-window.scrollX, 0, 1000, 480));
    vi.stubGlobal('scrollX', 0);
    vi.stubGlobal('scrollTo', ({ left }: { left?: number }) => left !== undefined && to(left));
    return { to, inner };
  }
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.restoreAllMocks());
  const FAR = [{ id: 'a', title: 'One' }, { id: 'b', title: 'Far', x: 2400 / REACH }];
  const zoom = (name: string, times: number) => {
    for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole('button', { name }));
  };

  it('stays the same when you zoom out and in again', async () => {
    const { to } = page();
    await start(FAR);
    to(1500);
    expect(window.scrollX).toBe(1500);
    zoom('Zoom out', 4);
    expect(window.scrollX).toBeLessThan(500);
    zoom('Zoom in', 4);
    expect(window.scrollX).toBeCloseTo(1500);
  });

  it('is remembered while you look at the list', async () => {
    const { to } = page();
    await start(FAR);
    to(1500);
    fireEvent.click(screen.getByRole('radio', { name: 'List' }));
    vi.stubGlobal('scrollX', 0);
    fireEvent.click(screen.getByRole('radio', { name: 'Board' }));
    expect(window.scrollX).toBeCloseTo(1500);
  });

  it('is where a note is that comes back', async () => {
    page();
    await start(FAR);
    const shown = vi.fn();
    Element.prototype.scrollIntoView = function () {
      shown((this as HTMLElement).dataset.id);
    };
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Far options' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      shown.mockClear();
      fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
      await act(() => new Promise((r) => setTimeout(r, 40)));
      expect(shown).toHaveBeenCalledWith('b');
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });
});
