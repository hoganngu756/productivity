import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ImagesContext, createImageStore, createMemoryRecords } from '../../../lib/images';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

let now = 0;
beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function start(todos: Partial<Todo>[]) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos.map((t, i) => ({ ...createTodo({ x: 0, y: 24 }, []), position: i, ...t })));
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  const Page = () => <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: 'board', save: vi.fn() }} />;
  render(<ImagesContext.Provider value={createImageStore(createMemoryRecords())}><Page /></ImagesContext.Provider>);
  const all = async () => {
    await act(() => new Promise((r) => setTimeout(r, 20)));
    return (await store.load())!.filter((t) => t.deletedAt === null);
  };
  return { all, one: async (id: string) => (await all()).find((t) => t.id === id)! };
}
const board = () => screen.getByRole('list', { name: 'Board' });
const check = (name: string) => screen.getByRole('checkbox', { name });
const note = (name: string) => check(name).closest('li')!;
const pointer = (el: Element, type: string, x: number, y: number, buttons = 1) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }));
const undo = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'z', ctrlKey: true });
/** The page is scrolled down, so that this much of the board is above the window. */
const scrolled = (by: number) =>
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, this.matches('.board') ? -by : 0, 0, 0);
  });

const FAR = [{ id: 'top', title: 'Top' }, { id: 'low', title: 'Low', y: 1100 }];

it('puts a new note in the part of the board that you see', async () => {
  const { all } = await start(FAR);
  scrolled(1000);
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  const added = (await all()).at(-1)!;
  expect(added.y).toBe(1024);
});

it('puts every file of a drop in the part of the board that you see', async () => {
  const { all } = await start(FAR);
  scrolled(1000);
  const files = ['a.doc', 'b.doc', 'c.doc'].map((name) => new File(['x'], name, { type: 'application/msword' }));
  const event = createEvent.drop(board(), { dataTransfer: { types: ['Files'], files, dropEffect: 'none' } });
  Object.defineProperties(event, { clientX: { value: 500 }, clientY: { value: 300 } });
  fireEvent(board(), event);
  await screen.findByRole('button', { name: 'Open c.doc' });
  const added = (await all()).slice(-3);
  expect(added).toHaveLength(3);
  for (const { y } of added) expect(y).toBeGreaterThanOrEqual(1000);
});

it('puts a note back when you press Escape while dragging it', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 250, 150);
  expect(note('One').style.top).toBe('124px');
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(note('One').style.top).toBe('24px');
  pointer(note('One'), 'pointermove', 260, 160);
  pointer(note('One'), 'pointerup', 260, 160, 0);
  expect(note('One').style.top).toBe('24px');
  expect((await one('a')).y).toBe(24);
});

it('keeps you writing when Escape ends a drag', async () => {
  await start([{ id: 'a', title: 'One' }]);
  const text = screen.getByRole('textbox', { name: 'Task' });
  act(() => text.focus());
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 250, 150);
  fireEvent.keyDown(text, { key: 'Escape' });
  expect(document.activeElement).toBe(text);
});

it('gives a note its size back when you press Escape while resizing it', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  const corner = screen.getByRole('slider', { name: 'Size of One' });
  pointer(corner, 'pointerdown', 190, 170);
  pointer(corner, 'pointermove', 290, 270);
  expect(note('One').style.width).toBe('290px');
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(note('One').style.width).toBe('190px');
  pointer(corner, 'pointerup', 290, 270, 0);
  expect((await one('a')).width).toBeNull();
});

it('undoes a row of arrow keys at once', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  act(() => check('One').focus());
  for (let i = 0; i < 5; i++) {
    now += 200;
    fireEvent.keyDown(check('One'), { key: i < 3 ? 'ArrowDown' : 'ArrowRight' });
  }
  expect((await one('a')).y).toBe(96);
  undo();
  expect(await one('a')).toMatchObject({ x: 0, y: 24 });
});

it('undoes arrow keys on their own after a pause, or on another note', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }, { id: 'b', title: 'Two', x: 0.5 }]);
  fireEvent.keyDown(check('One'), { key: 'ArrowDown' });
  now += 3000;
  fireEvent.keyDown(check('One'), { key: 'ArrowDown' });
  fireEvent.keyDown(check('Two'), { key: 'ArrowDown' });
  undo();
  expect((await one('b')).y).toBe(24);
  expect((await one('a')).y).toBe(72);
  undo();
  expect((await one('a')).y).toBe(48);
  // Right after an undo, the keys start anew.
  fireEvent.keyDown(check('One'), { key: 'ArrowDown' });
  undo();
  expect((await one('a')).y).toBe(48);
});

it('keeps a drag apart from the arrow keys before it', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  fireEvent.keyDown(check('One'), { key: 'ArrowDown' });
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 50, 150);
  pointer(note('One'), 'pointerup', 50, 150, 0);
  expect((await one('a')).y).toBe(148);
  undo();
  expect((await one('a')).y).toBe(48);
});

it('undoes a row of arrow keys on the corner at once, and says so', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  const corner = screen.getByRole('slider', { name: 'Size of One' });
  act(() => corner.focus());
  for (let i = 0; i < 4; i++) fireEvent.keyDown(corner, { key: 'ArrowRight' });
  expect((await one('a')).width).toBe(286);
  undo();
  expect((await one('a')).width).toBeNull();
  expect(screen.getByText(/Undone: Resized “One”/)).toBeTruthy();
});

it('leaves arrow keys with Alt, Control or Command to the browser', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  const corner = screen.getByRole('slider', { name: 'Size of One' });
  for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
    expect(fireEvent.keyDown(check('One'), { key: 'ArrowDown', ...more })).toBe(true);
    expect(fireEvent.keyDown(corner, { key: 'ArrowRight', ...more })).toBe(true);
  }
  expect(await one('a')).toMatchObject({ y: 24, width: null });
});

it('makes the board higher while you drag a note down', async () => {
  const { one } = await start([{ id: 'a', title: 'One' }]);
  const height = () => parseInt(board().style.minHeight);
  const before = height();
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 50, 1526);
  expect(note('One').style.top).toBe('1500px');
  expect(height()).toBeGreaterThanOrEqual(1670);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(height()).toBe(before);
  pointer(note('One'), 'pointerup', 50, 1526, 0);
  pointer(note('One'), 'pointerdown', 50, 50);
  pointer(note('One'), 'pointermove', 50, 1526);
  pointer(note('One'), 'pointerup', 50, 1526, 0);
  expect((await one('a')).y).toBe(1500);
  expect(height()).toBeGreaterThanOrEqual(1670);
});

it('goes through the notes by where they are, row by row', async () => {
  await start([
    { id: 'a', title: 'Below', y: 400 },
    { id: 'b', title: 'Right', x: 0.8, y: 20 },
    { id: 'c', title: 'Left', x: 0, y: 40 },
  ]);
  const order = () => ['Below', 'Right', 'Left'].map((name) => note(name).style.getPropertyValue('--order'));
  expect(order()).toEqual(['3', '2', '1']);
  for (let i = 0; i < 20; i++) fireEvent.keyDown(check('Left'), { key: 'ArrowDown' });
  expect(order()).toEqual(['2', '1', '3']);
});

it('says to tap where there is no mouse', async () => {
  await start([]);
  expect(screen.getByText('Click anywhere to add something, or double-click for a note.')).toBeTruthy();
  cleanup();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('hover: none'), addEventListener() {}, removeEventListener() {} }));
  await start([]);
  expect(screen.getByText('Tap anywhere to add something, or double-tap for a note.')).toBeTruthy();
  cleanup();
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await start([]);
  expect(screen.getByText('Double-tap anywhere to stick a note here.')).toBeTruthy();
});
