import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEventStore } from '../features/events';
import { createLeetCodeRepository } from '../features/leetcode';
import { createNotesRepository } from '../features/notes';
import { createTimerRepository } from '../features/timer';
import { FIRST_BOARD, createBoardStore, createTodoStore } from '../features/todo';
import { download } from '../lib/download';
import { createImageStore, createMemoryRecords } from '../lib/images';
import { memoryRecords } from '../lib/records';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { fakeFolder } from '../test/fakeFolder';
import { App } from './App';

vi.mock('../lib/download', () => ({ download: vi.fn() }));
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#/timer');
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...ids: string[]) => ({
  type: 'doc',
  content: [paragraph('Hi'), ...ids.map((id) => ({ type: 'picture', attrs: { id } })), { type: 'paragraph' }],
});
const NOTE = { id: 'n', topicId: 'leetcode', title: 'Heaps', body: 'Hi', doc: doc('pic'), createdAt: 1, updatedAt: 5 };
const PROBLEM = { id: 'p', title: 'Two Sum', number: 1, notesDoc: doc('pic2'), createdAt: 1, updatedAt: 5 };
const SESSION = { phase: 'focus', completedAt: 1000, durationMs: 60_000 };

async function start(data: Record<string, unknown> = {}, pictures: Record<string, string> = {}) {
  const storage = createMemoryAdapter();
  for (const [key, value] of Object.entries(data)) await storage.set(key, value);
  const images = createImageStore(createMemoryRecords());
  for (const [id, text] of Object.entries(pictures)) await images.put(id, new Blob([text], { type: 'image/png' }));
  const timer = createTimerRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  const notes = createNotesRepository(storage);
  const todos = createTodoStore(storage);
  const boards = createBoardStore(storage);
  render(
    <App
      initialTheme="light"
      timer={{ initial: await timer.load(), repository: timer }}
      leetcode={{ initial: await leetcode.load(), repository: leetcode }}
      notes={{ initial: await notes.load(), repository: notes }}
      todos={{ initial: (await todos.load()) ?? [], store: todos, boards: { initial: (await boards.load()) ?? [FIRST_BOARD], store: boards } }}
      events={{ initial: (await createEventStore(storage).load()) ?? [], store: createEventStore(storage) }}
      images={images}
      backupFolder={memoryRecords()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'App settings' }));
  fireEvent.click(screen.getByRole('tab', { name: 'Backup' }));
  const load = async () => {
    await act(() => new Promise((r) => setTimeout(r, 10)));
    return { ...(await notes.load()), ...(await leetcode.load()), ...(await timer.load()), todos: await todos.load(), boards: await boards.load(), events: await createEventStore(storage).load() };
  };
  return { images, load };
}
const FULL = {
  'notes.notes': [NOTE],
  'leetcode.problems': [PROBLEM],
  'timer.settings': { durations: { focus: 50 } },
  'timer.sessions': [SESSION],
};

async function exported() {
  fireEvent.click(screen.getByRole('button', { name: 'Export backup' }));
  await waitFor(() => expect(download).toHaveBeenCalled());
  return vi.mocked(download).mock.lastCall![1] as string;
}
const pickFile = (text: string) =>
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json')] } });
const says = (text: RegExp) => waitFor(() => expect(screen.getAllByRole('status').map((el) => el.textContent).join('')).toMatch(text));

it('puts everything in one file, and brings it all back in an empty browser', async () => {
  await start(FULL, { pic: 'one', pic2: 'two', unused: 'three' });
  const file = await exported();
  await says(/1 note, 1 problem, 2 images, 1 timer session/);
  expect(JSON.parse(file).images).toHaveLength(2);
  cleanup();

  const { images, load } = await start();
  pickFile(file);
  await says(/^Imported: 1 note, 1 problem, 2 images and 1 timer session added/);
  const data = await load();
  expect(data.notes[0]).toMatchObject(NOTE);
  expect(data.problems[0]).toMatchObject({ title: 'Two Sum', notesDoc: doc('pic2') });
  expect(data.sessions).toEqual([SESSION]);
  expect(data.settings.durations.focus).toBe(50);
  expect((await images.get('pic'))?.type).toBe('image/png');
  expect(await (await images.get('pic2'))?.text()).toBe('two');

  // A view that wasn't open yet shows it too.
  act(() => {
    window.location.hash = '#/notes';
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(screen.getByRole('link', { name: /Heaps/ })).toBeTruthy();
});

it('adds to what is here: the newer copy wins, and your own settings stay', async () => {
  await start(FULL, { pic: 'one', pic2: 'two' });
  const file = await exported();
  cleanup();
  const { images, load } = await start({
    'notes.notes': [{ ...NOTE, title: 'Old', updatedAt: 2 }, { ...NOTE, id: 'mine', title: 'Mine', doc: null }],
    'leetcode.problems': [{ ...PROBLEM, title: 'Newer', updatedAt: 9 }],
    'timer.settings': { durations: { focus: 40 } },
    'timer.sessions': [SESSION, { ...SESSION, completedAt: 2000 }],
  });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  pickFile(file);
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
  expect((await load()).notes.map((n) => n.title).sort()).toEqual(['Mine', 'Old']);

  pickFile(file);
  await says(/^Imported: .*1 replaced by a newer copy/);
  const data = await load();
  expect(data.notes.map((n) => n.title).sort()).toEqual(['Heaps', 'Mine']);
  expect(data.problems[0].title).toBe('Newer');
  expect(data.settings.durations.focus).toBe(40);
  expect(data.sessions.map((s) => s.completedAt)).toEqual([1000, 2000]);
  expect(await images.get('pic')).toBeTruthy();
  pickFile(file);
  await says(/Nothing to import/);
});

it('brings back an image that went missing, even when the notes are up to date', async () => {
  await start(FULL, { pic: 'one', pic2: 'two' });
  const file = await exported();
  cleanup();
  const { images } = await start(FULL, { pic2: 'two' });
  pickFile(file);
  await says(/^Imported: 1 image added/);
  expect(await images.get('pic')).toBeTruthy();
});

it('still reads the separate backups from before', async () => {
  const { load } = await start();
  pickFile(JSON.stringify({ kind: 'productivity.notes', version: 1, topics: [], notes: [{ id: 'n', topicId: 'a', title: 'N', body: '# Hi' }] }));
  await says(/1 note added/);
  pickFile(
    JSON.stringify({ kind: 'productivity.notes', version: 3, topics: [{ id: 't', name: 'SQL' }], notes: [], reviews: [{ id: 'n/q' }] }),
  );
  await says(/1 topic added/);
  pickFile(JSON.stringify({ kind: 'productivity.leetcode', version: 1, problems: [{ id: 'a', title: 'A', notes: 'l1\nl2' }, { nope: 1 }] }));
  await says(/1 problem added.*1 entry couldn’t be read/);
  const data = await load();
  expect(data.notes[0]).toMatchObject({ body: '# Hi', doc: null });
  expect(data.problems[0]).toMatchObject({ notes: 'l1\nl2', notesDoc: null });
});

it('refuses other files, newer ones, and images that are not images', async () => {
  const { images } = await start();
  for (const bad of ['', 'hello', 'null', '[]', '{"notes": []}', '{"kind":"productivity.backup","version":1}']) {
    pickFile(bad);
    await says(/isn’t a backup from this app. Nothing was changed/);
  }
  pickFile(JSON.stringify({ kind: 'productivity.leetcode', version: 99, problems: [] }));
  await says(/newer version/);
  const file = {
    kind: 'productivity.backup', version: 1, topics: [], notes: [NOTE], problems: [], timer: {},
    images: [{ id: 'pic', type: 'image/svg+xml', data: btoa('<svg onload="alert(1)"/>') }],
  };
  pickFile(JSON.stringify(file));
  await says(/1 note added.*1 entry couldn’t be read/);
  expect(await images.get('pic')).toBeUndefined();
});

it('says which images are missing from an export', async () => {
  await start(FULL, { pic: 'one' });
  await exported();
  await says(/1 image couldn’t be found/);
});

it('includes templates and their images, and keeps the ones here when a file has none', async () => {
  const mine = { id: 't', name: 'Graph', topicId: null, body: 'Hi', doc: doc('pic'), createdAt: 1, updatedAt: 5 };
  await start({ 'notes.templates': [mine] }, { pic: 'one' });
  const file = await exported();
  cleanup();
  const { images, load } = await start();
  pickFile(file);
  await says(/^Imported: 1 template and 1 image added/);
  expect((await load()).templates).toContainEqual(mine);
  expect(await images.get('pic')).toBeTruthy();
  const { templates: _, ...older } = JSON.parse(file);
  pickFile(JSON.stringify({ ...older, version: 1 }));
  await says(/Nothing to import/);
  expect((await load()).templates).toHaveLength(5);
});

it('brings back notes and problems deleted since the backup, but does not export deleted ones', async () => {
  await start(FULL, { pic: 'one', pic2: 'two' });
  const file = await exported();
  cleanup();
  const { load } = await start({
    ...FULL,
    'notes.notes': [{ ...NOTE, updatedAt: 20, deletedAt: Date.now() }],
    'leetcode.problems': [{ ...PROBLEM, updatedAt: 20, deletedAt: Date.now() }],
  });
  const without = JSON.parse(await exported());
  expect([without.notes, without.problems]).toEqual([[], []]);
  pickFile(file);
  await says(/^Imported: 1 note, 1 problem.* added/);
  const data = await load();
  expect([data.notes[0].deletedAt, data.problems[0].deletedAt]).toEqual([null, null]);
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('backs up to a folder on its own, and the file can be imported', async () => {
  const folder = fakeFolder('Backups');
  vi.stubGlobal('showDirectoryPicker', async () => folder.handle);
  await start(FULL, { pic: 'one', pic2: 'two' });
  await waitFor(() => screen.getByRole('button', { name: 'Automatic backups' }));
  click('Automatic backups');
  await waitFor(() => screen.getByRole('button', { name: 'Choose folder' }));
  click('Choose folder');
  await waitFor(() => expect(screen.getByRole('dialog', { name: 'Automatic backups' }).textContent).toMatch(/“Backups”.*Last saved just now/));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Automatic backups' })).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('region', { name: 'Backups' })).toBeNull();
  const [file] = [...folder.files.values()];
  cleanup();
  await start();
  pickFile(file);
  await says(/^Imported: 1 note, 1 problem, 2 images and 1 timer session added/);
});

it('reminds you to export where the browser can’t save to a folder', async () => {
  await start(FULL);
  const reminder = await waitFor(() => screen.getByRole('region', { name: 'Backups' }));
  expect(reminder.textContent).toMatch(/haven’t backed up/);
  click('Export now');
  await waitFor(() => expect(download).toHaveBeenCalled());
  await waitFor(() => expect(screen.getByRole('region', { name: 'Backups' }).textContent).toMatch(/^Exported/));
  fireEvent.click(within(screen.getByRole('region', { name: 'Backups' })).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('region', { name: 'Backups' })).toBeNull();
  cleanup();
  await start(FULL);
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(screen.queryByRole('region', { name: 'Backups' })).toBeNull();
});

it('backs up tasks, without the deleted ones, and brings them back', async () => {
  const task = { id: 't', title: 'Email Sam', marks: [], due: '2026-12-31', repeat: null, nextId: null, doneAt: null, position: 0, color: 'pink', files: [], asNote: false, links: ['other'], boardId: 'work', width: 300, height: 240, x: 0.5, y: 40, z: 1, deletedAt: null, createdAt: 1, updatedAt: 5 };
  await start({ 'todo.todos': [task, { ...task, id: 'gone', deletedAt: Date.now() }] });
  const file = await exported();
  expect(JSON.parse(file).todos).toEqual([task]);
  expect(await screen.findByText(/1 task\b/)).toBeTruthy();
  cleanup();
  const { load } = await start();
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([file], 'b.json')] } });
  expect(await screen.findByText('Imported: 1 task added.')).toBeTruthy();
  expect((await load()).todos).toEqual([task]);
});

it('backs up attached files of any kind, and brings them back', async () => {
  const pdf = { id: 'f', name: 'a.pdf', type: 'application/pdf', size: 4, picture: { id: 'pic', width: 3, height: 4 } };
  const { images: before } = await start({ 'todo.todos': [{ id: 't', title: 'Prep', files: [pdf], updatedAt: 5 }] }, { pic: 'one' });
  await before.put('f', new Blob(['%PDF'], { type: 'application/pdf' }));
  const file = await exported();
  await says(/1 task, 1 image, 1 attached file/);
  expect(JSON.parse(file)).toMatchObject({ images: [{ id: 'pic' }], files: [{ id: 'f', type: 'application/pdf' }] });
  cleanup();
  const { images, load } = await start();
  pickFile(file);
  await says(/^Imported: 1 task, 1 image and 1 attached file added\.$/);
  expect((await load()).todos?.[0].files).toEqual([pdf]);
  expect(await (await images.get('f'))?.text()).toBe('%PDF');
  expect(await images.get('pic')).toBeTruthy();
});

it('takes no pages or scripts from a backup as such', async () => {
  const page = { id: 'f', name: 'a.pdf', type: 'application/pdf', size: 1, picture: null };
  const { images } = await start();
  pickFile(JSON.stringify({
    kind: 'productivity.backup', version: 7, topics: [], notes: [], problems: [], images: [],
    todos: [{ id: 't', title: 'Prep', files: [page], updatedAt: 5 }], files: [{ id: 'f', type: 'text/html', data: btoa('<script>') }],
  }));
  await says(/^Imported/);
  expect((await images.get('f'))?.type).toBe('application/octet-stream');
});

it('backs up events and the images in their notes, and still reads files from before there were any', async () => {
  const event = { id: 'e', title: 'Interview', day: '2099-01-13', start: '14:00', end: '15:00', place: 'Acme', notes: 'Hi', notesDoc: doc('pic'), deletedAt: null, createdAt: 1, updatedAt: 5 };
  await start({ 'calendar.events': [event, { ...event, id: 'gone', deletedAt: Date.now() }] }, { pic: 'one' });
  const file = await exported();
  expect(JSON.parse(file)).toMatchObject({ version: 10, events: [event] });
  cleanup();
  const { images, load } = await start();
  pickFile(file);
  await says(/^Imported: 1 event and 1 image added/);
  expect((await load()).events).toEqual([event]);
  expect(await images.get('pic')).toBeTruthy();
  const { events: _, ...older } = JSON.parse(file);
  pickFile(JSON.stringify({ ...older, version: 5 }));
  await says(/Nothing to import/);
  expect((await load()).events).toEqual([event]);
});

it('backs up the boards, and brings them back without asking', async () => {
  const work = { id: 'work', name: 'Work', position: 1, deletedAt: null, createdAt: 5, updatedAt: 5 };
  const mine = { ...FIRST_BOARD, name: 'Biology', updatedAt: 6 };
  await start({ 'todo.boards': [mine, work], 'todo.todos': [{ id: 't', title: 'Prep', boardId: 'work', updatedAt: 5 }] });
  const file = await exported();
  expect(JSON.parse(file).boards).toEqual([mine, work]);
  cleanup();
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const { load } = await start();
  pickFile(file);
  await says(/^Imported: 1 task and 2 boards added/);
  expect(ask).not.toHaveBeenCalled();
  const { boards, todos } = await load();
  expect(boards).toEqual([mine, work]);
  expect(todos?.[0].boardId).toBe('work');
});

it('reads a backup from before there were boards, and says nothing about an unchanged first board', async () => {
  const { load } = await start();
  pickFile(JSON.stringify({
    kind: 'productivity.backup', version: 7, topics: [], notes: [], problems: [], images: [], todos: [{ id: 't', title: 'Prep', updatedAt: 5 }],
  }));
  await says(/^Imported: 1 task added\.$/);
  expect((await load()).todos?.[0]).toMatchObject({ title: 'Prep', boardId: FIRST_BOARD.id });
});
