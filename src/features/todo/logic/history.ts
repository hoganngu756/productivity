import { withEdit } from '../../../lib/sync';
import { isLive } from '../../../lib/trash';
import type { CalendarEvent } from '../../events';
import type { Board } from './board';
import { isBlank, type Todo } from './todo';

/** Everything that can be undone here, including what was deleted. */
export interface Lists {
  todos: readonly Todo[];
  boards: readonly Board[];
  events: readonly CalendarEvent[];
}
type Item = Todo | Board | CalendarEvent;
export interface Change {
  list: keyof Lists;
  id: string;
  /** Undefined when it wasn't there. */
  before?: Item;
  after?: Item;
}
export const LISTS = ['todos', 'boards', 'events'] as const;

const keysOf = (item: Item) => Object.keys(item) as (keyof Item)[];
/** Also those that only one of them has, such as how an event repeats. */
const changedKeys = (a: Item, b: Item) => keysOf({ ...a, ...b }).filter((key) => key !== 'updatedAt' && JSON.stringify(a[key]) !== JSON.stringify(b[key]));
/** An empty note is nothing to bring back. */
const isNothing = ({ list }: Change, item: Item | undefined) => !item || (list === 'todos' && (!isLive(item) || isBlank(item as Todo)));

/** Without those that make no difference: which note is on top, and where in a list something is unless that was the point. */
const matters = (change: Change, moved: boolean) => {
  const { before, after } = change;
  if (isNothing(change, before) && isNothing(change, after)) return false;
  return !before || !after || changedKeys(before, after).some((key: string) => key !== 'z' && (moved || key !== 'position'));
};

export function diff(before: Lists, after: Lists, moved = false): Change[] {
  return LISTS.flatMap((list) => {
    if (before[list] === after[list]) return [];
    const [old, now] = [before, after].map((lists) => new Map((lists[list] as readonly Item[]).map((item) => [item.id, item])));
    return [...new Set([...old.keys(), ...now.keys()])]
      .map((id): Change => ({ list, id, before: old.get(id), after: now.get(id) }))
      .filter((change) => change.before !== change.after && matters(change, moved));
  });
}

/** Two after each other as one. */
export function join(first: readonly Change[], second: readonly Change[]): Change[] {
  const same = (a: Change) => (b: Change) => a.list === b.list && a.id === b.id;
  return [
    ...first.map((change) => ({ ...change, after: (second.find(same(change)) ?? change).after })),
    ...second.filter((change) => !first.some(same(change))),
  ].filter((change) => matters(change, true));
}

/** The task whose text is all that changed. */
export function typedIn(changes: readonly Change[]): string | null {
  const [change] = changes;
  if (changes.length !== 1 || change.list !== 'todos' || !change.before || !change.after) return null;
  return changedKeys(change.before, change.after).every((key: string) => key === 'title' || key === 'marks') ? change.id : null;
}

/** The other way around. */
export const reverse = (changes: readonly Change[]): Change[] => changes.map(({ before, after, ...rest }) => ({ ...rest, before: after, after: before }));

/** Makes these changes to one of the lists. What else was changed about an item stays. */
export function apply<T extends Item>(items: readonly T[], list: keyof Lists, changes: readonly Change[]): T[] {
  const mine = new Map(changes.filter((change) => change.list === list).map((change) => [change.id, change]));
  /** The next one of a repeating task, which came by itself. */
  const isNext = ({ id, before }: Change) =>
    changes.some((c) => c.list === 'todos' && (c.before as Todo | undefined)?.nextId === id && (c.after as Todo | undefined)?.nextId !== id) && before !== undefined;
  const there = new Set(items.map((item) => item.id));
  const next = items.flatMap((item): T[] => {
    const change = mine.get(item.id);
    if (!change) return [item];
    const { before, after } = change;
    if (isNothing(change, after) && (!after || isLive(after))) {
      if (!after && isNext(change)) return [];
      // Kept with the deleted ones, so that nothing you wrote is lost.
      return [withEdit<Item>(item, { deletedAt: Date.now() }) as T];
    }
    const patch: Partial<Item> = Object.fromEntries(
      (before && !isNothing(change, before) ? changedKeys(before, after!) : keysOf(after!).filter((key) => key !== 'id' && key !== 'updatedAt')).map((key) => [key, after![key]]),
    );
    // It got a place on the board after that.
    if ('x' in patch && patch.x === null && isNothing(change, before)) {
      delete patch.x;
      delete (patch as Partial<Todo>).y;
    }
    return [withEdit<Item>(item, patch) as T];
  });
  const back = [...mine.values()].filter(({ id, after }) => after && !there.has(id)).map(({ after }) => withEdit(after!, {}) as T);
  return [...next, ...back];
}
