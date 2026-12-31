import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore, type TodoView } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

const open = vi.fn();
beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  vi.stubGlobal('open', open);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  open.mockClear();
});

const TITLE = 'Read https://www.a.org/b today';
async function start(view: TodoView = 'board', more: Partial<Todo> = {}) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', [{ ...createTodo({ id: 'a', title: TITLE, x: 0, y: 24, ...more }, []) }]);
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const events = createEventStore(storage);
  const Page = () => <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: events })} view={{ initial: view, save: vi.fn() }} />;
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())![0];
  };
}
const links = () => [...document.querySelectorAll<HTMLAnchorElement>('a.task-link')];
const pointer = (type: string, x: number, more: MouseEventInit = {}) =>
  fireEvent(links()[0], new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 5, button: 0, buttons: type === 'pointerup' ? 0 : 1, ...more }));

it('opens a link in a note in a new tab, and does not start writing', async () => {
  await start();
  expect(links().map((a) => [a.textContent, a.href, a.target])).toEqual([['https://www.a.org/b', 'https://www.a.org/b', '_blank']]);
  pointer('pointerdown', 5);
  pointer('pointerup', 5);
  expect(open).toHaveBeenCalledExactlyOnceWith('https://www.a.org/b', '_blank', 'noopener,noreferrer');
  // The click that follows would open it again.
  expect(fireEvent.click(links()[0], { detail: 1 })).toBe(false);
  expect(document.activeElement!.tagName).not.toBe('TEXTAREA');
});

it('drags the note by a link, without opening it', async () => {
  const saved = await start();
  pointer('pointerdown', 5);
  pointer('pointermove', 105);
  pointer('pointerup', 105);
  expect((await saved()).x).toBeGreaterThan(0);
  expect(open).not.toHaveBeenCalled();
});

it('selects the note with Shift instead', async () => {
  await start();
  pointer('pointerdown', 5, { shiftKey: true });
  pointer('pointerup', 5, { shiftKey: true });
  expect(fireEvent.click(links()[0], { detail: 1, shiftKey: true })).toBe(false);
  expect(open).not.toHaveBeenCalled();
  expect(document.querySelector('[data-picked]')).toBeTruthy();
});

it('leaves a link in the list to the browser', async () => {
  await start('list');
  expect(links()).toHaveLength(1);
  expect(fireEvent.click(links()[0], { detail: 1 })).toBe(true);
});

it('keeps formatting inside a link, and the text as it was', async () => {
  await start('board', { marks: [{ kind: 'bold', from: 0, to: 12 }] });
  expect(document.querySelector('.task-text__copy')!.textContent!.trimEnd()).toBe(TITLE);
  expect([...document.querySelectorAll('.task-bold')].map((el) => el.textContent).join('')).toBe(TITLE.slice(0, 12));
  expect(links().map((a) => a.textContent).join('')).toBe('https://www.a.org/b');
});

it.each(['board', 'list', 'calendar'] as const)('opens it from the menu too, on the %s', async (view) => {
  await start(view, { due: null });
  fireEvent.click(screen.getByRole('button', { name: `${TITLE} options` }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Open a.org' }));
  expect(open).toHaveBeenCalledExactlyOnceWith('https://www.a.org/b', '_blank', 'noopener,noreferrer');
});

it('leaves the keys to the page after a click on a link', async () => {
  const saved = await start();
  act(() => links()[0].focus());
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect((await saved()).y).toBe(24);
  expect(document.activeElement).toBe(document.body);
});

it('opens a link with Ctrl and a click, as is usual on Windows', async () => {
  await start();
  pointer('pointerdown', 5, { ctrlKey: true });
  pointer('pointerup', 5, { ctrlKey: true });
  expect(open).toHaveBeenCalledOnce();
});

it('tells links to the same site apart in the menu', async () => {
  await start('board', { title: 'https://a.org/one https://a.org/two' });
  fireEvent.click(screen.getByRole('button', { name: /^https.* options$/ }));
  expect(screen.getAllByRole('menuitem').slice(0, 2).map((el) => el.textContent)).toEqual(['Open a.org/one', 'Open a.org/two']);
});
