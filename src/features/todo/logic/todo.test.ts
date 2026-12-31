import { describe, expect, it } from 'vitest';
import { addDays, createTodo, doneTodos, dueLabel, freeSpot, insertAfter, monthDays, moveTodo, noteHeight, noteWidth, openTodos, sanitizeTodos, squeezed, stepMonth, tidy, todoEntries, type Todo } from './todo';

const TODAY = '2026-12-31';
const at = (id: string, position: number, more = {}) => ({ ...createTodo({}, []), id, position, ...more });
const ids = (todos: { id: string }[]) => todos.map((t) => t.id);
const overlap = (a: { left: number; top: number }, b: { left: number; top: number }) =>
  Math.abs(a.left - b.left) < 190 && Math.abs(a.top - b.top) < 170;

it('puts a new task at the end, or right after another', () => {
  const list = [at('a', 0), at('b', 1)];
  expect(createTodo({ title: 'New' }, list).position).toBeGreaterThan(1);
  const [added, all] = insertAfter(list, 'a');
  expect(ids(openTodos(all))).toEqual(['a', added.id, 'b']);
});

it('moves a task, leaving finished and deleted ones alone', () => {
  const list = [at('a', 0), at('done', 0.5, { doneAt: 5 }), at('gone', 0.6, { deletedAt: 5 }), at('b', 1)];
  const moved = moveTodo(list, 1, 0);
  expect(ids(openTodos(moved))).toEqual(['b', 'a']);
  expect(moved).toHaveLength(4);
});

it('lists finished tasks, the last one first', () => {
  expect(ids(doneTodos([at('a', 0, { doneAt: 1 }), at('b', 1), at('c', 2, { doneAt: 9 })]))).toEqual(['c', 'a']);
});

it('finds room on the board, below when it is full', () => {
  const taken = [{ left: 24, top: 24, height: 170 }];
  const spot = freeSpot(taken, 700);
  expect(overlap(spot, taken[0])).toBe(false);
  expect(spot.top).toBe(24);
  for (let i = 0; i < 12; i++) {
    const next = freeSpot(taken, 700);
    expect(taken.some((t) => overlap(t, next))).toBe(false);
    expect(next.left + 190).toBeLessThanOrEqual(700);
    taken.push({ ...next, height: 170 });
  }
  // A tall one doesn't fit above another.
  const low = [{ left: 24, top: 218, height: 170 }];
  expect(freeSpot(low, 240).top).toBe(24);
  expect(freeSpot(low, 240, 300).top).toBeGreaterThanOrEqual(388);
  // Narrower than a note.
  expect(freeSpot([], 100).left).toBeGreaterThanOrEqual(0);
});

it('leaves some space around a new note, without going lower than it has to', () => {
  // Ends just above where the next row would start.
  expect(freeSpot([{ left: 24, top: 44, height: 170 }], 240).top).toBe(238);
  // Just beside where the next column would start.
  expect(freeSpot([{ left: 40, top: 24, height: 170 }], 480)).toEqual({ left: 24, top: 218 });
  // The space that tidying up leaves is enough.
  expect(freeSpot([{ left: 24, top: 24, height: 170 }], 480)).toEqual({ left: 238, top: 24 });
});

it('looks for a free place from a certain height on', () => {
  expect(freeSpot([], 480, 170, 190, 1000)).toEqual({ left: 24, top: 1024 });
  // One that starts above that may reach into it.
  expect(freeSpot([{ left: 24, top: 900, height: 170 }], 240, 170, 190, 1000)).toEqual({ left: 24, top: 1094 });
});

it('tidies notes into rows, in the order they were in, whatever their height', () => {
  const notes = [
    { id: 'low', left: 5, top: 600, height: 170 },
    { id: 'right', left: 300, top: 10, height: 170 },
    { id: 'left', left: 3, top: 22, height: 400 },
  ];
  const tidied = tidy(notes, 480);
  expect(ids(tidied)).toEqual(['left', 'right', 'low']);
  expect(tidied[0].top).toBe(tidied[1].top);
  expect(tidied[2].top).toBeGreaterThan(tidied[0].top + 400);
});

it('names the days around today, also across months', () => {
  expect(dueLabel(TODAY, TODAY)).toBe('Today');
  expect(addDays(TODAY, 1)).toBe('2027-01-01');
  expect(dueLabel('2027-01-01', TODAY)).toBe('Tomorrow');
  expect(dueLabel('2026-12-30', TODAY)).toBe('Yesterday');
  expect(dueLabel('2026-12-30', TODAY, true)).toBe('Overdue, yesterday');
  expect(dueLabel('2026-12-23', TODAY, true)).toMatch(/^Overdue, .*23/);
  expect(dueLabel('2026-12-23', TODAY, true)).not.toMatch(/Wed/);
  expect(dueLabel('2028-03-04', TODAY)).toContain('2028');
});

it('says the year only of days that are far off', () => {
  expect(dueLabel('2027-01-07', TODAY)).toBe('Thu, Jan 7');
  expect(dueLabel('2027-06-01', TODAY)).not.toContain('2027');
  expect(dueLabel('2027-12-31', TODAY)).toContain('2027');
  expect(dueLabel('2026-12-20', '2027-01-05', true)).toBe('Overdue, Dec 20');
  expect(dueLabel('2026-01-05', '2027-01-05', true)).toContain('2026');
  expect(dueLabel('2026-12-30', '2026-01-05')).not.toContain('2026');
});

it('keeps what it can of damaged data, and tasks from before the board', () => {
  expect(sanitizeTodos([null, { title: 'no id' }, { id: 'x', title: 4, due: 'soon', doneAt: 'yes', color: 'beige', x: 70, y: -3 }])).toEqual([
    { id: 'x', title: '', marks: [], due: null, repeat: null, nextId: null, doneAt: null, position: 0, color: 'yellow', files: [], asNote: false, links: [], boardId: 'board', width: null, height: null, x: 20, y: 0, z: 0, deletedAt: null, createdAt: 0, updatedAt: 0 },
  ]);
  expect(sanitizeTodos([{ id: 'old', title: 'Old' }])[0]).toMatchObject({ x: null, y: null });
  expect(sanitizeTodos([{ id: 'x', due: '2026-02-31' }])[0].due).toBeNull();
  expect(sanitizeTodos('nope')).toEqual([]);
});

it('gives search the text on one line, and nothing without text', () => {
  expect(todoEntries([at('a', 0, { title: 'Buy\nmilk' }), at('b', 1)]).map((e) => e.title)).toEqual(['Buy milk']);
});

it('tells when a narrower board pushes notes over each other', () => {
  const pair = (left: number, top = 24) => [
    { left: 24, top: 24, height: 170 },
    { left, top, height: 170 },
  ];
  expect(squeezed(pair(238), pair(120))).toBe(true);
  // Barely, not in the same row, or covered already.
  expect(squeezed(pair(214), pair(205))).toBe(false);
  expect(squeezed(pair(238, 300), pair(120, 300))).toBe(false);
  expect(squeezed(pair(60), pair(50))).toBe(false);
});

it('fills the weeks of a month, from Monday', () => {
  const december = monthDays('2026-12');
  expect([december[0], december.at(-1), december.length]).toEqual(['2026-11-30', '2027-01-03', 35]);
  // Exactly four weeks, and six of them.
  expect(monthDays('2027-02')).toHaveLength(28);
  expect(monthDays('2026-08')).toHaveLength(42);
  // Through both changes of the clocks.
  for (const month of ['2026-03', '2026-10', '2026-11']) expect(new Set(monthDays(month)).size % 7).toBe(0);
});

it('steps from month to month, past the end of the year', () => {
  expect([stepMonth('2026-12', 1), stepMonth('2027-01', -1), stepMonth('2026-05', 1)]).toEqual(['2027-01', '2026-12', '2026-06']);
});

describe('a note that was resized', () => {
  const picture = { id: 'p', width: 400, height: 300 };
  const file = { id: 'f', name: 'shot.png', type: 'image/png', size: 1, picture };
  const image = (width: number | null, more = {}) => createTodo({ title: 'shot', files: [file], width, ...more }, []);

  it('is as wide as you made it, within limits and the board', () => {
    expect(noteWidth(image(null), 1000)).toBe(190);
    expect(noteWidth(image(400), 1000)).toBe(400);
    expect(noteWidth(image(5000), 1000)).toBe(640);
    expect(noteWidth(image(400), 300)).toBe(300);
    expect(noteWidth(image(120), 1000)).toBe(120);
    // Room for its date and buttons.
    expect(noteWidth(image(120, { asNote: true }), 1000)).toBe(190);
    // Nothing to see larger.
    expect(noteWidth({ ...image(400), files: [{ ...file, picture: null }] }, 1000)).toBe(190);
  });

  it('is as large as you made it without a picture too', () => {
    const plain = (width: number | null, height: number | null) => createTodo({ title: 'Call', width, height }, []);
    const size = (todo: Todo) => [noteWidth(todo, 1000), noteHeight(todo)];
    expect(size(plain(null, null))).toEqual([190, null]);
    expect(size(plain(400, 300))).toEqual([400, 300]);
    expect(size(plain(5000, 5000))).toEqual([640, 640]);
    expect(size(plain(10, 10))).toEqual([150, 90]);
    // As high as its picture makes it.
    expect(size({ ...image(400, { asNote: true }), height: 300 })).toEqual([400, null]);
    // From when it had a picture.
    expect(size(plain(400, null))).toEqual([190, null]);
  });

  it('keeps a width from storage, unless it is no width', () => {
    expect(sanitizeTodos([{ id: 'a', width: 300 }])[0].width).toBe(300);
    expect(sanitizeTodos([{ id: 'a', width: -3 }])[0].width).toBeNull();
    expect(sanitizeTodos([{ id: 'a', width: 'wide' }])[0].width).toBeNull();
    expect(sanitizeTodos([{ id: 'a', height: 300 }])[0].height).toBe(300);
    expect(sanitizeTodos([{ id: 'a', height: -3 }])[0].height).toBeNull();
  });

  it('gets the room it needs in rows', () => {
    const at = (left: number, width?: number) => ({ left, top: 24, height: 170, width });
    // Three fit in a row of this width, or a wide one and one more.
    const rows = tidy([at(0, 400), at(300), at(500), at(600, 400)], 700);
    expect(rows.map(({ left, top }) => [left, top])).toEqual([[24, 24], [452, 24], [24, 218], [238, 218]]);
  });

  it('is kept clear of by new notes, also with its right side', () => {
    expect(freeSpot([{ left: 24, top: 24, height: 170, width: 400 }], 900)).toEqual({ left: 452, top: 24 });
    // A wide one doesn't go where it would stick out.
    expect(freeSpot([{ left: 24, top: 24, height: 170 }], 500, 170, 400).top).toBeGreaterThan(190);
  });

  it('counts as covering what is under its right side', () => {
    const wide = { left: 0, top: 0, height: 170, width: 400 };
    expect(squeezed([wide, { left: 420, top: 0, height: 170 }], [wide, { left: 300, top: 0, height: 170 }])).toBe(true);
  });
});
