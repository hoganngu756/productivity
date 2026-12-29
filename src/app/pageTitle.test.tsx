import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createEventStore } from '../features/events';
import { createLeetCodeRepository } from '../features/leetcode';
import { createNotesRepository } from '../features/notes';
import { createTimerRepository } from '../features/timer';
import { createTodoStore } from '../features/todo';
import { createImageStore, createMemoryRecords } from '../lib/images';
import { memoryRecords } from '../lib/records';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { App } from './App';

beforeEach(() => history.replaceState(null, '', '#/timer'));
afterEach(cleanup);

async function start(timerState?: object) {
  const storage = createMemoryAdapter();
  if (timerState) await storage.set('timer.state', timerState);
  await storage.set('notes.notes', [
    { id: 'h', topicId: 'data-structures', title: 'Heaps', body: 'Use heapq.\nPush is O(log n)', createdAt: 1, updatedAt: 5 },
    { id: 'u', topicId: 'gone', title: '', body: 'loose thought', createdAt: 1, updatedAt: 9 },
  ]);
  await storage.set('leetcode.problems', [
    {
      id: 'p', title: 'Kth Largest', number: 215, tags: ['array'], notes: '', createdAt: 1, updatedAt: 7,
      solutions: [{ id: 's', name: 'Optimal', approach: 'Keep k biggest', code: 'heapq.nlargest(k, nums)', language: 'python' }],
    },
  ]);
  const timer = createTimerRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  await storage.set('todo.todos', [{ id: 't', title: 'Renew passport', position: 0, createdAt: 1, updatedAt: 99 }]);
  const notes = createNotesRepository(storage);
  const todos = createTodoStore(storage);
  render(
    <App
      initialTheme="light"
      timer={{ initial: await timer.load(), repository: timer }}
      leetcode={{ initial: await leetcode.load(), repository: leetcode }}
      notes={{ initial: await notes.load(), repository: notes }}
      todos={{ initial: (await todos.load()) ?? [], store: todos }}
      events={{ initial: (await createEventStore(storage).load()) ?? [], store: createEventStore(storage) }}
      images={createImageStore(createMemoryRecords())}
      backupFolder={memoryRecords()}
    />,
  );
}
const go = (hash: string) =>
  act(() => {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new Event('hashchange'));
  });

it('names the window after what is open', async () => {
  await start();
  expect(document.title).toBe('Focus');
  go('#/todo');
  expect(document.title).toBe('To-do');
  go('#/notes');
  expect(document.title).toBe('Notes');
  go('#/notes/h');
  expect(document.title).toBe('Heaps');
  go('#/notes/u');
  expect(document.title).toBe('loose thought');
  go('#/leetcode/p');
  expect(document.title).toBe('215. Kth Largest');
});

it('shows the timer everywhere while it runs', async () => {
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  go('#/notes/h');
  expect(document.title).toBe('Focus');
  go('#/timer');
  fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
  go('#/notes/h');
  expect(document.title).toBe('Heaps');
});

it('marks the timer while it runs', async () => {
  await start();
  expect(screen.getByRole('link', { name: 'Timer' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  go('#/notes/h');
  expect(screen.getByRole('link', { name: 'Timer (focus running)' })).toBeTruthy();
});

it('says in the other views that a session ended, and starts the next one from there', async () => {
  history.replaceState(null, '', '#/notes');
  const ended = { phase: 'focus', status: 'running', endsAt: Date.now() - 1000, remainingMs: 1, completedFocus: 0 };
  await start(ended);
  expect(screen.getByText('Your focus session is over. Next is a short break.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Start short break' }));
  expect(screen.queryByText(/is over/)).toBeNull();
  expect(screen.getByRole('link', { name: 'Timer (short break running)' })).toBeTruthy();
  cleanup();

  history.replaceState(null, '', '#/notes');
  await start(ended);
  // The timer itself shows it.
  go('#/timer');
  go('#/notes');
  expect(screen.queryByText(/is over/)).toBeNull();
});
