import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createTodoStore, loadTodoView, useTodos } from '..';
import { createEventStore, useEvents } from '../../events';
import { createTodo, type Todo } from '../logic/todo';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'elementsFromPoint');
});

const note = (id: string, x: number, more: Partial<Todo> = {}): Todo => ({ ...createTodo({ id, title: id, x, y: 100 }, []), updatedAt: 1, ...more });
const NOTES = [note('One', 0), note('Two', 0.5), note('Three', 1)];
const LINKED = [note('One', 0, { links: ['Two'] }), ...NOTES.slice(1)];

async function start(todos: unknown[], storage = createMemoryAdapter()) {
  if (todos.length > 0) await storage.set('todo.todos', todos);
  const store = createTodoStore(storage);
  const eventStore = createEventStore(storage);
  const [initial, view] = [(await store.load()) ?? [], await loadTodoView(storage)];
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: eventStore })} view={view} />;
  }
  render(<Page />);
  const links = async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return Object.fromEntries((await store.load())!.filter((t) => t.links.length > 0).map((t) => [t.id, t.links]));
  };
  return { links, storage };
}
const card = (name: string) => screen.getByRole('button', { name: `${name} options` }).closest('li')!;
const pin = (name: string) => card(name).querySelector<HTMLElement>('button.pin')!;
const strings = () => [...document.querySelectorAll('.string__line')].map((el) => el.getAttribute('d')!);
const point = (el: Element, type: string, x: number, y: number, buttons = 1) =>
  fireEvent(el, new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }));
const over = (el: Element | null) => Object.assign(document, { elementsFromPoint: () => (el ? [el] : []) });
const menu = (name: string, item: string) => {
  fireEvent.click(screen.getByRole('button', { name: `${name} options` }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
};

it('connects two notes by dragging from the pin of one to the other', async () => {
  const { links, storage } = await start(NOTES);
  expect(strings()).toEqual([]);
  point(pin('One'), 'pointerdown', 95, 100);
  over(card('Two'));
  point(pin('One'), 'pointermove', 480, 150);
  expect(strings()).toHaveLength(1);
  expect(card('Two').dataset.aimed).toBe('true');
  point(pin('One'), 'pointerup', 480, 150, 0);
  fireEvent.click(pin('One'), { detail: 1 });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(card('Two').dataset.aimed).toBeUndefined();
  expect(await links()).toEqual({ One: ['Two'] });
  // From pin to pin: the board is 1000 wide here, and a note 190.
  expect(strings()[0]).toMatch(/^M95 100Q.* 500 100$/);
  expect(card('One').textContent).toContain('Connected to Two');
  expect(card('Two').textContent).toContain('Connected to One');
  cleanup();
  await start([], storage);
  expect(strings()).toHaveLength(1);
});

it('connects nothing when you let go beside the notes', async () => {
  const { links } = await start(NOTES);
  point(pin('One'), 'pointerdown', 95, 100);
  over(null);
  point(pin('One'), 'pointermove', 300, 400);
  expect(strings()[0]).toMatch(/ 300 400$/);
  point(pin('One'), 'pointerup', 300, 400, 0);
  expect(strings()).toEqual([]);
  expect(await links()).toEqual({});
});

it('connects and disconnects in a window, from the menu or the pin', async () => {
  const { links } = await start(LINKED);
  menu('Two', 'Connect');
  const dialog = screen.getByRole('dialog', { name: 'Connect “Two”' });
  const box = (name: string) => within(dialog).getByRole<HTMLInputElement>('checkbox', { name });
  expect([box('One').checked, box('Three').checked]).toEqual([true, false]);
  expect(within(dialog).queryByRole('checkbox', { name: 'Two' })).toBeNull();
  fireEvent.click(box('One'));
  fireEvent.click(box('Three'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(await links()).toEqual({ Two: ['Three'] });
  fireEvent.click(pin('One'), { detail: 1 });
  expect(screen.getByRole('dialog', { name: 'Connect “One”' })).toBeTruthy();
});

it('removes a string with its ×, with Undo', async () => {
  const { links } = await start(LINKED);
  fireEvent.click(document.querySelector('.string__remove')!);
  expect(strings()).toEqual([]);
  expect(await links()).toEqual({});
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(strings()).toHaveLength(1);
});

it('follows a note while it is dragged', async () => {
  await start(LINKED);
  point(card('One'), 'pointerdown', 50, 150);
  point(card('One'), 'pointermove', 90, 210);
  expect(strings()[0]).toMatch(/^M135 160Q/);
  point(card('One'), 'pointerup', 90, 210, 0);
  expect(strings()[0]).toMatch(/^M135 160Q/);
});

it('keeps the string of a deleted note for when it comes back', async () => {
  await start(LINKED);
  menu('Two', 'Delete');
  expect(strings()).toEqual([]);
  expect(card('One').textContent).not.toContain('Connected');
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(strings()).toHaveLength(1);
});

it('has nothing to connect with one note, in the list, or on a phone', async () => {
  await start([note('One', 0)]);
  fireEvent.click(screen.getByRole('button', { name: 'One options' }));
  expect(screen.queryByRole('menuitem', { name: 'Connect' })).toBeNull();
  expect(document.querySelector('.pin')).toBeNull();
  cleanup();
  await start(LINKED);
  fireEvent.click(screen.getByRole('radio', { name: 'List' }));
  fireEvent.click(screen.getByRole('button', { name: 'One options' }));
  expect(screen.queryByRole('menuitem', { name: 'Connect' })).toBeNull();
  cleanup();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('640px'), addEventListener() {}, removeEventListener() {} }));
  await start(LINKED);
  expect(strings()).toEqual([]);
  expect(document.querySelector('button.pin')).toBeNull();
});

it('connects nothing when you press Escape while drawing', async () => {
  const { links } = await start(NOTES);
  point(pin('One'), 'pointerdown', 95, 100);
  over(card('Two'));
  point(pin('One'), 'pointermove', 480, 150);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(strings()).toEqual([]);
  expect(card('Two').dataset.aimed).toBeUndefined();
  point(pin('One'), 'pointermove', 490, 150);
  point(pin('One'), 'pointerup', 490, 150, 0);
  fireEvent.click(pin('One'), { detail: 1 });
  expect(strings()).toEqual([]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await links()).toEqual({});
});

it('puts the × in the middle of the part you point at, where no note covers it', async () => {
  // jsdom has no geometry: a straight string from 95 to 500, with a note over it from 200 to 300.
  const line = { getTotalLength: () => 405, getPointAtLength: (at: number) => ({ x: 95 + at, y: 100 }), getScreenCTM: () => ({ a: 1, d: 1, e: 0, f: 0 }) };
  Object.assign(SVGElement.prototype, line);
  Object.assign(document, { elementFromPoint: (x: number) => (x > 200 && x < 300 ? card('Three') : document.querySelector('.board')) });
  try {
    await start(LINKED);
    const x = (clientX: number) => {
      fireEvent.mouseEnter(document.querySelector('.string')!, { clientX, clientY: 100 });
      return Number(/translate\(([\d.]+)/.exec(document.querySelector('.string__remove')!.getAttribute('transform')!)![1]);
    };
    expect(Math.abs(x(480) - 400)).toBeLessThan(10);
    expect(Math.abs(x(110) - 147)).toBeLessThan(10);
  } finally {
    for (const key of Object.keys(line)) Reflect.deleteProperty(SVGElement.prototype, key);
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});

it('brings the strings of the note you point at to the front, and marks the notes they go to', async () => {
  await start([note('One', 0, { links: ['Two'] }), note('Two', 0.5, { links: ['Three'] }), note('Three', 1)]);
  const front = () => [...document.querySelectorAll('.strings--front .string__line')].map((el) => el.getAttribute('d'));
  const marked = () => ['One', 'Two', 'Three'].filter((name) => card(name).dataset.lit);
  expect([front(), marked()]).toEqual([[], []]);
  fireEvent.mouseEnter(card('One'));
  expect([front(), marked()]).toEqual([[strings()[0]], ['Two']]);
  fireEvent.mouseLeave(card('One'));
  expect([front(), marked()]).toEqual([[], []]);
  fireEvent.mouseEnter(card('Two'));
  expect(marked()).toEqual(['One', 'Three']);
  // Drawing another one has its own mark.
  point(pin('Two'), 'pointerdown', 500, 100);
  over(null);
  point(pin('Two'), 'pointermove', 480, 300);
  expect([front(), marked()]).toEqual([[], []]);
});

const undo = () => fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

it('can undo a string you drew', async () => {
  const { links } = await start(NOTES);
  const drawTo = (name: string) => {
    point(pin('One'), 'pointerdown', 95, 100);
    over(card(name));
    point(pin('One'), 'pointermove', 480, 150);
    point(pin('One'), 'pointerup', 480, 150, 0);
  };
  drawTo('Two');
  expect(screen.getByText('Connected “One” and “Two”.')).toBeTruthy();
  undo();
  expect(await links()).toEqual({});
  drawTo('Two');
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  // They already are.
  drawTo('Two');
  expect(screen.queryByText(/^Connected “/)).toBeNull();
});

it('can undo what you changed in the window', async () => {
  const { links } = await start(LINKED);
  menu('Two', 'Connect');
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('checkbox', { name: 'One' }));
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Three' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Changed what “Two” is connected to.')).toBeTruthy();
  undo();
  expect(strings()).toHaveLength(1);
  expect(Object.entries(await links()).flat(2).sort()).toEqual(['One', 'Two']);
  menu('Two', 'Connect');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: 'One' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Disconnected “Two” and “One”.')).toBeTruthy();
});

it('finds notes in the window by name, with those it is connected to first', async () => {
  const many = Array.from({ length: 10 }, (_, i) => note(`Note ${i}`, 0, { position: i, color: i === 8 ? 'blue' : 'yellow', links: i === 0 ? ['Note 8'] : [] }));
  const { links } = await start(many);
  menu('Note 0', 'Connect');
  const dialog = within(screen.getByRole('dialog'));
  const names = () => dialog.queryAllByRole('checkbox').map((box) => box.closest('label')!.textContent);
  expect(names().slice(0, 2)).toEqual(['Note 8', 'Note 1']);
  expect(dialog.getByRole('checkbox', { name: 'Note 8' }).closest('label')!.querySelector('[data-color="blue"]')).toBeTruthy();
  const search = dialog.getByRole('searchbox', { name: 'Search notes' });
  fireEvent.change(search, { target: { value: 'E 3' } });
  expect(names()).toEqual(['Note 3']);
  fireEvent.click(dialog.getByRole('checkbox', { name: 'Note 3' }));
  // Enter is for the search, not for the window.
  expect(fireEvent.keyDown(search, { key: 'Enter' })).toBe(false);
  fireEvent.change(search, { target: { value: 'zzz' } });
  expect(dialog.getByText('No notes match this search.')).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  expect(await links()).toEqual({ 'Note 0': ['Note 8', 'Note 3'] });
});

it('has no search in the window for a few notes', async () => {
  await start(LINKED);
  menu('Two', 'Connect');
  expect(screen.queryByRole('searchbox')).toBeNull();
});

it('has nothing to connect to while the only other note is blank', async () => {
  await start([note('One', 0), note('Blank', 0.5, { title: '' })]);
  fireEvent.click(screen.getByRole('button', { name: 'One options' }));
  expect(screen.queryByRole('menuitem', { name: 'Connect' })).toBeNull();
});

/** As if the board went up by this much under the mouse. */
const scrolled = (by: number) => {
  screen.getByRole('list', { name: 'Board' }).getBoundingClientRect = () => ({ left: 0, top: -by }) as DOMRect;
  fireEvent.scroll(document);
};

it('keeps the end of a string at the mouse while you scroll', async () => {
  await start(NOTES);
  point(pin('One'), 'pointerdown', 95, 100);
  over(null);
  point(pin('One'), 'pointermove', 300, 400);
  scrolled(250);
  expect(strings()[0]).toMatch(/ 300 650$/);
  point(pin('One'), 'pointerup', 300, 400, 0);
  scrolled(300);
  expect(strings()).toEqual([]);
});

it('keeps a note at the mouse while you scroll', async () => {
  await start(LINKED);
  point(card('One'), 'pointerdown', 50, 150);
  point(card('One'), 'pointermove', 90, 210);
  scrolled(40);
  expect(card('One').style.top).toBe('200px');
  point(card('One'), 'pointerup', 90, 210, 0);
  expect(card('One').style.top).toBe('200px');
});

it('scrolls when you drag to the edge of the window', async () => {
  const scrollBy = vi.fn();
  vi.stubGlobal('scrollBy', scrollBy);
  await start(NOTES);
  const wait = () => act(() => new Promise((r) => setTimeout(r, 60)));
  for (const el of [card('One'), pin('One')]) {
    scrollBy.mockClear();
    over(null);
    point(el, 'pointerdown', 50, 150);
    point(el, 'pointermove', 60, 300);
    await wait();
    expect(scrollBy).not.toHaveBeenCalled();
    point(el, 'pointermove', 60, window.innerHeight - 5);
    await wait();
    expect(scrollBy.mock.lastCall![0].top).toBeGreaterThan(0);
    point(el, 'pointermove', 60, 5);
    await wait();
    expect(scrollBy.mock.lastCall![0].top).toBeLessThan(0);
    point(el, 'pointerup', 60, 5, 0);
    scrollBy.mockClear();
    await wait();
    expect(scrollBy).not.toHaveBeenCalled();
  }
});
