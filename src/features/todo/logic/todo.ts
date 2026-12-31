import { sanitizeAttachments, stemOf, type Attachment } from '../../../lib/attachments';
import { newId } from '../../../lib/id';
import { moveInOrder } from '../../../lib/order';
import type { SearchEntry } from '../../../lib/search';
import { withEdit } from '../../../lib/sync';
import { isLive, type Deletable } from '../../../lib/trash';
import { addDays, dateOf, isDay, monthOf } from '../../../lib/day';
import { FIRST_BOARD, homeOf, type Board } from './board';
import { handOver } from './links';
import { sanitizeMarks, type TextMark } from './marks';
import { nextAfter, sanitizeRepeat, type Repeat } from '../../../lib/repeat';

export { addDays, dayName, dueLabel, isDay, monthOf, stepMonth } from '../../../lib/day';

export const COLORS = ['yellow', 'pink', 'blue', 'green', 'orange', 'purple'] as const;
export type Color = (typeof COLORS)[number];

/** A task: a note on the board, and a line in the list. */
export interface Todo extends Deletable {
  id: string;
  title: string;
  /** What is bold, italic or underlined in the title. */
  marks: TextMark[];
  /** The day it's planned for, as "2026-12-31". */
  due: string | null;
  /** When it comes back once it's finished. Only with a date. */
  repeat: Repeat | null;
  /** For a finished one that repeats: the task it came back as. */
  nextId: string | null;
  /** When it was finished, in epoch ms, or null while it isn't. */
  doneAt: number | null;
  /** May be one that no longer exists: see `homeOf`. */
  boardId: string;
  /** The list goes from low to high. */
  position: number;
  color: Color;
  files: Attachment[];
  /** On the board, a note even when it is no more than a file: see `isPinnedFile`. */
  asNote: boolean;
  /** The ids of notes that a string goes to. It is kept on the one it was started from, also while the other is gone: see `linksOn`. */
  links: string[];
  /** How wide you made it on the board, in pixels. Null means the usual size. */
  width: number | null;
  /** How high it is at least, for one without a picture. Null means the usual size, for its width too. */
  height: number | null;
  /** From 0, at the left of the board, to 1, where a note of the usual size is at the right of the window, so that it's in view in any window. More for one further on, which you scroll to. Null until it has a place. */
  x: number | null;
  /** Pixels from the top of the board. */
  y: number | null;
  /** Notes with a higher one lie on top. */
  z: number;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

const top = (values: number[]) => Math.max(0, ...values);

/** At the end of the list, and on top of the other notes. */
export function createTodo(fields: Partial<Todo>, todos: readonly Todo[], now = Date.now()): Todo {
  return {
    id: newId(),
    title: '',
    marks: [],
    due: null,
    repeat: null,
    nextId: null,
    doneAt: null,
    position: top(todos.map((t) => t.position)) + 1,
    color: 'yellow',
    files: [],
    asNote: false,
    links: [],
    boardId: FIRST_BOARD.id,
    width: null,
    height: null,
    x: null,
    y: null,
    z: top(todos.map((t) => t.z)) + 1,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
}

/** What is left to do, in the order of the list. `held` ones are in it although they're finished. */
export const openTodos = (todos: readonly Todo[], held: readonly string[] = []) =>
  todos
    .filter((t) => isLive(t) && (t.doneAt === null || held.includes(t.id)))
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
/** Those with a date first, the earliest at the top. The rest keep their order. */
export const byDate = (todos: readonly Todo[]) =>
  [...todos].sort((a, b) => (a.due === b.due ? 0 : a.due === null ? 1 : b.due === null ? -1 : a.due < b.due ? -1 : 1));

export const TODO_SORTS = { mine: 'My order', date: 'Date' } as const;
export type TodoSort = keyof typeof TODO_SORTS;

/** What is finished, the last one first. */
export const doneTodos = (todos: readonly Todo[]) =>
  todos.filter((t) => isLive(t) && t.doneAt !== null).sort((a, b) => b.doneAt! - a.doneAt!);

const anywhere = (_: Todo) => true;
/** Places count in the list of what is left to do on one board: those that `on` is true for. */
export function moveTodo(todos: readonly Todo[], from: number, to: number, on = anywhere): Todo[] {
  const changed = new Map(moveInOrder(openTodos(todos.filter(on)), from, to).map((t) => [t.id, t]));
  return todos.map((t) => changed.get(t.id) ?? t);
}
/** An empty task under the one with `id`, on the same board. */
export function insertAfter(todos: readonly Todo[], id: string, on = anywhere, fields: Partial<Todo> = {}): [added: Todo, todos: Todo[]] {
  const { color, boardId } = todos.find((t) => t.id === id) ?? {};
  const added = createTodo({ ...(color && { color, boardId }), ...fields }, todos);
  const all = [...todos, added];
  const from = openTodos(all.filter(on)).length - 1;
  const to = openTodos(todos.filter(on)).findIndex((t) => t.id === id) + 1;
  return [added, to > 0 && to < from ? moveTodo(all, from, to, on) : all];
}

/** What a copy of it has too. Its strings, its place and whether it's done are its own. */
export const copyOf = ({ title, marks, due, repeat, color, files, asNote, width, height }: Todo) => ({ title, marks, due, repeat, color, files, asNote, width, height });

/** Checks one off. If it repeats, the next one takes its place, on the first day for it that is still to come. */
export function finishTodo(todos: readonly Todo[], id: string, today: string, now = Date.now()): Todo[] {
  const todo = todos.find((t) => t.id === id);
  if (!todo || todo.doneAt !== null) return [...todos];
  const { repeat, due } = todo;
  const next = repeat && {
    ...todo,
    id: newId(),
    due: nextAfter(repeat, due && due > today ? due : today),
    createdAt: now,
    updatedAt: now,
  };
  const done = todos.map((t) => (t === todo ? withEdit(t, { doneAt: now, nextId: next?.id ?? null }, now) : t));
  return next ? [...handOver(done, id, next.id), next] : done;
}
/** Takes that back, along with the next one. If you've finished or changed that already, it stays, and this one no longer repeats. */
export function reopenTodo(todos: readonly Todo[], id: string): Todo[] {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return [...todos];
  const next = todos.find((t) => t.id === todo.nextId);
  const untouched = !next || (isLive(next) && next.doneAt === null && next.title === todo.title);
  const back = next && untouched ? handOver(todos, next.id, id) : todos;
  return back
    .filter((t) => t.id !== next?.id || !untouched)
    .map((t) => (t.id === id ? withEdit(t, { doneAt: null, nextId: null, ...(!untouched && { repeat: null }), ...(next && untouched && { links: next.links }) }) : t));
}

/** The size of a note, in pixels; one with a lot of text is higher. CSS has the same. */
export const NOTE = { width: 190, height: 170 };
/** How far to the right a note can be: this many times the width of the window. */
export const MAX_X = 20;
/** How far down you can drag one, in pixels. */
export const MAX_Y = 20_000;
const GAP = 24;
/** The least between a new note and the others, which are a little tilted. */
const SPACE = 16;

export interface Spot {
  left: number;
  top: number;
}
/** Of the usual width, unless it has another. */
type Placed = Spot & { height: number; width?: number };

/** A pinned picture can be small; a note needs room for its date and buttons. */
export function widthLimits(todo: Todo, board: number) {
  const min = isPinnedFile(todo) ? 100 : hasPicture(todo) ? NOTE.width : 150;
  return { min, max: Math.max(NOTE.width, Math.min(640, board)) };
}
export const HEIGHT_LIMITS = { min: 90, max: 640 };
const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n));
export const hasPicture = ({ files }: Todo) => files.some((file) => file.picture);
/** On a board of this width. */
export function noteWidth(todo: Todo, board: number): number {
  // One without a picture has both or none. A width alone is from a picture it no longer has.
  if (todo.width === null || (!hasPicture(todo) && todo.height === null)) return NOTE.width;
  return clamp(todo.width, widthLimits(todo, board));
}
/** The least height you gave it. With more text it's higher, and with a picture, that decides. */
export const noteHeight = (todo: Todo): number | null =>
  todo.height === null || hasPicture(todo) ? null : clamp(todo.height, HEIGHT_LIMITS);

const widthOf = ({ width = NOTE.width }: Placed) => width;
const columns = (width: number) => Math.max(1, Math.floor((width - GAP) / (NOTE.width + GAP)));
const columnLeft = (i: number) => GAP + i * (NOTE.width + GAP);

/** Whether notes cover each other clearly more in `now` than they did in `before`. Both hold the same notes, in the same order. */
export function squeezed(before: readonly Placed[], now: readonly Placed[]): boolean {
  const overlap = (a: Placed, b: Placed) =>
    a.top < b.top + b.height && b.top < a.top + a.height
      ? Math.max(0, Math.min(a.left + widthOf(a), b.left + widthOf(b)) - Math.max(a.left, b.left))
      : 0;
  return now.some((a, i) => now.slice(0, i).some((b, j) => overlap(a, b) - overlap(before[i], before[j]) > 16));
}

/** The highest place on a board of this width where a note has some space around it, no higher than `from`. */
export function freeSpot(taken: readonly Placed[], width: number, height = NOTE.height, own = NOTE.width, from = 0): Spot {
  const free = ({ left, top }: Spot) =>
    !taken.some(
      (t) =>
        t.left < left + own + SPACE && left < t.left + widthOf(t) + SPACE && t.top < top + height + SPACE && top < t.top + t.height + SPACE,
    );
  const first = Math.round(from) + GAP;
  const tops = [first, ...taken.map((t) => t.top + t.height + GAP).filter((top) => top > first)].sort((a, b) => a - b);
  for (const top of tops) {
    for (let i = 0; i < columns(width); i++) {
      const spot = { left: columnLeft(i), top };
      if (i > 0 && spot.left + own + GAP > width) break;
      if (free(spot)) return spot;
    }
  }
  // Not reached: under the lowest note there is always room.
  return { left: GAP, top: tops.at(-1)! };
}

/** About in the order you'd read them in: those that start at about the same height are in the same row. */
export function inRows<T extends Spot>(notes: readonly T[]): T[] {
  const row = (n: T) => Math.round(n.top / (NOTE.height / 2));
  return [...notes].sort((a, b) => row(a) - row(b) || a.left - b.left);
}

/** The notes in rows. */
export function tidy<T extends Placed>(notes: readonly T[], width: number): T[] {
  const order = inRows(notes);
  const perRow = columns(width);
  let y = GAP;
  let column = 0;
  let highest = 0;
  return order.map((note) => {
    // A wide one takes up several columns.
    const span = Math.min(perRow, Math.ceil((widthOf(note) + GAP) / (NOTE.width + GAP)));
    if (column + span > perRow) {
      y += highest + GAP;
      column = highest = 0;
    }
    const left = columnLeft(column);
    column += span;
    highest = Math.max(highest, note.height);
    return { ...note, left, top: y };
  });
}

/** The days of the weeks that a month is in, from Monday. */
export function monthDays(month: string): string[] {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let day = addDays(first, -((dateOf(first).getDay() + 6) % 7)); monthOf(day) <= month; day = addDays(day, 1)) {
    days.push(day);
  }
  while (days.length % 7) days.push(addDays(days.at(-1)!, 1));
  return days;
}
export const monthName = (month: string) => dateOf(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export const weekdayName = (day: string, weekday: 'short' | 'long') => dateOf(day).toLocaleDateString(undefined, { weekday });
/** What to call it in a sentence or a label. */
export const todoName = (todo: Todo) => todo.title.replace(/\s+/g, ' ').trim() || todo.files[0]?.name || 'Untitled';
/** Just a file, with nothing else to show for it. On the board it hangs there by itself, without a note around it. */
export const isPinnedFile = ({ title, due, files, asNote }: Todo) =>
  !asNote && due === null && files.length === 1 && title === stemOf(files[0].name);
/** Nothing was put in it. */
export const isBlank = (todo: Todo) => !todo.title.trim() && todo.files.length === 0;

/** What the app-wide search can find here. */
export const todoEntries = (todos: readonly Todo[], boards: readonly Board[] = [FIRST_BOARD]): SearchEntry[] =>
  todos
    .filter((t) => !isBlank(t))
    .map((todo) => ({
      key: `todo:${todo.id}`,
      title: todoName(todo),
      kind: 'Task',
      where: boards.length > 1 ? homeOf(todo, boards).name : undefined,
      href: `#/todo/${encodeURIComponent(todo.id)}`,
      texts: todo.files.map(({ name }) => ({ text: name })),
      updatedAt: todo.updatedAt,
    }));

const number = <T>(v: unknown, otherwise: T) => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);
const length = (v: unknown) => (typeof v === 'number' && v > 0 && Number.isFinite(v) ? v : null);

/** Drops anything in storage that isn't a task. */
export const sanitizeTodos = (raw: unknown): Todo[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string')
    .map((v) => {
      const [x, y] = [number(v.x, null), number(v.y, null)];
      const placed = x !== null && y !== null;
      const title = typeof v.title === 'string' ? v.title : '';
      const due = isDay(v.due) ? v.due : null;
      return {
        id: v.id,
        title,
        marks: sanitizeMarks(v.marks, title.length),
        due,
        repeat: due === null ? null : sanitizeRepeat(v.repeat),
        nextId: typeof v.nextId === 'string' ? v.nextId : null,
        doneAt: number(v.doneAt, null),
        position: number(v.position, 0),
        color: COLORS.find((c) => c === v.color) ?? 'yellow',
        files: sanitizeAttachments(v.files),
        asNote: v.asNote === true,
        links: Array.isArray(v.links) ? [...new Set(v.links)].filter((id): id is string => typeof id === 'string' && id !== v.id) : [],
        boardId: typeof v.boardId === 'string' ? v.boardId : FIRST_BOARD.id,
        width: length(v.width),
        height: length(v.height),
        x: placed ? Math.min(MAX_X, Math.max(0, x)) : null,
        y: placed ? Math.max(0, y) : null,
        z: number(v.z, 0),
        deletedAt: number(v.deletedAt, null),
        createdAt: number(v.createdAt, 0),
        updatedAt: number(v.updatedAt, 0),
      };
    });
