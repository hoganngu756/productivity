import { act, cleanup, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { download } from '../../../lib/download';
import { ImagesContext, createImageStore, createMemoryRecords } from '../../../lib/images';
import { pdfPreview } from '../../../lib/pdfPreview';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTodoStore, type TodoView } from '..';
import { createEventStore, useEvents } from '../../events';
import { useTodos } from '../hooks/useTodos';
import { createTodo, type Todo } from '../logic/todo';
import { TodoFeature } from './TodoFeature';

vi.mock('../../../lib/pdfPreview', () => ({ pdfPreview: vi.fn() }));
vi.mock('../../../lib/prepareImage', () => ({
  prepareImage: vi.fn(async (file: File) => ({ blob: file, width: 40, height: 30 })),
}));
vi.mock('../../../lib/download', () => ({ download: vi.fn() }));

beforeEach(() => {
  history.replaceState(null, '', '#/todo');
  vi.mocked(pdfPreview).mockResolvedValue({ blob: new Blob(['page'], { type: 'image/webp' }), width: 300, height: 400 });
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const PDF = () => new File(['%PDF'], 'My resume.pdf', { type: 'application/pdf' });
const DOCX = (name = 'cover.docx') => new File(['doc'], name, { type: 'application/msword' });
const PNG = () => new File(['png'], 'shot.png', { type: 'image/png' });

async function start(todos: Partial<Todo>[] = [], view: TodoView = 'board') {
  const storage = createMemoryAdapter();
  await storage.set('todo.todos', todos.map((t, i) => ({ ...createTodo({ x: 0.1, y: 10 }, []), position: i, ...t })));
  const store = createTodoStore(storage);
  const initial = (await store.load())!;
  const eventStore = createEventStore(storage);
  const images = createImageStore(createMemoryRecords());
  function Page() {
    return <TodoFeature data={useTodos({ initial, store })} events={useEvents({ initial: [], store: eventStore })} view={{ initial: view, save: vi.fn() }} />;
  }
  render(<ImagesContext.Provider value={images}><Page /></ImagesContext.Provider>);
  const saved = async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return (await store.load())!.filter((t) => t.deletedAt === null);
  };
  return { saved, images };
}
const row = (title: string) => screen.getByRole('checkbox', { name: title }).closest('li')!;
/** A file that hangs on the board by itself. */
const pinned = async (name: string) => (await screen.findByRole('button', { name: `Open ${name}` })).closest('li')!;
/** False when the browser would have opened the file instead. */
function drop(el: Element, files: File[], x = 0, y = 0) {
  const dataTransfer = { types: ['Files'], files, dropEffect: 'none' };
  fireEvent.dragOver(el, { dataTransfer });
  const event = createEvent.drop(el, { dataTransfer });
  Object.defineProperties(event, { clientX: { value: x }, clientY: { value: y } });
  fireEvent(el, event);
  expect(event.defaultPrevented).toBe(true);
}

it('pins just the preview of a PDF that is dropped on the board', async () => {
  const { saved, images } = await start();
  drop(screen.getByRole('list', { name: 'Board' }), [PDF()], 400, 200);
  const item = await pinned('My resume.pdf');
  expect(item.querySelector('.pin')).toBeTruthy();
  expect(within(item).queryByRole('checkbox')).toBeNull();
  expect(within(item).queryByRole('textbox')).toBeNull();
  const [todo] = await saved();
  expect(todo).toMatchObject({ title: 'My resume', files: [{ name: 'My resume.pdf', type: 'application/pdf' }] });
  expect(todo.x).toBeGreaterThan(0);
  expect(todo.y).toBeGreaterThan(100);
  expect(await (await images.get(todo.files[0].id))?.text()).toBe('%PDF');
  await waitFor(() => expect(item.querySelector('img')?.getAttribute('src')).toBe('blob:x'));
});

it('makes a sticky note of a pinned file, to write on, and keeps it one', async () => {
  const { saved } = await start();
  drop(screen.getByRole('list', { name: 'Board' }), [DOCX()]);
  await pinned('cover.docx');
  fireEvent.click(screen.getByRole('button', { name: 'cover options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Make it a sticky note' }));
  expect(document.activeElement).toBe(within(row('cover')).getByRole('textbox'));
  expect((await saved())[0].asNote).toBe(true);
});

it('deletes a pinned file, with Undo', async () => {
  const { saved } = await start();
  drop(screen.getByRole('list', { name: 'Board' }), [DOCX()]);
  await pinned('cover.docx');
  fireEvent.click(screen.getByRole('button', { name: 'cover options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
  expect(await saved()).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await pinned('cover.docx')).toBeTruthy();
});

it('shows a file as a note once there is more to it: a date, or another text', async () => {
  const file = { id: 'f', name: 'a.pdf', type: 'application/pdf', size: 1, picture: null };
  await start([
    { id: 'a', title: 'a', files: [file] },
    { id: 'b', title: 'a', due: '2026-12-31', files: [file] },
    { id: 'c', title: 'Send this', files: [file] },
  ]);
  expect(screen.getAllByRole('checkbox').map((el) => el.getAttribute('aria-label'))).toEqual(['a', 'Send this']);
  expect(screen.getAllByRole('button', { name: 'Open a.pdf' })).toHaveLength(3);
});

it('pins a file dropped on another one beside it, not to it', async () => {
  const { saved } = await start();
  drop(screen.getByRole('list', { name: 'Board' }), [PDF()]);
  drop(await pinned('My resume.pdf'), [DOCX()]);
  await pinned('cover.docx');
  expect((await saved()).map((t) => t.files.length)).toEqual([1, 1]);
});

it('pins each of several files by itself', async () => {
  const { saved } = await start();
  drop(screen.getByRole('list', { name: 'Board' }), [PDF(), DOCX()]);
  await pinned('cover.docx');
  expect((await saved()).map((t) => [t.title, t.files.length])).toEqual([['My resume', 1], ['cover', 1]]);
});

it('adds files dropped on a note to that note', async () => {
  const { saved } = await start([{ id: 'a', title: 'Prep' }]);
  expect(row('Prep').querySelector('.pin')).toBeNull();
  drop(within(row('Prep')).getByRole('textbox'), [PDF(), DOCX()]);
  await within(row('Prep')).findByRole('button', { name: 'Open cover.docx' });
  const todos = await saved();
  expect(todos).toHaveLength(1);
  expect(todos[0].files.map((f) => f.name)).toEqual(['My resume.pdf', 'cover.docx']);
});

it('attaches from the menu, and by pasting an image but not a cell of a spreadsheet', async () => {
  const { saved } = await start([{ id: 'a', title: 'Prep' }]);
  const pick = vi.spyOn(HTMLInputElement.prototype, 'click');
  fireEvent.click(screen.getByRole('button', { name: 'Prep options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Attach file' }));
  expect(pick).toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Files to attach'), { target: { files: [DOCX()] } });
  await within(row('Prep')).findByRole('button', { name: 'Open cover.docx' });
  const field = within(row('Prep')).getByRole('textbox');
  fireEvent.paste(field, { clipboardData: { files: [PNG()], getData: (type: string) => (type === 'text/plain' ? 'A1' : '') } });
  fireEvent.paste(field, { clipboardData: { files: [PNG()], getData: () => '' } });
  await within(row('Prep')).findByRole('button', { name: 'Open shot.png' });
  expect((await saved())[0].files.map((f) => f.name)).toEqual(['cover.docx', 'shot.png']);
});

it('removes one, and puts it back in its place with Undo', async () => {
  const { saved } = await start([{ id: 'a', title: 'Prep' }]);
  drop(row('Prep'), [PDF(), DOCX()]);
  fireEvent.click(await within(row('Prep')).findByRole('button', { name: 'Remove My resume.pdf' }));
  expect((await saved())[0].files.map((f) => f.name)).toEqual(['cover.docx']);
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect((await saved())[0].files.map((f) => f.name)).toEqual(['My resume.pdf', 'cover.docx']);
});

it('keeps a note that has a file but no text', async () => {
  const { saved } = await start();
  fireEvent.click(screen.getByRole('button', { name: 'New note' }));
  drop(document.activeElement!, [DOCX()]);
  await screen.findByRole('button', { name: 'Open cover.docx' });
  act(() => (document.activeElement as HTMLElement).blur());
  expect(await saved()).toHaveLength(1);
  expect(screen.getByRole('checkbox', { name: 'cover.docx' })).toBeTruthy();
});

it('opens a PDF in a new tab, an image here, and downloads the rest', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  await start([{ id: 'a', title: 'Prep' }]);
  drop(row('Prep'), [PDF(), PNG(), DOCX()]);
  const press = async (name: string) => fireEvent.click(await within(row('Prep')).findByRole('button', { name }));
  await press('Open My resume.pdf');
  await waitFor(() => expect(open).toHaveBeenCalledWith('blob:x', '_blank'));
  await press('Open cover.docx');
  await waitFor(() => expect(download).toHaveBeenCalledWith('cover.docx', expect.any(Blob)));
  await press('Open shot.png');
  const dialog = await screen.findByRole('dialog', { name: 'shot.png' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(open).toHaveBeenCalledTimes(1);
});

it('never opens a page that only claims to be a PDF as a page', async () => {
  vi.spyOn(window, 'open').mockReturnValue(null);
  const file = { id: 'f', name: 'a.pdf', type: 'application/pdf', size: 1, picture: null };
  const { images } = await start([{ id: 'a', title: 'Prep', files: [file] }]);
  await images.put('f', new Blob(['<script>'], { type: 'text/html' }));
  fireEvent.click(within(row('Prep')).getByRole('button', { name: 'Open a.pdf' }));
  await waitFor(() => expect(window.open).toHaveBeenCalled());
  expect((vi.mocked(URL.createObjectURL).mock.lastCall![0] as Blob).type).toBe('application/pdf');
});

it('shows three beside the preview, and all of them in a window', async () => {
  await start([{ id: 'a', title: 'Prep' }]);
  drop(row('Prep'), [PDF(), ...['1.docx', '2.docx', '3.docx', '4.docx', '5.docx'].map(DOCX)]);
  fireEvent.click(await within(row('Prep')).findByRole('button', { name: '2 more attachments' }));
  const dialog = screen.getByRole('dialog', { name: 'Attachments' });
  expect(within(dialog).getAllByRole('button', { name: /^Open / })).toHaveLength(6);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Remove 5.docx' }));
  expect(within(dialog).getAllByRole('button', { name: /^Open / })).toHaveLength(5);
});

it('shows a count in the list, and takes files there too', async () => {
  const { saved } = await start([{ id: 'a', title: 'Prep' }], 'list');
  drop(row('Prep'), [PDF()]);
  fireEvent.click(await within(row('Prep')).findByRole('button', { name: '1 attachment of Prep' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Attachments' })).getByRole('button', { name: 'Remove My resume.pdf' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  drop(document.querySelector('.task-list')!, [DOCX()]);
  await screen.findByRole('checkbox', { name: 'cover' });
  expect((await saved()).map((t) => t.title)).toEqual(['Prep', 'cover']);
});

it('gives a file dropped on a day of the calendar that date', async () => {
  const { saved } = await start([], 'calendar');
  const day = document.querySelector<HTMLElement>('[data-day]')!;
  drop(day, [DOCX()]);
  await waitFor(async () => expect((await saved())[0]?.due).toBe(day.dataset.day));
});

it('says what couldn’t be added, and adds nothing for it', async () => {
  const { saved } = await start();
  const big = DOCX('big.docx');
  Object.defineProperty(big, 'size', { value: 30_000_000 });
  drop(screen.getByRole('list', { name: 'Board' }), [big]);
  await screen.findByText('“big.docx” is larger than 20 MB.');
  expect(await saved()).toHaveLength(0);
});

const IMAGE = { id: 'f', name: 'shot.png', type: 'image/png', size: 1, picture: { id: 'f', width: 400, height: 300 } };
const handle = (name = 'shot.png') => screen.getByRole('slider', { name: `Size of ${name}` });
const point = (type: string, x: number, buttons = 1, y = 0, name?: string) =>
  fireEvent(handle(name), new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons }));

it('resizes an image on the board by its corner, without moving or opening it', async () => {
  const { saved } = await start([{ id: 'a', title: 'shot', files: [IMAGE] }]);
  const card = handle().closest('li')!;
  const { left } = card.style;
  expect(card.style.width).toBe('190px');
  point('pointerdown', 100);
  point('pointermove', 210);
  expect(card.style.width).toBe('300px');
  expect((await saved())[0].width).toBeNull();
  point('pointerup', 210, 0);
  expect((await saved())[0]).toMatchObject({ width: 300, x: 0.1, y: 10 });
  expect(card.style.left).toBe(left);
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('goes back to the usual size with a double click, and to how it was when the drag is cut short', async () => {
  const { saved } = await start([{ id: 'a', title: 'shot', files: [IMAGE], width: 300 }]);
  point('pointerdown', 100);
  point('pointermove', 210);
  point('pointercancel', 210, 0);
  expect(handle().closest('li')!.style.width).toBe('300px');
  expect((await saved())[0].width).toBe(300);
  fireEvent.doubleClick(handle());
  expect((await saved())[0].width).toBeNull();
});

it('resizes with the arrow keys, and does not move the note', async () => {
  const { saved } = await start([{ id: 'a', title: 'shot', files: [IMAGE] }]);
  fireEvent.keyDown(handle(), { key: 'ArrowRight' });
  expect((await saved())[0]).toMatchObject({ width: 214, x: 0.1, y: 10 });
  expect(handle().getAttribute('aria-valuenow')).toBe('214');
  fireEvent.keyDown(handle(), { key: 'End' });
  expect((await saved())[0].width).toBe(640);
  fireEvent.keyDown(handle(), { key: 'Home' });
  expect((await saved())[0].width).toBe(100);
});

it('makes the whole note wider when the image is on a note', async () => {
  const { saved } = await start([{ id: 'a', title: 'Look at this', files: [IMAGE] }]);
  fireEvent.keyDown(handle(), { key: 'ArrowRight' });
  expect(row('Look at this').style.width).toBe('214px');
  expect((await saved())[0].width).toBe(214);
});

it('makes the board wider when an image at its right edge grows', async () => {
  await start([{ id: 'a', title: 'shot', files: [IMAGE], x: 1, width: 400 }]);
  expect(handle().closest('li')!.style.left).toBe('810px');
  expect(screen.getByRole('list', { name: 'Board' }).style.width).toBe('1330px');
});

it('has nothing to resize on a file without a picture', async () => {
  await start([{ id: 'a', title: 'cover', files: [{ ...IMAGE, name: 'cover.docx', picture: null }] }]);
  await pinned('cover.docx');
  expect(screen.queryByRole('slider')).toBeNull();
});

it('resizes a plain note both ways by its corner, without moving it', async () => {
  const { saved } = await start([{ id: 'a', title: 'Call' }]);
  const card = row('Call');
  const pull = (type: string, x: number, y: number, buttons = 1) => point(type, x, buttons, y, 'Call');
  pull('pointerdown', 100, 100);
  pull('pointermove', 210, 150);
  expect(card.style).toMatchObject({ width: '300px', minHeight: '220px' });
  expect((await saved())[0]).toMatchObject({ width: null, height: null });
  pull('pointerup', 210, 150, 0);
  expect((await saved())[0]).toMatchObject({ width: 300, height: 220, x: 0.1, y: 10 });
  expect(card.style).toMatchObject({ width: '300px', minHeight: '220px' });

  fireEvent.doubleClick(handle('Call'));
  expect((await saved())[0]).toMatchObject({ width: null, height: null });
  expect(card.style).toMatchObject({ width: '190px', minHeight: '' });
});

it('leaves the height of a note alone while you only make it wider', async () => {
  const { saved } = await start([{ id: 'a', title: 'Call' }]);
  // Its text makes it higher than it has to be.
  Object.defineProperty(row('Call'), 'offsetHeight', { value: 260 });
  const pull = (type: string, x: number, y: number, buttons = 1) => point(type, x, buttons, y, 'Call');
  pull('pointerdown', 100, 100);
  pull('pointermove', 160, 102);
  pull('pointerup', 160, 102, 0);
  expect((await saved())[0]).toMatchObject({ width: 250, height: 170 });
  pull('pointerdown', 100, 100);
  pull('pointermove', 100, 140);
  pull('pointerup', 100, 140, 0);
  expect((await saved())[0]).toMatchObject({ width: 250, height: 300 });
});

it('resizes a plain note with the arrow keys, and takes that back', async () => {
  const { saved } = await start([{ id: 'a', title: 'Call' }]);
  const key = (key: string) => fireEvent.keyDown(handle('Call'), { key });
  key('ArrowRight');
  key('ArrowDown');
  expect((await saved())[0]).toMatchObject({ width: 214, height: 194, x: 0.1, y: 10 });
  expect(handle('Call').getAttribute('aria-valuetext')).toBe('214 pixels wide, 194 high');
  key('ArrowLeft');
  key('ArrowUp');
  key('ArrowUp');
  expect((await saved())[0]).toMatchObject({ width: 190, height: 146 });
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
  expect((await saved())[0]).toMatchObject({ width: null, height: null });
  expect(screen.getByText('Undone: Resized “Call”.')).toBeTruthy();
});

it.each([
  ['a note', { title: 'Call' }, 'Call', 'Call'],
  ['a picture', { title: 'shot', files: [IMAGE] }, 'shot', 'shot.png'],
])('goes to the corner of %s from its menu, and not on the way through the board', async (_, note, name, sized) => {
  const { saved } = await start([{ id: 'a', ...note }]);
  expect(handle(sized).tabIndex).toBe(-1);
  const menu = screen.getByRole('button', { name: `${name} options` });
  fireEvent.click(menu);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Resize' }));
  expect(document.activeElement).toBe(handle(sized));
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
  expect((await saved())[0].width).toBe(214);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(document.activeElement).toBe(menu);
});

it('scrolls the page while you resize near its edge, and keeps the corner under the mouse', async () => {
  const { saved } = await start([{ id: 'a', title: 'Call' }]);
  const scrollBy = vi.fn();
  vi.stubGlobal('scrollBy', scrollBy);
  try {
    const low = window.innerHeight - 5;
    const pull = (type: string, y: number, buttons = 1) => point(type, 100, buttons, y, 'Call');
    pull('pointerdown', low - 100);
    pull('pointermove', low - 90);
    pull('pointermove', low);
    await act(() => new Promise((r) => setTimeout(r, 60)));
    expect(scrollBy.mock.lastCall![0].top).toBeGreaterThan(0);
    expect(row('Call').style.minHeight).toBe('270px');
    vi.stubGlobal('scrollY', 80);
    fireEvent.scroll(window);
    expect(row('Call').style.minHeight).toBe('350px');
    pull('pointerup', low, 0);
    expect((await saved())[0]).toMatchObject({ width: 190, height: 350 });
    scrollBy.mockClear();
    await act(() => new Promise((r) => setTimeout(r, 40)));
    expect(scrollBy).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('lets you write on a note after a tap, which a phone follows up with a mouse press', async () => {
  await start([{ id: 'a', title: 'Call' }]);
  const card = row('Call');
  const text = within(card).getByRole('textbox');
  // False when the browser is kept from moving the focus.
  expect(fireEvent.mouseDown(card)).toBe(true);
  act(() => text.focus());
  expect(fireEvent.mouseDown(card)).toBe(false);
  expect(fireEvent.mouseDown(text)).toBe(true);
});

it('stops scrolling once the note is as high as it can be', async () => {
  await start([{ id: 'a', title: 'Call' }]);
  const scrollBy = vi.fn();
  vi.stubGlobal('scrollBy', scrollBy);
  try {
    const low = window.innerHeight - 5;
    const pull = (type: string, y: number) => point(type, 100, 1, y, 'Call');
    pull('pointerdown', low - 600);
    pull('pointermove', low - 590);
    pull('pointermove', low);
    expect(row('Call').style.minHeight).toBe('640px');
    scrollBy.mockClear();
    await act(() => new Promise((r) => setTimeout(r, 60)));
    expect(scrollBy).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

/** As ⌘V does it, on what has the focus. */
const paste = (files: File[], text = '', on: Element = document.activeElement ?? document.body) => {
  const event = createEvent.paste(on, { clipboardData: { files, getData: (type: string) => (type === 'text/plain' ? text : '') } });
  fireEvent(on, event);
  return event.defaultPrevented;
};
const theBoard = () => screen.getByRole('list', { name: 'Board' });
const mouseAt = (over: Element, x: number, y: number) => {
  document.elementFromPoint = () => over;
  fireEvent(window, new MouseEvent('pointermove', { clientX: x, clientY: y }));
};

it('pastes a picture on the board, under the mouse', async () => {
  const { saved } = await start([{ title: 'Call' }]);
  mouseAt(theBoard(), 600, 400);
  expect(paste([PNG()])).toBe(true);
  await pinned('shot.png');
  const [call, shot] = await saved();
  expect(call.files).toEqual([]);
  expect(shot).toMatchObject({ y: 400 - 85, files: [{ name: 'shot.png' }] });
  expect(shot.x).toBeCloseTo((600 - 95) / (1000 - 190));
});

it('finds a free spot when the mouse is on a note or elsewhere, and brings it into view', async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  const { saved } = await start([{ title: 'Call', x: 0.03, y: 24 }]);
  mouseAt(row('Call'), 60, 60);
  paste([PNG()]);
  await pinned('shot.png');
  const [call, shot] = await saved();
  expect([shot.x, shot.y]).not.toEqual([call.x, call.y]);
  await waitFor(() => expect(scrolled).toHaveBeenCalled());
});

it('pastes where you clicked while the menu is there, and closes that', async () => {
  const { saved } = await start();
  fireEvent.click(theBoard(), { clientX: 500, clientY: 300, detail: 1 });
  const menu = screen.getByRole('menu', { name: 'Add here' });
  mouseAt(menu, 520, 340);
  paste([PNG()], '', menu);
  await pinned('shot.png');
  expect(screen.queryByRole('menu')).toBeNull();
  expect((await saved())[0].y).toBe(300 - 85);
});

it('pastes a copied file, but not the picture that comes with copied text', async () => {
  const { saved } = await start();
  expect(paste([PNG()], 'A1\tB1')).toBe(false);
  expect(paste([], 'hello')).toBe(false);
  expect(await saved()).toEqual([]);
  expect(paste([PDF()], 'My resume.pdf')).toBe(true);
  await pinned('My resume.pdf');
});

it('puts a pasted one beside a picture that has the focus, not on it', async () => {
  const { saved } = await start();
  paste([PNG()]);
  const first = await pinned('shot.png');
  act(() => within(first).getByRole('button', { name: 'Open shot.png' }).focus());
  paste([PNG()]);
  await waitFor(async () => expect(await saved()).toHaveLength(2));
});

it.each(['list', 'calendar'] as const)('pastes nothing in the %s', async (view) => {
  const { saved } = await start([], view);
  expect(paste([PNG()], '', document.body)).toBe(false);
  expect(await saved()).toEqual([]);
});

it('leaves a paste to a window that is open', async () => {
  const { saved } = await start();
  fireEvent.click(screen.getByRole('button', { name: 'New event' }));
  expect(paste([PNG()], '', document.body)).toBe(false);
  expect(await saved()).toEqual([]);
});
