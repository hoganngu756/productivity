import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { TodoFeature, createTodoStore, useTodos } from '../../todo';
import { createEventStore, useEvents, type CalendarEvent } from '..';
import { createEvent } from '../logic/event';

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 16, 12) });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const event = (title: string, day: string, more: Partial<CalendarEvent> = {}): CalendarEvent => ({
  ...createEvent({ title, day }), id: title, x: 0.1, y: 10, updatedAt: 1, ...more,
});
const TASK = { id: 't', title: 'Task', x: 0.5, y: 10, z: 3, position: 0, createdAt: 1, updatedAt: 1 };

async function start(events: CalendarEvent[], todos: object[] = [TASK]) {
  const storage = createMemoryAdapter();
  await storage.set('calendar.events', events);
  await storage.set('todo.todos', todos);
  const store = createEventStore(storage);
  const todoStore = createTodoStore(storage);
  const [initial, tasks] = [(await store.load())!, (await todoStore.load())!];
  function Page() {
    return (
      <TodoFeature
        data={useTodos({ initial: tasks, store: todoStore })}
        events={useEvents({ initial, store })}
        view={{ initial: 'board', save: () => {} }}
      />
    );
  }
  render(<Page />);
  return async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return { events: (await store.load())!, todos: (await todoStore.load())! };
  };
}
const notes = () => [...document.querySelectorAll<HTMLElement>('.event-note')];
const note = (title: string) => notes().find((el) => el.textContent!.includes(title))!;
const drag = (el: HTMLElement, dx: number, dy: number) => {
  fireEvent.pointerDown(el, { button: 0, buttons: 1, clientX: 50, clientY: 50 });
  fireEvent.pointerMove(el, { buttons: 1, clientX: 50 + dx, clientY: 50 + dy });
  fireEvent.pointerUp(el, { clientX: 50 + dx, clientY: 50 + dy });
};

it('shows events on the board until they are over, without a checkbox', async () => {
  await start([
    event('Interview', '2026-12-17', { start: '14:00', end: '15:00', place: 'zoom.us/j/1' }),
    event('Over', '2026-12-16', { start: '08:00', end: '09:00' }),
    event('Trip', '2027-03-02', { place: 'Oslo' }),
  ]);
  expect(notes().map((el) => el.textContent!.replace(/\s/g, ' '))).toEqual(['Tomorrow, 2:00 PMInterviewOpen link', 'Tue, Mar 2TripOslo']);
  expect(note('Interview').querySelector('input')).toBeNull();
});

it('moves an event on the board, on top of the tasks, without changing its day', async () => {
  const saved = await start([event('Interview', '2026-12-17')]);
  drag(note('Interview'), 81, 100);
  const [moved] = (await saved()).events;
  expect(moved).toMatchObject({ day: '2026-12-17', y: 110, z: 4 });
  expect(moved.x).toBeCloseTo(0.2);
  expect(screen.queryByRole('dialog')).toBeNull();
  // And a task over the event.
  drag(screen.getByRole('checkbox', { name: 'Task' }).closest('li')!, 20, 0);
  expect((await saved()).todos[0].z).toBe(5);
});

it('moves with the arrow keys, and opens with a click or the keyboard', async () => {
  const saved = await start([event('Interview', '2026-12-17')]);
  const open = screen.getByRole('button', { name: /Interview/ });
  fireEvent.keyDown(open, { key: 'ArrowDown' });
  expect((await saved()).events[0].y).toBe(34);
  fireEvent.click(open);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Second interview' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(note('Second interview')).toBeTruthy();
  drag(note('Second interview'), 0, 0);
  expect(screen.getByRole('dialog', { name: 'Event' })).toBeTruthy();
});

it('gives a new event a place where it covers nothing', async () => {
  const saved = await start([event('Interview', '2026-12-17', { x: null, y: null })], [{ ...TASK, x: 0.03, y: 24 }]);
  const { events, todos } = await saved();
  expect(events[0].y).not.toBeNull();
  expect(Math.abs(events[0].x! - todos[0].x!) * 810).toBeGreaterThanOrEqual(190);
});

it('adds an event from the board, which stays there and shows it', async () => {
  const scrolled: string[] = [];
  Element.prototype.scrollIntoView = function () {
    scrolled.push(this.textContent!);
  };
  const saved = await start([]);
  fireEvent.click(screen.getByRole('button', { name: 'New event' }));
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-12-16');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Interview' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
  const [added] = (await saved()).events;
  expect(added.y).not.toBeNull();
  expect(screen.getByRole('list', { name: 'Board' }).contains(note('Interview'))).toBe(true);
  expect(scrolled).toEqual([expect.stringContaining('Interview')]);
  delete (Element.prototype as Partial<Element>).scrollIntoView;
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(notes()).toEqual([]);
});

it('tidies events up along with the tasks, which can be undone', async () => {
  const saved = await start([event('Interview', '2026-12-17', { x: 0.52, y: 30 })]);
  fireEvent.click(screen.getByRole('button', { name: 'Tidy up' }));
  const tidied = await saved();
  expect(tidied.events[0].y).toBe(tidied.todos[0].y);
  expect(tidied.events[0].x).not.toBe(tidied.todos[0].x);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  const back = await saved();
  expect([back.events[0].x, back.events[0].y, back.todos[0].x]).toEqual([0.52, 30, 0.5]);
});

it('says how to start only on a board without events too', async () => {
  await start([event('Interview', '2026-12-17')], []);
  expect(screen.queryByText(/^Double-click/)).toBeNull();
  cleanup();
  await start([], []);
  expect(screen.getByText(/^Double-click/)).toBeTruthy();
});
