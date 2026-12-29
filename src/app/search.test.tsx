import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

async function start() {
  const storage = createMemoryAdapter();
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
  await storage.set('calendar.events', [{ id: 'e', title: 'Interview', day: '2099-01-13', notes: 'Bring whiteboard pens', createdAt: 1, updatedAt: 99 }]);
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
const box = () => screen.getByRole('combobox', { name: 'Search everything' });
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const options = () => screen.queryAllByRole('option').map((o) => o.textContent);
const openWithKeys = () => fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true });

it('opens with the shortcut and shows what was edited last', async () => {
  await start();
  openWithKeys();
  expect(document.activeElement).toBe(box());
  expect(options()).toEqual(['loose thoughtNote', '215. Kth LargestProblem', 'HeapsNote in Data structures']);
  openWithKeys();
  expect(screen.queryByRole('combobox')).toBeNull();
});

it('finds notes, problems, code and topics, and opens the one you pick', async () => {
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'Search everything' }));
  type('heapq');
  expect(options()).toEqual(['215. Kth LargestProblemheapq.nlargest(k, nums)', 'HeapsNote in Data structuresUse heapq.']);
  expect(within(screen.getAllByRole('option')[0]).getByText('heapq').tagName).toBe('MARK');
  type('data str');
  expect(options()).toEqual(['Data structuresTopic']);
  type('zzz');
  expect(options()).toEqual([]);
  expect(screen.getByRole('dialog').textContent).toMatch(/Nothing matches “zzz”/);
  fireEvent.keyDown(box(), { key: 'Enter' });

  type('heapq');
  fireEvent.keyDown(box(), { key: 'ArrowDown' });
  const picked = screen.getByRole('option', { selected: true });
  expect(picked.textContent).toMatch(/^Heaps/);
  expect(box().getAttribute('aria-activedescendant')).toBe(picked.id);
  fireEvent.keyDown(box(), { key: 'Enter' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(window.location.hash).toBe('#/notes/h');
  act(() => void window.dispatchEvent(new Event('hashchange')));
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Heaps'));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
});

const pickFirst = async (query: string) => {
  openWithKeys();
  type(query);
  fireEvent.keyDown(box(), { key: 'Enter' });
  await act(() => new Promise((r) => setTimeout(r, 50)));
};

it('jumps to the line that matched and marks it, until you do something', async () => {
  await start();
  await pickFirst('push');
  const marked = () => [...document.querySelectorAll('.found')].map((el) => el.textContent);
  await waitFor(() => expect(marked()).toEqual(['Push']));
  // Also when the note is open already.
  await pickFirst('log heapq');
  await waitFor(() => expect(marked()).toEqual(['heapq']));
  fireEvent.pointerDown(document.body);
  expect(marked()).toEqual([]);
});

it('opens the solution whose code matched', async () => {
  await start();
  await pickFirst('nlargest');
  await waitFor(() => expect(screen.getByRole('tab', { name: /Solutions/, selected: true })).toBeTruthy());
  await waitFor(() => expect(document.querySelector('.cm-content .found')?.textContent).toBe('nlargest'));
  await pickFirst('biggest');
  await waitFor(() => expect(document.querySelector('.found')?.tagName).toBe('TEXTAREA'));
});

it('stays closed while another dialog is open', async () => {
  history.replaceState(null, '', '#/leetcode');
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'Add problem' }));
  openWithKeys();
  expect(screen.queryByRole('combobox', { name: 'Search everything' })).toBeNull();
});

it('finds tasks, but leaves them out of what was edited last', async () => {
  await start();
  openWithKeys();
  expect(options().join()).not.toContain('passport');
  type('passport');
  expect(options()).toEqual(['Renew passportTask']);
  fireEvent.keyDown(box(), { key: 'Enter' });
  await waitFor(() => expect(window.location.hash).toBe('#/todo/t'));
});

it('finds events by their notes, and opens them', async () => {
  await start();
  openWithKeys();
  expect(options().join()).not.toContain('Interview');
  type('whiteboard');
  expect(options()).toEqual(['InterviewEventBring whiteboard pens']);
  fireEvent.keyDown(box(), { key: 'Enter' });
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Event' })).toBeTruthy());
  expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe('Interview');
});
