import { dayStamp } from '../../../lib/backup';
import { newId } from '../../../lib/id';
import { moveInOrder } from '../../../lib/order';
import type { SearchEntry } from '../../../lib/search';
import { isLive, type Deletable } from '../../../lib/trash';

export interface Todo extends Deletable {
  id: string;
  title: string;
  /** A day, as "2026-12-31". */
  due: string | null;
  /** When it was finished, in epoch ms, or null while it isn't. */
  doneAt: number | null;
  /** Listed lowest first. */
  position: number;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

/** Goes above all of `todos`. */
export const createTodo = (title: string, todos: readonly Todo[], now = Date.now()): Todo => ({
  id: newId(),
  title,
  due: null,
  doneAt: null,
  position: Math.min(1, ...todos.map((t) => t.position)) - 1,
  deletedAt: null,
  createdAt: now,
  updatedAt: now,
});

const isOpen = (t: Todo) => isLive(t) && t.doneAt === null;
/** What is left to do, in your order. */
export const openTodos = (todos: readonly Todo[]) =>
  todos.filter(isOpen).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
/** What is finished, the last one first. */
export const doneTodos = (todos: readonly Todo[]) =>
  todos.filter((t) => isLive(t) && t.doneAt !== null).sort((a, b) => b.doneAt! - a.doneAt!);

/** Places count in the list of what is left to do. */
export const moveTodo = (todos: readonly Todo[], from: number, to: number): Todo[] => [
  ...moveInOrder(openTodos(todos), from, to),
  ...todos.filter((t) => !isOpen(t)),
];

/** Noon, so that no change of the clocks moves it to another day. */
const dateOf = (day: string) => new Date(`${day}T12:00:00`);
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(v) && !Number.isNaN(+dateOf(v)) && dayStamp(+dateOf(v)) === v;

export function dueLabel(due: string, today: string): { text: string; overdue: boolean } {
  const date = dateOf(due);
  const days = Math.round((+date - +dateOf(today)) / (24 * 60 * 60 * 1000));
  const near: Record<string, string> = { '-1': 'Yesterday', 0: 'Today', 1: 'Tomorrow' };
  const year = due.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric';
  return {
    text: near[days] ?? date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year }),
    overdue: days < 0,
  };
}

/** What the app-wide search can find here. */
export const todoEntries = (todos: readonly Todo[]): SearchEntry[] =>
  todos.map(({ id, title, updatedAt }) => ({
    key: `todo:${id}`,
    title,
    kind: 'Task',
    href: `#/todo/${encodeURIComponent(id)}`,
    texts: [],
    updatedAt,
  }));

const number = <T>(v: unknown, otherwise: T) => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);

/** Drops anything in storage that isn't a task. */
export const sanitizeTodos = (raw: unknown): Todo[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string')
    .map((v) => ({
      id: v.id,
      title: typeof v.title === 'string' ? v.title : '',
      due: isDay(v.due) ? v.due : null,
      doneAt: number(v.doneAt, null),
      position: number(v.position, 0),
      deletedAt: number(v.deletedAt, null),
      createdAt: number(v.createdAt, 0),
      updatedAt: number(v.updatedAt, 0),
    }));
