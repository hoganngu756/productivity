import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
  ...createEvent({ title, day }), id: title, updatedAt: 1, ...more,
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
const row = () => screen.queryByRole('region', { name: 'Coming up' });
const shown = () => within(row()!).getAllByRole('listitem').map((el) => el.textContent!.replace(/\s/g, ' '));
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('keeps the next events in place when you switch to the list', async () => {
  await start([event('Interview', '2026-12-17', { start: '14:00' })]);
  const before = row();
  fireEvent.click(screen.getByRole('radio', { name: 'List' }));
  expect(row()).toBe(before);
  expect(shown()).toEqual(['Tomorrow, 2:00 PMInterview']);
  press(/Interview$/);
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Interview');
});

it('shows the next events above the board in order of time, until they are over', async () => {
  await start([
    event('Trip', '2027-03-02', { place: 'Oslo' }),
    event('Interview', '2026-12-17', { start: '14:00', end: '15:00', place: 'zoom.us/j/1' }),
    event('Over', '2026-12-16', { start: '08:00', end: '09:00' }),
    event('Dentist', '2026-12-16', { start: '16:00' }),
  ]);
  expect(shown()).toEqual(['Today, 4:00 PMDentist', 'Tomorrow, 2:00 PMInterviewOpen link', 'Tue, Mar 2Trip']);
  expect(screen.getByRole('link', { name: 'Open link of Interview' }).getAttribute('href')).toBe('https://zoom.us/j/1');
  // Only tasks are on the board itself.
  expect(within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')).toHaveLength(1);
});

it('is not there without events', async () => {
  await start([event('Over', '2026-12-15')]);
  expect(row()).toBeNull();
});

it('counts those that do not fit, which are on the calendar', async () => {
  await start(['17', '18', '19', '20', '21', '22'].map((day) => event(`On ${day}`, `2026-12-${day}`)));
  expect(shown()).toHaveLength(4);
  press('2 more events, on the calendar');
  expect(screen.getByRole('radio', { name: 'Calendar' }).getAttribute('aria-checked')).toBe('true');
});

it('opens an event to change it', async () => {
  const saved = await start([event('Interview', '2026-12-17')]);
  press(/Interview/);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Second interview' } });
  press('Save');
  expect(shown()).toEqual(['TomorrowSecond interview']);
  expect((await saved()).events[0].title).toBe('Second interview');
});

it('adds an event from the board, which can be undone', async () => {
  await start([]);
  press('New event');
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe('2026-12-16');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Interview' } });
  press('Add event');
  expect(shown()).toEqual(['TodayInterview']);
  expect(screen.getByRole('list', { name: 'Board' })).toBeTruthy();
  press('Undo');
  expect(row()).toBeNull();
});

it('says how to start on a board without tasks', async () => {
  await start([event('Interview', '2026-12-17')], []);
  expect(screen.getByText(/^Click anywhere/)).toBeTruthy();
});

it('keeps to the next event on a phone, so that the tasks are in view', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 640px)' || query === '(max-width: 960px)', addEventListener() {}, removeEventListener() {} }));
  try {
    await start([event('Interview', '2026-12-17'), event('Exam', '2026-12-18'), event('Trip', '2026-12-20')]);
    expect(shown()).toEqual(['TomorrowInterview']);
    expect(screen.getByRole('button', { name: '2 more events, on the calendar' })).toBeTruthy();
  } finally {
    vi.unstubAllGlobals();
  }
});
