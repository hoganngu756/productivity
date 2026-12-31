import { act, cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The board is 1000 wide in tests: 81 to the right is 0.1. */
const NOTES: Partial<Todo>[] = [
  { id: 'a', title: 'One', x: 0.1, y: 100, z: 1 },
  { id: 'b', title: 'Two', x: 0.4, y: 200, z: 2, links: ['c'] },
  { id: 'c', title: 'Three', x: 0.8, y: 300, z: 3 },
];
async function start(todos = NOTES) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos.map((t, i) => ({ ...createTodo({}, []), position: i, ...t })));
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  const Page = () => <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: 'board', save: vi.fn() }} />;
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return Object.fromEntries((await store.load())!.map((t) => [t.id, t]));
  };
}
const board = () => screen.getByRole('list', { name: 'Board' });
const note = (name: string) => screen.getByRole('checkbox', { name }).closest('li')!;
const pointer = (el: Element, type: string, x: number, y: number, more: MouseEventInit = {}) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1, ...more }));
const click = (el: Element, more: MouseEventInit = {}) => {
  pointer(el, 'pointerdown', 5, 5, more);
  pointer(el, 'pointerup', 5, 5, more);
  fireEvent.click(el, { clientX: 5, clientY: 5, detail: 1, ...more });
};
const shift = { shiftKey: true };
const drag = (el: Element, from: [number, number], to: [number, number], more: MouseEventInit = {}) => {
  pointer(el, 'pointerdown', ...from, more);
  pointer(el, 'pointermove', ...to, more);
};
const press = (key: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more });
const undo = () => press('z', { ctrlKey: true });
const picked = () => [...document.querySelectorAll('.note-card[data-picked]')].map((el) => el.querySelector('.task-check')!.getAttribute('aria-label'));
const bar = () => screen.queryByRole('toolbar', { name: 'Selected notes' });

it('selects notes with Shift and a click, and lets go of one the same way', async () => {
  await start();
  expect(bar()).toBeNull();
  click(note('One'), shift);
  click(note('Two'), shift);
  expect(picked()).toEqual(['One', 'Two']);
  expect(within(bar()!).getByText('2 selected')).toBeTruthy();
  expect(document.activeElement!.tagName).not.toBe('TEXTAREA');
  click(note('One'), shift);
  expect(picked()).toEqual(['Two']);
});

it.each([
  ['Escape', () => press('Escape')],
  ['a click on an empty spot', () => click(board())],
  ['a click on another note', () => click(note('Three'))],
  ['the button for it', () => fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))],
  ['another view', () => fireEvent.click(screen.getByRole('radio', { name: 'List' }))],
])('lets go of all of them with %s', async (_, how) => {
  await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  how();
  expect(picked()).toEqual([]);
  expect(bar()).toBeNull();
  expect(screen.queryByRole('menu')).toBeNull();
});

it('selects what a box touches, along with what was selected', async () => {
  await start();
  click(note('One'), shift);
  drag(board(), [300, 150], [700, 420], shift);
  expect(document.querySelector('.board-box')).toBeTruthy();
  expect(picked()).toEqual(['One', 'Two', 'Three']);
  pointer(board(), 'pointermove', 400, 220, shift);
  expect(picked()).toEqual(['One', 'Two']);
  pointer(board(), 'pointerup', 400, 220, shift);
  fireEvent.click(board(), { detail: 1 });
  expect(document.querySelector('.board-box')).toBeNull();
  expect(picked()).toEqual(['One', 'Two']);
  // Escape takes only the box back.
  drag(board(), [300, 150], [700, 420], shift);
  press('Escape');
  expect(picked()).toEqual(['One', 'Two']);
});

it('moves all of them by one, with their strings, as one change', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  const line = () => document.querySelector('.string__line')!.getAttribute('d');
  const before = line();
  drag(note('One'), [50, 50], [131, 90]);
  expect(note('One').style.left).toBe('162px');
  expect(note('Two').style.translate).toBe('81px 40px');
  expect(line()).not.toBe(before);
  pointer(note('One'), 'pointerup', 131, 90);
  expect(note('Two').style.translate).toBe('');
  const after = await saved();
  expect(after.a.x).toBeCloseTo(0.2);
  expect(after.b.x).toBeCloseTo(0.5);
  expect([after.a.y, after.b.y, after.c.y]).toEqual([140, 240, 300]);
  // On top, in the same order among themselves.
  expect(after.b.z).toBeGreaterThan(after.a.z);
  expect(after.a.z).toBeGreaterThan(after.c.z);
  expect(picked()).toEqual(['One', 'Two']);
  undo();
  const back = await saved();
  expect([back.a.y, back.b.y]).toEqual([100, 200]);
  expect(back.b.x).toBeCloseTo(0.4);
});

it('keeps their distance at the edge of the board', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  drag(note('Two'), [500, 500], [0, 0]);
  pointer(note('Two'), 'pointerup', 0, 0);
  const { a, b } = await saved();
  expect([a.x, a.y]).toEqual([0, 0]);
  expect(b.x).toBeCloseTo(0.3);
  expect(b.y).toBe(100);
});

it('puts all of them back when you press Escape while dragging', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  drag(note('One'), [50, 50], [131, 90]);
  press('Escape');
  expect(note('Two').style.translate).toBe('');
  expect((await saved()).a.y).toBe(100);
  expect(picked()).toEqual(['One', 'Two']);
});

it('drags only the note itself when it is not one of them', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  drag(note('Three'), [50, 50], [50, 90]);
  pointer(note('Three'), 'pointerup', 50, 90);
  expect(picked()).toEqual([]);
  const { a, b, c } = await saved();
  expect([a.y, b.y, c.y]).toEqual([100, 200, 340]);
});

it('moves them with the arrow keys, wherever the focus is, as one change', async () => {
  const saved = await start();
  press('a', { ctrlKey: true });
  expect(picked()).toEqual(['One', 'Two', 'Three']);
  press('ArrowDown');
  act(() => screen.getByRole<HTMLElement>('checkbox', { name: 'One' }).focus());
  press('ArrowDown');
  let now = await saved();
  expect([now.a.y, now.b.y, now.c.y]).toEqual([148, 248, 348]);
  undo();
  now = await saved();
  expect([now.a.y, now.b.y, now.c.y]).toEqual([100, 200, 300]);
});

it('colors and deletes all of them, each as one change', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  fireEvent.click(within(bar()!).getByRole('button', { name: 'Blue' }));
  let now = await saved();
  expect([now.a.color, now.b.color, now.c.color]).toEqual(['blue', 'blue', 'yellow']);
  undo();
  expect((await saved()).b.color).toBe('yellow');
  press('Delete');
  expect(screen.getByText('Deleted 2 notes.')).toBeTruthy();
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  expect(bar()).toBeNull();
  undo();
  now = await saved();
  expect([now.a.deletedAt, now.b.deletedAt]).toEqual([null, null]);
});

it('lets go once you write on a note', async () => {
  await start();
  press('a', { ctrlKey: true });
  act(() => note('Two').querySelector('textarea')!.focus());
  expect(picked()).toEqual([]);
});

it('leaves Shift alone on a phone, where notes stay in their column', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  await start();
  click(note('One'), shift);
  expect(press('a', { ctrlKey: true })).toBe(true);
  expect(picked()).toEqual([]);
});

it('does not outline what a note is connected to meanwhile, which would look selected', async () => {
  await start();
  fireEvent.mouseEnter(note('Two'));
  expect(note('Three').dataset.lit).toBe('true');
  click(note('Two'), shift);
  expect(note('Three').dataset.lit).toBeUndefined();
});

const kept: Record<string, string> = {};
const clipboardData = {
  files: [],
  get types() {
    return Object.keys(kept);
  },
  setData: (type: string, value: string) => void (kept[type] = value),
  getData: (type: string) => kept[type] ?? '',
};
const send = (type: 'copy' | 'cut' | 'paste') => {
  const event = createEvent[type](document.body, { clipboardData });
  fireEvent(document.body, event);
  return event.defaultPrevented;
};
/** How far Two is from One. */
const apart = (one: Todo, two: Todo) => [(two.x! - one.x!).toFixed(3), two.y! - one.y!];

it('duplicates all of them, a little aside, and selects the copies', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  press('d', { ctrlKey: true });
  expect(screen.getByText('Duplicated 2 notes.')).toBeTruthy();
  const all = Object.values(await saved());
  const [one, two] = ['One', 'Two'].map((title) => all.find((t) => t.title === title && !['a', 'b'].includes(t.id))!);
  expect([one.y, two.y]).toEqual([124, 224]);
  expect(apart(one, two)).toEqual(['0.300', 100]);
  expect([...document.querySelectorAll<HTMLElement>('[data-picked]')].map((el) => el.dataset.id).sort()).toEqual([one.id, two.id].sort());
  undo();
  expect(Object.values(await saved()).filter((t) => t.deletedAt === null)).toHaveLength(3);
});

it('copies and pastes all of them, as they were to each other', async () => {
  const saved = await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  expect(send('copy')).toBe(true);
  expect(kept['text/plain']).toBe('One\nTwo');
  expect(send('paste')).toBe(true);
  expect(screen.getByText('Pasted 2 notes.')).toBeTruthy();
  const all = Object.values(await saved());
  expect(all).toHaveLength(5);
  const [one, two] = ['One', 'Two'].map((title) => all.find((t) => t.title === title && !['a', 'b'].includes(t.id))!);
  expect(apart(one, two)).toEqual(['0.300', 100]);
  undo();
  expect(Object.values(await saved()).filter((t) => t.deletedAt === null)).toHaveLength(3);
});

it('cuts all of them', async () => {
  await start();
  click(note('One'), shift);
  click(note('Two'), shift);
  expect(send('cut')).toBe(true);
  expect(screen.getByText('Cut 2 notes.')).toBeTruthy();
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  send('paste');
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  expect(picked().sort()).toEqual(['One', 'Two']);
});

it('has nothing to undo after an arrow key at the edge', async () => {
  const saved = await start([{ id: 'a', title: 'One', x: 0, y: 100, z: 1 }]);
  press('a', { ctrlKey: true });
  press('ArrowDown');
  const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 5000);
  press('ArrowLeft');
  undo();
  now.mockRestore();
  expect((await saved()).a.y).toBe(100);
});

it('tells screen readers which are selected, and how many', async () => {
  await start();
  const live = [...document.querySelectorAll('[aria-live].visually-hidden')];
  click(note('One'), shift);
  // One that was there before, or it may not be read out.
  expect(live.map((el) => el.textContent)).toContain('1 selected');
  const described = (name: string) => screen.getByRole('checkbox', { name }).getAttribute('aria-describedby');
  expect(document.getElementById(described('One')!)!.textContent).toBe('Selected');
  expect(described('Two')).toBeNull();
});
