import { act, cleanup, createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createBoardStore, createTodoStore, loadTodoView, useTodos } from '..';
import { createEventStore, useEvents, type CalendarEvent } from '../../events';
import { dayStamp } from '../../../lib/backup';
import { FIRST_BOARD } from '../logic/board';
import { createTodo, type Todo } from '../logic/todo';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const TODAY = dayStamp(Date.now());
const note = (id: string, x: number, more: Partial<Todo> = {}): Todo => ({ ...createTodo({ id, title: id, x, y: 100 }, []), updatedAt: 1, ...more });
const NOTES = [note('One', 0, { position: 1 }), note('Two', 0.5, { position: 2 }), note('Three', 1, { position: 3 })];
const EXAM = { id: 'exam', title: 'Exam', day: TODAY, start: null, end: null, place: 'Hall', notes: '', notesDoc: null, deletedAt: null, createdAt: 1, updatedAt: 1 };
const FEED = { ...EXAM, id: 'feed', title: 'Lecture', feed: { calendar: 'School', series: 's', allDay: true, first: TODAY, last: TODAY, starts: 0, ends: 0, call: null, page: null, service: 'other', color: 'green' } } as CalendarEvent;

async function start(todos: Todo[] = NOTES, { view = 'board', events = [], feed = [] }: { view?: string; events?: object[]; feed?: CalendarEvent[] } = {}) {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos);
  await storage.set('todo.view', view);
  await storage.set('calendar.events', events);
  const store = createTodoStore(storage);
  const boards = { initial: [FIRST_BOARD], store: createBoardStore(storage) };
  const eventStore = createEventStore(storage);
  const [initial, happens, stored] = [(await store.load())!, (await eventStore.load())!, await loadTodoView(storage)];
  function Page() {
    return <TodoFeature data={useTodos({ initial, store, boards })} events={useEvents({ initial: happens, store: eventStore })} feedEvents={feed} view={stored} />;
  }
  render(<Page />);
  await act(() => new Promise((r) => setTimeout(r, 5)));
  return {
    saved: async () => {
      await act(() => new Promise((r) => setTimeout(r, 5)));
      return (await store.load())!.filter((t) => t.deletedAt === null);
    },
    savedEvents: async () => {
      await act(() => new Promise((r) => setTimeout(r, 5)));
      return (await eventStore.load())!.filter((e) => e.deletedAt === null);
    },
  };
}
const settle = () => act(() => new Promise((r) => setTimeout(r, 40)));
const check = (name: string) => screen.getAllByRole('checkbox', { name })[0];
const shown = () => screen.queryAllByRole('checkbox').map((el) => el.getAttribute('aria-label'));
const select = (name: string) => act(() => check(name).focus());
const has = () => document.activeElement!;
const press = (key: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(has(), { key, ...more });

/** Stands in for the clipboard of the computer. */
function clipboard() {
  const kept: Record<string, string> = {};
  const clipboardData = {
    files: [],
    get types() {
      return Object.keys(kept);
    },
    setData: (type: string, value: string) => void (kept[type] = value),
    getData: (type: string) => kept[type] ?? '',
  };
  const send = (type: 'copy' | 'cut' | 'paste', on: Element = has()) => {
    const event = createEvent[type](on, { clipboardData });
    fireEvent(on, event);
    return event.defaultPrevented;
  };
  return { kept, copy: () => send('copy'), cut: () => send('cut'), paste: (on?: Element) => send('paste', on) };
}

it('keeps a note selected after Escape, and lets go of it after another', async () => {
  await start();
  const box = check('One').closest('li')!.querySelector('textarea')!;
  act(() => box.focus());
  press('Escape');
  expect(has()).toBe(check('One'));
  press('Escape');
  expect(has()).toBe(document.body);
});

it('still drops a note without anything on it at Escape', async () => {
  await start();
  press('n');
  expect(shown()).toHaveLength(4);
  press('Escape');
  expect(shown()).toHaveLength(3);
});

it.each(['Delete', 'Backspace'])('deletes the selected note with %s, and goes on to the next one', async (key) => {
  await start();
  select('One');
  press(key);
  expect(shown()).toEqual(['Two', 'Three']);
  expect(has()).toBe(check('Two'));
  press('z', { ctrlKey: true });
  expect(shown()).toEqual(['One', 'Two', 'Three']);
});

it('deletes nothing while you write, without a note selected, or with the key held down', async () => {
  await start();
  press('Delete');
  act(() => check('One').closest('li')!.querySelector('textarea')!.focus());
  press('Delete');
  press('Backspace');
  select('One');
  press('Delete', { repeat: true });
  expect(shown()).toHaveLength(3);
});

it.each(['board', 'list', 'calendar'])('writes in the selected one with Enter (%s)', async (view) => {
  await start(NOTES, { view });
  select('Two');
  press('Enter');
  expect((has() as HTMLTextAreaElement).value).toBe('Two');
});

it.each(['board', 'list', 'calendar'])('duplicates the selected one, which is then selected (%s)', async (view) => {
  const { saved } = await start([note('One', 0, { color: 'pink', due: TODAY, width: 250, links: ['Two'] }), note('Two', 0.5)], { view });
  select('One');
  expect(press('d', { ctrlKey: true })).toBe(false);
  await settle();
  const [first, second] = (await saved()).filter((t) => t.title === 'One');
  expect(second).toMatchObject({ color: 'pink', due: TODAY, width: 250, links: [], doneAt: null });
  expect(second.id).not.toBe(first.id);
  expect(has().closest<HTMLElement>('[data-id]')!.dataset.id).toBe(second.id);
  if (view === 'board') expect([second.x! > first.x!, second.y! > first.y!]).toEqual([true, true]);
  press('z', { ctrlKey: true });
  expect((await saved()).filter((t) => t.title === 'One')).toHaveLength(1);
});

it('copies a note as it is, and pastes it as another', async () => {
  const { saved } = await start([note('One', 0, { color: 'blue', marks: [{ kind: 'bold', from: 0, to: 3 }] as Todo['marks'] })]);
  const { copy, paste, kept } = clipboard();
  expect(copy()).toBe(false);
  select('One');
  expect(copy()).toBe(true);
  // For other apps, and for a field.
  expect(kept['text/plain']).toBe('One');
  expect(paste()).toBe(true);
  await settle();
  const all = await saved();
  expect(all).toHaveLength(2);
  expect(all[1]).toMatchObject({ title: 'One', color: 'blue', marks: all[0].marks });
  expect(screen.getByText('Pasted “One”.')).toBeTruthy();
});

it('cuts a note, to paste it somewhere else', async () => {
  await start();
  const { cut, paste } = clipboard();
  select('Two');
  expect(cut()).toBe(true);
  expect(shown()).toEqual(['One', 'Three']);
  paste(document.body);
  await settle();
  expect(shown().sort()).toEqual(['One', 'Three', 'Two']);
});

it('leaves copying and pasting text to the browser', async () => {
  await start();
  const { copy, cut, paste } = clipboard();
  select('One');
  copy();
  const box = check('Two').closest('li')!.querySelector('textarea')!;
  act(() => box.focus());
  expect([copy(), cut(), paste()]).toEqual([false, false, false]);
  select('One');
  vi.spyOn(window, 'getSelection').mockReturnValue({ isCollapsed: false } as Selection);
  expect(copy()).toBe(false);
});

it('makes nothing of a damaged copy', async () => {
  await start();
  const { copy, paste, kept } = clipboard();
  select('One');
  copy();
  const type = Object.keys(kept).find((key) => key !== 'text/plain')!;
  for (const bad of ['{', '[]', '{"task":5}', '{"task":{"id":"x"}}', '{"event":{"id":"x"}}']) {
    kept[type] = bad;
    paste();
  }
  await settle();
  expect(shown()).toHaveLength(3);
});

it('pastes on the day of the calendar that you are on', async () => {
  const { saved, savedEvents } = await start([note('One', 0)], { view: 'calendar', events: [EXAM] });
  const { copy, paste } = clipboard();
  const day = [...document.querySelectorAll<HTMLElement>('td[data-day]')].find((td) => td.dataset.day !== TODAY)!;
  select('One');
  copy();
  act(() => day.querySelector('button')!.focus());
  paste();
  await settle();
  expect((await saved()).map((t) => t.due).sort()).toEqual([day.dataset.day, null].sort());
  act(() => document.querySelector<HTMLElement>('[data-event="exam"]')!.focus());
  copy();
  act(() => day.querySelector('button')!.focus());
  paste();
  await settle();
  expect((await savedEvents())[1]).toMatchObject({ title: 'Exam', day: day.dataset.day, place: 'Hall' });
});

it.each(['board', 'calendar'])('deletes and duplicates the selected event (%s)', async (view) => {
  const { savedEvents } = await start([], { view, events: [EXAM] });
  const event = () => document.querySelector<HTMLElement>('[data-event]')!;
  act(() => event().focus());
  press('d', { ctrlKey: true });
  await settle();
  expect((await savedEvents()).map((e) => e.title)).toEqual(['Exam', 'Exam']);
  act(() => event().focus());
  press('Delete');
  expect(await savedEvents()).toHaveLength(1);
  expect(has().closest('[data-event]')).toBeTruthy();
  press('Backspace');
  expect(await savedEvents()).toHaveLength(0);
  expect(has().matches(view === 'board' ? 'h1' : '.cal__day')).toBe(true);
  press('z', { ctrlKey: true });
  expect(await savedEvents()).toHaveLength(1);
});

it('says why an event of a connected calendar stays', async () => {
  await start([], { view: 'calendar', feed: [FEED] });
  act(() => document.querySelector<HTMLElement>('[data-event="feed"]')!.focus());
  press('Delete');
  expect(document.querySelector('[data-event="feed"]')).toBeTruthy();
  expect(within(document.querySelector<HTMLElement>('.notice')!).getByText(/connected calendar/)).toBeTruthy();
});

const titles = () => [...document.querySelectorAll<HTMLTextAreaElement>('.task-list textarea')].map((el) => el.value);
const box = (name: string) => check(name).closest('li')!.querySelector('textarea')!;

it('checks a task off in the list with ⌘Enter, also from its text', async () => {
  const { saved } = await start(NOTES, { view: 'list' });
  act(() => box('Two').focus());
  expect(press('Enter', { ctrlKey: true })).toBe(false);
  select('Three');
  press('Enter', { ctrlKey: true });
  expect((await saved()).filter((t) => t.doneAt !== null).map((t) => t.title).sort()).toEqual(['Three', 'Two']);
  // No new one was started.
  expect(await saved()).toHaveLength(3);
});

it('moves a task in the list with ⌥ and an arrow key, and keeps you in it', async () => {
  await start(NOTES, { view: 'list' });
  const before = titles();
  act(() => box(before[0]).focus());
  expect(press('ArrowDown', { altKey: true })).toBe(false);
  expect(titles()).toEqual([before[1], before[0], before[2]]);
  expect(has()).toBe(box(before[0]));
  press('ArrowDown', { altKey: true });
  // Already the last one.
  press('ArrowDown', { altKey: true });
  expect(titles()).toEqual([before[1], before[2], before[0]]);
  select(before[0]);
  press('ArrowUp', { altKey: true });
  expect(titles()).toEqual([before[1], before[0], before[2]]);
});

it('moves nothing while the list is sorted by date', async () => {
  await start([note('One', 0, { due: TODAY, position: 1 }), note('Two', 0.5, { position: 2 })], { view: 'list' });
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'date' } });
  const before = titles();
  act(() => box(before[0]).focus());
  press('ArrowDown', { altKey: true });
  expect(titles()).toEqual(before);
});

it('shows where a task was pasted that keeps its own date, and leaves the focus alone after that', async () => {
  const [year, month] = TODAY.split('-').map(Number);
  const far = `${month > 9 ? year + 1 : year}-${String(((month + 2) % 12) + 1).padStart(2, '0')}-10`;
  await start([note('Far', 0, { due: far }), note('Here', 0.5)], { view: 'calendar' });
  const { paste, kept } = clipboard();
  kept['application/x-study-desk'] = JSON.stringify({ task: note('Far', 0, { due: far }) });
  paste(document.body);
  await settle();
  expect(document.querySelectorAll(`td[data-day="${far}"] li[data-id]`)).toHaveLength(2);
  expect(has()).toBe(document.querySelectorAll(`td[data-day="${far}"] .task-check`)[1]);
});

it('does nothing at the first key to a note that a click left the focus on, as nothing shows that', async () => {
  await start();
  const button = screen.getByRole('button', { name: 'One options' });
  fireEvent.pointerDown(button);
  act(() => button.focus());
  press('Delete');
  expect(clipboard().cut()).toBe(false);
  expect(shown()).toHaveLength(3);
  fireEvent.keyUp(button, { key: 'Delete' });
  press('Delete');
  expect(shown()).toEqual(['Two', 'Three']);
});

it('goes through the selected tasks of the list with the arrow keys', async () => {
  await start(NOTES, { view: 'list' });
  const [first, second, third] = titles();
  select(first);
  expect(press('ArrowDown')).toBe(false);
  expect(has()).toBe(check(second));
  press('ArrowDown');
  expect(has()).toBe(check(third));
  press('ArrowUp');
  press('ArrowUp');
  press('ArrowUp');
  expect(has()).toBe(check(first));
});

it('selects what ⌘Z brought back', async () => {
  await start(NOTES, { events: [EXAM], view: 'calendar' });
  select('Two');
  press('Delete');
  press('z', { ctrlKey: true });
  await settle();
  expect(has()).toBe(check('Two'));
  act(() => document.querySelector<HTMLElement>('[data-event]')!.focus());
  press('Delete');
  press('z', { ctrlKey: true });
  await settle();
  expect(has()).toBe(document.querySelector('td [data-event]'));
});
