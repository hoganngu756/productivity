import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEventStore } from '../features/events';
import { createLeetCodeRepository } from '../features/leetcode';
import { createNotesRepository } from '../features/notes';
import { createTimerRepository } from '../features/timer';
import { createTodoStore } from '../features/todo';
import { createImageStore, createMemoryRecords } from '../lib/images';
import { memoryRecords } from '../lib/records';
import type { StorageAdapter } from '../lib/storage';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { App } from './App';
import { loadSetup } from './setup';

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#/todo');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PROBLEM = { id: 'p', title: 'Two Sum', number: 1, createdAt: 1, updatedAt: 5 };
const wait = () => act(() => new Promise((r) => setTimeout(r, 20)));

async function start(data: Record<string, unknown> = {}, storage: StorageAdapter = createMemoryAdapter()) {
  for (const [key, value] of Object.entries(data)) await storage.set(key, value);
  const timer = createTimerRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  const notes = createNotesRepository(storage);
  const todos = createTodoStore(storage);
  const events = createEventStore(storage);
  const timerData = await timer.load();
  const setup = await loadSetup(storage, [notes.topics, notes.notes, notes.templates, { load: leetcode.loadProblems }, todos, events], timerData);
  render(
    <App
      initialTheme="light"
      timer={{ initial: timerData, repository: timer }}
      leetcode={{ initial: await leetcode.load(), repository: leetcode }}
      notes={{ initial: await notes.load(), repository: notes }}
      todos={{ initial: (await todos.load()) ?? [], store: todos }}
      events={{ initial: (await events.load()) ?? [], store: events }}
      images={createImageStore(createMemoryRecords())}
      backupFolder={memoryRecords()}
      setup={setup}
    />,
  );
  await wait();
  return {
    storage,
    topics: async () => (await notes.topics.load())?.filter((t) => t.deletedAt === null).sort((a, b) => a.position - b.position).map((t) => t.name),
    templates: async () => (await notes.templates.load())?.map((t) => t.name),
    notes: () => notes.notes.load(),
  };
}
const welcome = () => screen.queryByRole('dialog', { name: 'Welcome to Study Desk' });
const subjects = () => screen.queryByRole('dialog', { name: 'Fields' });
const tick = (name: string | RegExp) => fireEvent.click(screen.getByRole('checkbox', { name }));
const press = async (name: string) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await wait();
};
const tabs = () => within(screen.getByRole('navigation', { name: 'Views' })).getAllByRole('link').map((a) => a.textContent);
const go = async (hash: string) => {
  window.location.hash = hash;
  act(() => void window.dispatchEvent(new Event('hashchange')));
  await wait();
};
const openSettings = () => fireEvent.click(screen.getByRole('button', { name: 'App settings' }));
const openSubjects = () => {
  openSettings();
  fireEvent.click(screen.getByRole('button', { name: 'Change fields' }));
};
/** From Settings, where it works right away. */
const toggleLeetcode = async () => {
  openSettings();
  fireEvent.click(screen.getByRole('switch', { name: LEETCODE }));
  await press('Close settings');
};
const LEETCODE = /Show the LeetCode tab/;

it.each([
  ['notes.topics', []],
  ['notes.notes', []],
  ['notes.templates', []],
  ['leetcode.problems', [PROBLEM]],
  ['todo.todos', [{ id: 't', title: 'Task', position: 0, createdAt: 1, updatedAt: 1 }]],
  ['calendar.events', [{ id: 'e', title: 'Exam', day: '2099-01-13', createdAt: 1, updatedAt: 1 }]],
  ['timer.settings', { durations: { focus: 50 } }],
  ['timer.sessions', [{ phase: 'focus', completedAt: 1000, durationMs: 60_000 }]],
])('changes nothing for someone who already has %s', async (key, value) => {
  const app = await start({ [key]: value });
  expect(welcome()).toBeNull();
  expect(tabs()).toEqual(['To-do', 'Timer', 'LeetCode', 'Notes']);
  if (key !== 'notes.topics') expect(await app.topics()).toBeUndefined();
});

it('asks a new person, and fills Notes with what fits', async () => {
  const app = await start();
  expect(welcome()).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: LEETCODE })).toBeNull();
  tick('Engineering');
  tick('Medicine and health');
  await press('Start');
  expect(welcome()).toBeNull();
  expect(tabs()).toEqual(['To-do', 'Timer', 'Notes']);
  expect(await app.topics()).toEqual(['Mechanics', 'Materials', 'Circuits', 'Projects', 'Anatomy', 'Physiology', 'Pharmacology', 'Clinical skills']);
  expect(await app.templates()).toEqual(expect.arrayContaining(['Design decision', 'Worked problem', 'Condition', 'Medication', 'Lecture notes']));
  expect(await app.templates()).not.toContain('Data structure');
  // The next time it opens.
  cleanup();
  await start({}, app.storage);
  expect(welcome()).toBeNull();
  expect(tabs()).toEqual(['To-do', 'Timer', 'Notes']);
});

it('still asks after a reload when nothing was picked yet', async () => {
  const { storage } = await start();
  cleanup();
  await start({}, storage);
  expect(welcome()).toBeTruthy();
});

it('shows the LeetCode tab for computer science, unless it is unticked', async () => {
  const app = await start();
  tick('Computer science');
  expect((screen.getByRole('checkbox', { name: LEETCODE }) as HTMLInputElement).checked).toBe(true);
  await press('Start');
  expect(tabs()).toContain('LeetCode');
  expect(await app.topics()).toEqual(['LeetCode', 'Data structures', 'AI-assisted coding', 'System design']);
  cleanup();
  await start();
  tick('Computer science');
  tick(LEETCODE);
  await press('Start');
  expect(tabs()).not.toContain('LeetCode');
});

it.each(['Skip', 'Escape'])('starts with general topics after %s', async (how) => {
  const app = await start();
  if (how === 'Skip') await press('Skip');
  else {
    fireEvent(welcome()!, new Event('cancel', { cancelable: true }));
    await wait();
  }
  expect(welcome()).toBeNull();
  expect(await app.topics()).toEqual(['Lectures', 'Readings', 'Assignments']);
  expect(tabs()).not.toContain('LeetCode');
  openSubjects();
  expect((screen.getByRole('checkbox', { name: 'Something else' }) as HTMLInputElement).checked).toBe(true);
});

const topic = (id: string, name: string) => ({ id, name, position: 0, deletedAt: null, createdAt: 1, updatedAt: 1 });
const pick = async (text: string) => {
  fireEvent.change(within(welcome()!).getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json')] } });
  await wait();
};

it('takes over a backup in place of the starting topics', async () => {
  const app = await start();
  await pick('nonsense');
  expect(within(welcome()!).getByRole('alert').textContent).toMatch(/Nothing was changed/);
  expect(within(welcome()!).getByRole('button', { name: 'Start' })).toBeTruthy();

  cleanup();
  const { text } = await realBackup({
    'notes.topics': [topic('mine', 'Chess')],
    'notes.notes': [{ id: 'n', topicId: 'mine', title: 'Openings', body: '', createdAt: 1, updatedAt: 1 }],
    'leetcode.problems': [PROBLEM],
  });
  cleanup();
  await start({}, app.storage);
  await pick(text);
  await waitFor(() => expect(within(welcome()!).getByRole('status').textContent).toMatch(/Imported: .*1 note/));
  await press('Done');
  expect(welcome()).toBeNull();
  expect(await app.topics()).toEqual(['Chess']);
  expect((await app.notes())?.map((n) => n.title)).toEqual(['Openings']);
  expect(tabs()).toContain('LeetCode');
});

/** What the app exports for someone with this data. */
async function realBackup(data: Record<string, unknown>) {
  const made = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
  URL.revokeObjectURL ??= () => {};
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await start(data);
  openSettings();
  fireEvent.click(screen.getByRole('tab', { name: 'Backup' }));
  fireEvent.click(screen.getByRole('button', { name: 'Export backup' }));
  await waitFor(() => expect(made).toHaveBeenCalled());
  return { text: await (made.mock.lastCall![0] as Blob).text() };
}

it('adds a subject later without doubling or removing anything', async () => {
  const app = await start({
    'app.setup': { subjects: ['humanities'], leetcode: false },
    'notes.topics': [topic('readings', 'My readings'), topic('own', 'lectures')],
    'notes.templates': [],
  });
  openSubjects();
  expect((screen.getByRole('checkbox', { name: 'Humanities and languages' }) as HTMLInputElement).checked).toBe(true);
  tick('Something else');
  tick('Humanities and languages');
  await press('Save');
  expect(subjects()).toBeNull();
  expect((await app.topics())!.sort()).toEqual(['Assignments', 'My readings', 'lectures']);
  expect(await app.templates()).toEqual(['Concept', 'Lecture notes']);
});

it('brings back a deleted topic with its notes', async () => {
  const deletedAt = Date.now() - 1000;
  const app = await start({
    'app.setup': { subjects: ['other'], leetcode: false },
    'notes.topics': [{ ...topic('biology', 'Biology'), deletedAt, updatedAt: deletedAt }],
    'notes.notes': [{ id: 'n', topicId: 'biology', title: 'Cells', body: '', createdAt: 1, updatedAt: deletedAt, deletedAt }],
  });
  openSubjects();
  tick('Science and math');
  await press('Save');
  expect((await app.topics())!.filter((n) => n === 'Biology')).toHaveLength(1);
  expect((await app.notes())![0].deletedAt).toBeNull();
});

it('keeps the starting topics of someone who never changed them', async () => {
  const app = await start({ 'notes.notes': [{ id: 'n', topicId: 'system-design', title: 'Queues', body: '', createdAt: 1, updatedAt: 1 }] });
  openSubjects();
  tick('Science and math');
  await press('Save');
  expect(await app.topics()).toEqual(['LeetCode', 'Data structures', 'AI-assisted coding', 'System design', 'Biology', 'Chemistry', 'Physics', 'Math']);
});

it('hides LeetCode in the tabs and the search, but opens links to it, and loses nothing', async () => {
  await start({ 'leetcode.problems': [PROBLEM] });
  await toggleLeetcode();
  expect(tabs()).toEqual(['To-do', 'Timer', 'Notes']);
  const found = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Search everything' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Search everything' }), { target: { value: 'two sum' } });
    const n = screen.queryAllByRole('option').length;
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    return n;
  };
  expect(found()).toBe(0);
  await go('#/leetcode/p');
  await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch('Two Sum'));
  expect(tabs()).toContain('LeetCode');
  await go('#/todo');
  expect(tabs()).not.toContain('LeetCode');
  await toggleLeetcode();
  expect(tabs()).toContain('LeetCode');
  expect(found()).toBe(1);
});

it('shows LeetCode again when a backup brings problems', async () => {
  const { text } = await realBackup({ 'leetcode.problems': [PROBLEM] });
  cleanup();
  await start({ 'app.setup': { subjects: ['math'], leetcode: false } });
  expect(tabs()).not.toContain('LeetCode');
  openSettings();
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json')] } });
  await wait();
  expect(tabs()).toContain('LeetCode');
});

it('changes nothing when Fields is cancelled', async () => {
  const app = await start({ 'leetcode.problems': [PROBLEM] });
  openSubjects();
  tick('Science and math');
  await press('Cancel');
  expect(tabs()).toContain('LeetCode');
  expect(await app.topics()).toBeUndefined();
});

it('closes the welcome once another tab has answered it', async () => {
  const listeners = new Map<string, () => void>();
  const memory = createMemoryAdapter();
  const app = await start({}, { ...memory, subscribe: (key, listener) => (listeners.set(key, listener), () => {}) });
  await memory.set('app.setup', { subjects: ['computer-science'], leetcode: true });
  act(() => listeners.get('app.setup')!());
  await wait();
  expect(welcome()).toBeNull();
  expect(tabs()).toContain('LeetCode');
  expect(app).toBeTruthy();
});

it('has the theme and the fields in Settings', async () => {
  await start({ 'app.setup': { subjects: ['math', 'engineering'], leetcode: false } });
  openSettings();
  const settings = screen.getByRole('dialog', { name: 'Settings' });
  expect(settings.textContent).toContain('Engineering, Science and math');
  fireEvent.click(within(settings).getByRole('radio', { name: 'Dark' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  fireEvent.click(within(settings).getByRole('button', { name: 'Change fields' }));
  tick('Law');
  await press('Save');
  expect(settings.textContent).toContain('Engineering, Science and math, Law');
  await press('Close settings');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes Settings from the top, where it is always in view', async () => {
  await start({ 'leetcode.problems': [PROBLEM] });
  openSettings();
  fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
  expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
});
