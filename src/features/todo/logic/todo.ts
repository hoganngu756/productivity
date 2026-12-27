import { dayStamp } from '../../../lib/backup';
import { newId } from '../../../lib/id';
import { moveInOrder } from '../../../lib/order';
import type { SearchEntry } from '../../../lib/search';
import { isLive, type Deletable } from '../../../lib/trash';

export const COLORS = ['yellow', 'pink', 'blue', 'green', 'orange', 'purple'] as const;
export type Color = (typeof COLORS)[number];

/** A task: a note on the board, and a line in the list. */
export interface Todo extends Deletable {
  id: string;
  title: string;
  /** The day it's planned for, as "2026-12-31". */
  due: string | null;
  /** When it was finished, in epoch ms, or null while it isn't. */
  doneAt: number | null;
  /** The list goes from low to high. */
  position: number;
  color: Color;
  /** From 0, at the left of the board, to 1, at the right, so that it's in view in any window. Null until it has a place. */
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
    due: null,
    doneAt: null,
    position: top(todos.map((t) => t.position)) + 1,
    color: 'yellow',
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

/** Places count in the list of what is left to do. */
export function moveTodo(todos: readonly Todo[], from: number, to: number): Todo[] {
  const changed = new Map(moveInOrder(openTodos(todos), from, to).map((t) => [t.id, t]));
  return todos.map((t) => changed.get(t.id) ?? t);
}
/** An empty task under the one with `id`. */
export function insertAfter(todos: readonly Todo[], id: string): [added: Todo, todos: Todo[]] {
  const added = createTodo({ color: todos.find((t) => t.id === id)?.color }, todos);
  const all = [...todos, added];
  const from = openTodos(all).length - 1;
  const to = openTodos(todos).findIndex((t) => t.id === id) + 1;
  return [added, to > 0 && to < from ? moveTodo(all, from, to) : all];
}

/** The size of a note, in pixels; one with a lot of text is higher. CSS has the same. */
export const NOTE = { width: 190, height: 170 };
const GAP = 24;

export interface Spot {
  left: number;
  top: number;
}
type Placed = Spot & { height: number };

const columns = (width: number) => Math.max(1, Math.floor((width - GAP) / (NOTE.width + GAP)));
const columnLeft = (i: number) => GAP + i * (NOTE.width + GAP);

/** Whether notes cover each other clearly more in `now` than they did in `before`. Both hold the same notes, in the same order. */
export function squeezed(before: readonly Placed[], now: readonly Placed[]): boolean {
  const overlap = (a: Placed, b: Placed) =>
    a.top < b.top + b.height && b.top < a.top + a.height ? Math.max(0, NOTE.width - Math.abs(a.left - b.left)) : 0;
  return now.some((a, i) => now.slice(0, i).some((b, j) => overlap(a, b) - overlap(before[i], before[j]) > 16));
}

/** The first place on a board of this width where a note covers no other. */
export function freeSpot(taken: readonly Placed[], width: number, height = NOTE.height): Spot {
  for (let row = 0; ; row++) {
    for (let i = 0; i < columns(width); i++) {
      const spot = { left: columnLeft(i), top: GAP + row * (NOTE.height + GAP) };
      const covers = (t: Placed) =>
        Math.abs(t.left - spot.left) < NOTE.width && t.top < spot.top + height && spot.top < t.top + t.height;
      if (!taken.some(covers)) return spot;
    }
  }
}

/** The notes in rows, about in the order you'd read them in. */
export function tidy<T extends Placed>(notes: readonly T[], width: number): T[] {
  // Notes that start at about the same height are in the same row.
  const row = (n: T) => Math.round(n.top / (NOTE.height / 2));
  const order = [...notes].sort((a, b) => row(a) - row(b) || a.left - b.left);
  const perRow = columns(width);
  let y = GAP;
  return order.map((note, i) => {
    const start = i - (i % perRow);
    if (i > 0 && i === start) y += Math.max(...order.slice(i - perRow, i).map((n) => n.height)) + GAP;
    return { ...note, left: columnLeft(i % perRow), top: y };
  });
}

/** Noon, so that no change of the clocks moves it to another day. */
const dateOf = (day: string) => new Date(`${day}T12:00:00`);
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(v) && !Number.isNaN(+dateOf(v)) && dayStamp(+dateOf(v)) === v;

export function addDays(day: string, days: number): string {
  const date = dateOf(day);
  date.setDate(date.getDate() + days);
  return dayStamp(+date);
}

/** `overdue` says so, and leaves out the day of the week to make room for it. */
export function dueLabel(due: string, today: string, overdue = false): string {
  const near = { [addDays(today, -1)]: overdue ? 'yesterday' : 'Yesterday', [today]: 'Today', [addDays(today, 1)]: 'Tomorrow' };
  const year = due.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  const weekday = overdue ? undefined : 'short';
  const day = near[due] ?? dateOf(due).toLocaleDateString(undefined, { weekday, month: 'short', day: 'numeric', year });
  return overdue ? `Overdue, ${day}` : day;
}

/** What to call it in a sentence or a label. */
export const todoName = (todo: Todo) => todo.title.replace(/\s+/g, ' ').trim() || 'Untitled';

/** What the app-wide search can find here. */
export const todoEntries = (todos: readonly Todo[]): SearchEntry[] =>
  todos
    .filter((t) => t.title.trim())
    .map((todo) => ({
      key: `todo:${todo.id}`,
      title: todoName(todo),
      kind: 'Task',
      href: `#/todo/${encodeURIComponent(todo.id)}`,
      texts: [],
      updatedAt: todo.updatedAt,
    }));

const number = <T>(v: unknown, otherwise: T) => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);

/** Drops anything in storage that isn't a task. */
export const sanitizeTodos = (raw: unknown): Todo[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string')
    .map((v) => {
      const [x, y] = [number(v.x, null), number(v.y, null)];
      const placed = x !== null && y !== null;
      return {
        id: v.id,
        title: typeof v.title === 'string' ? v.title : '',
        due: isDay(v.due) ? v.due : null,
        doneAt: number(v.doneAt, null),
        position: number(v.position, 0),
        color: COLORS.find((c) => c === v.color) ?? 'yellow',
        x: placed ? Math.min(1, Math.max(0, x)) : null,
        y: placed ? Math.max(0, y) : null,
        z: number(v.z, 0),
        deletedAt: number(v.deletedAt, null),
        createdAt: number(v.createdAt, 0),
        updatedAt: number(v.updatedAt, 0),
      };
    });
