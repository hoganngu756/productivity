import { useCallback, useEffect, useMemo } from 'react';
import type { Attachment } from '../../../lib/attachments';
import type { ListStore } from '../../../lib/listStore';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
import { useSyncedList } from '../../../lib/useSyncedList';
import { createTodo, finishTodo, insertAfter, isBlank, moveTodo, reopenTodo, type Todo } from '../logic/todo';

export interface TodoData {
  initial: Todo[];
  store: ListStore<Todo>;
}
export type TodoPatch = Partial<Pick<Todo, 'title' | 'marks' | 'due' | 'repeat' | 'color' | 'asNote' | 'width' | 'x' | 'y' | 'z'>>;
/** Where a note is on the board. */
export type NotePlace = Pick<Todo, 'id' | 'x' | 'y'>;

/** The tasks, kept in storage and in step with other tabs. */
export function useTodos({ initial, store }: TodoData) {
  const { items, latest: latestAll, change, saveFailed, retrySave } = useSyncedList(initial, store);

  const actions = useMemo(() => {
    const edit = (ids: readonly string[], patch: Partial<Todo>) =>
      change((todos) => todos.map((t) => (ids.includes(t.id) ? withEdit(t, patch) : t)));
    return {
      add(fields: Partial<Pick<Todo, 'title' | 'due' | 'color' | 'x' | 'y' | 'files'>>): Todo {
        const todo = createTodo(fields, latestAll());
        change((todos) => [...todos, todo]);
        return todo;
      },
      addAfter(id: string): Todo {
        const [added, all] = insertAfter(latestAll(), id);
        change(() => all);
        return added;
      },
      update: (id: string, patch: TodoPatch) => edit([id], patch),
      /** At the end, unless given a place. */
      attach: (id: string, files: readonly Attachment[], at = Infinity) =>
        change((todos) => todos.map((t) => (t.id === id ? withEdit(t, { files: [...t.files.slice(0, at), ...files, ...t.files.slice(at)] }) : t))),
      detach: (id: string, fileId: string) =>
        change((todos) => todos.map((t) => (t.id === id ? withEdit(t, { files: t.files.filter((f) => f.id !== fileId) }) : t))),
      finish(id: string, today: string): Todo | undefined {
        const all = finishTodo(latestAll(), id, today);
        change(() => all);
        const { nextId } = all.find((t) => t.id === id) ?? {};
        return all.find((t) => t.id === nextId);
      },
      reopen: (id: string) => change((todos) => reopenTodo(todos, id)),
      /** Puts several notes somewhere else on the board. */
      place(places: readonly NotePlace[]) {
        if (places.length === 0) return;
        const byId = new Map(places.map(({ id, x, y }) => [id, { x, y }]));
        change((todos) => todos.map((t) => (byId.has(t.id) ? withEdit(t, byId.get(t.id)!) : t)));
      },
      /** Places count in the list of what is left to do. */
      move: (from: number, to: number) => change((todos) => moveTodo(todos, from, to)),
      remove: (ids: readonly string[]) => edit(ids, { deletedAt: Date.now() }),
      restore: (ids: readonly string[]) => edit(ids, { deletedAt: null }),
      /** Erases everything that was deleted. */
      emptyDeleted: () => change((todos) => todos.filter(isLive)),
      /** Adds those from a backup. */
      merge: (todos: Todo[]) => change((mine) => mergeLive(mine, todos)),
    };
  }, [change, latestAll]);

  // Deleted ones can be restored for a while.
  useEffect(() => {
    if (dropExpired(latestAll()) !== latestAll()) change((todos) => dropExpired(todos));
  }, [latestAll, change]);

  /** Without what was deleted. */
  const latest = useCallback(() => latestAll().filter(isLive), [latestAll]);
  const todos = useMemo(() => items.filter(isLive), [items]);
  /** Those that can still be restored. A task left without anything also ends up deleted, but is nothing to restore. */
  const deleted = useMemo(() => items.filter((t) => !isLive(t) && !isBlank(t)), [items]);
  return useMemo(
    () => ({ todos, deleted, all: items, latest, actions, saveFailed, retrySave }),
    [todos, deleted, items, latest, actions, saveFailed, retrySave],
  );
}

export type TodosState = ReturnType<typeof useTodos>;
