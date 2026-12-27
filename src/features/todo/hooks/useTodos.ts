import { useCallback, useEffect, useMemo } from 'react';
import type { ListStore } from '../../../lib/listStore';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
import { useSyncedList } from '../../../lib/useSyncedList';
import { createTodo, moveTodo, type Todo } from '../logic/todo';

export interface TodoData {
  initial: Todo[];
  store: ListStore<Todo>;
}

/** The to-do list, kept in storage and in step with other tabs. */
export function useTodos({ initial, store }: TodoData) {
  const { items, latest: latestAll, change, saveFailed, retrySave } = useSyncedList(initial, store);

  const actions = useMemo(() => {
    const edit = (ids: readonly string[], patch: Partial<Todo>) =>
      change((todos) => todos.map((t) => (ids.includes(t.id) ? withEdit(t, patch) : t)));
    return {
      add: (title: string) => change((todos) => [createTodo(title, todos), ...todos]),
      update: (id: string, patch: Partial<Pick<Todo, 'title' | 'due' | 'doneAt'>>) => edit([id], patch),
      /** Places count in the list of what is left to do. */
      move: (from: number, to: number) => change((todos) => moveTodo(todos, from, to)),
      remove: (ids: readonly string[]) => edit(ids, { deletedAt: Date.now() }),
      restore: (ids: readonly string[]) => edit(ids, { deletedAt: null }),
      /** Adds those from a backup. */
      merge: (todos: Todo[]) => change((mine) => mergeLive(mine, todos)),
    };
  }, [change]);

  // Deleted ones are kept for a while, so that other tabs hear of it.
  useEffect(() => {
    if (dropExpired(latestAll()) !== latestAll()) change((todos) => dropExpired(todos));
  }, [latestAll, change]);

  /** Without what was deleted. */
  const latest = useCallback(() => latestAll().filter(isLive), [latestAll]);
  const todos = useMemo(() => items.filter(isLive), [items]);
  return useMemo(
    () => ({ todos, all: items, latest, actions, saveFailed, retrySave }),
    [todos, items, latest, actions, saveFailed, retrySave],
  );
}

export type TodosState = ReturnType<typeof useTodos>;
