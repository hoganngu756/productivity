import { withEdit } from '../../../lib/sync';
import type { Todo } from './todo';

/** The strings between these notes, each once. One to a note that isn't among them is left out. */
export function linksOn(todos: readonly Todo[]): [from: string, to: string][] {
  const here = new Set(todos.map((t) => t.id));
  const seen = new Set<string>();
  return todos.flatMap(({ id, links }) =>
    links.flatMap((to): [string, string][] => {
      const pair = [id, to].sort().join();
      if (!here.has(to) || seen.has(pair)) return [];
      seen.add(pair);
      return [[id, to]];
    }),
  );
}

/** The ids of the notes among these that this one is connected to. */
export const linkedTo = (todos: readonly Todo[], id: string): string[] =>
  linksOn(todos).flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

export function connect(todos: Todo[], a: string, b: string): Todo[] {
  if (a === b || !todos.some((t) => t.id === b) || linkedTo(todos, a).includes(b)) return todos;
  return todos.map((t) => (t.id === a ? withEdit(t, { links: [...t.links, b] }) : t));
}

/** Whichever of the two it was started from. */
export const disconnect = (todos: readonly Todo[], a: string, b: string): Todo[] =>
  todos.map((t) => {
    const other = t.id === a ? b : t.id === b ? a : null;
    return other !== null && t.links.includes(other) ? withEdit(t, { links: t.links.filter((id) => id !== other) }) : t;
  });

/** Strings that other notes have to `from` go to `to` instead. */
export const handOver = (todos: readonly Todo[], from: string, to: string): Todo[] =>
  todos.map((t) => (t.id !== to && t.links.includes(from) ? withEdit(t, { links: t.links.map((id) => (id === from ? to : id)) }) : t));
