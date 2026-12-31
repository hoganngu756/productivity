import { useCallback, useEffect, useMemo } from 'react';
import type { Attachment } from '../../../lib/attachments';
import type { ListStore } from '../../../lib/listStore';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
import { useSyncedList } from '../../../lib/useSyncedList';
import { FIRST_BOARD, createBoard, deletedWith, homeOf, moveBoard, sortBoards, type Board } from '../logic/board';
import { connect, disconnect } from '../logic/links';
import { createTodo, finishTodo, insertAfter, isBlank, moveTodo, reopenTodo, type Color, type Todo } from '../logic/todo';

export interface TodoData {
  initial: Todo[];
  store: ListStore<Todo>;
  /** Without them there is the first one, which isn't kept. */
  boards?: { initial: Board[]; store: ListStore<Board> };
}
const ONE_BOARD: NonNullable<TodoData['boards']> = {
  initial: [FIRST_BOARD],
  store: { load: async () => undefined, save: async () => true, subscribe: () => () => {} },
};
/** Never empty. */
const liveBoards = (all: readonly Board[]) => {
  const live = sortBoards(all.filter(isLive));
  return live.length > 0 ? live : [FIRST_BOARD];
};
export type TodoPatch = Partial<Pick<Todo, 'title' | 'marks' | 'due' | 'repeat' | 'color' | 'asNote' | 'boardId' | 'width' | 'height' | 'x' | 'y' | 'z'>>;
/** Where a note is on the board. */
export type NotePlace = Pick<Todo, 'id' | 'x' | 'y'> & Partial<Pick<Todo, 'z'>>;

/** The tasks and their boards, kept in storage and in step with other tabs. */
export function useTodos({ initial, store, boards: boardData = ONE_BOARD }: TodoData) {
  const { items, latest: latestAll, change, saveFailed: tasksFailed, retrySave: retryTasks } = useSyncedList(initial, store);
  const { items: boardItems, latest: latestBoards, change: changeBoards, saveFailed: boardsFailed, retrySave: retryBoards } = useSyncedList(boardData.initial, boardData.store);

  const actions = useMemo(() => {
    const edit = (ids: readonly string[], patch: Partial<Todo>) =>
      change((todos) => todos.map((t) => (ids.includes(t.id) ? withEdit(t, patch) : t)));
    /** Whether a task shows on this board. Null is for all boards. */
    const on = (boardId: string | null) => {
      if (boardId === null) return () => true;
      const boards = liveBoards(latestBoards());
      return (todo: Todo) => homeOf(todo, boards).id === boardId;
    };
    const editBoard = (id: string, patch: Partial<Board>) => changeBoards((all) => all.map((b) => (b.id === id ? withEdit(b, patch) : b)));
    return {
      add(fields: Partial<Omit<Todo, 'id'>>): Todo {
        const todo = createTodo(fields, latestAll());
        change((todos) => [...todos, todo]);
        return todo;
      },
      /** On the same board. Null when the list has all boards. */
      addAfter(id: string, boardId: string | null, fields?: Partial<Omit<Todo, 'id'>>): Todo {
        const [added, all] = insertAfter(latestAll(), id, on(boardId), fields);
        change(() => all);
        return added;
      },
      update: (id: string, patch: TodoPatch) => edit([id], patch),
      recolor: (ids: readonly string[], color: Color) => edit(ids, { color }),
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
        const byId = new Map(places.map(({ id, ...place }) => [id, place]));
        change((todos) => todos.map((t) => (byId.has(t.id) ? withEdit(t, byId.get(t.id)!) : t)));
      },
      /** Places count in the list of what is left to do on this board. */
      move: (boardId: string | null, from: number, to: number) => change((todos) => moveTodo(todos, from, to, on(boardId))),
      /** With a string on the board. */
      connect: (a: string, b: string) => change((todos) => connect(todos, a, b)),
      disconnect: (a: string, b: string) => change((todos) => disconnect(todos, a, b)),
      remove: (ids: readonly string[]) => edit(ids, { deletedAt: Date.now() }),
      restore: (ids: readonly string[]) => edit(ids, { deletedAt: null }),
      /** Erases everything that was deleted. */
      emptyDeleted() {
        change((todos) => todos.filter(isLive));
        changeBoards((all) => all.filter(isLive));
      },
      addBoard(name: string): Board {
        const board = createBoard(name, latestBoards());
        changeBoards((all) => [...all, board]);
        return board;
      },
      renameBoard: (id: string, name: string) => editBoard(id, { name }),
      /** Places count in the order they are listed in. */
      moveBoard: (from: number, to: number) =>
        changeBoards((all) => [...moveBoard(all.filter(isLive), from, to), ...all.filter((b) => !isLive(b))]),
      /** The tasks that show on it go with it. */
      removeBoard(id: string) {
        // The same time for all of them, so that restoring the board finds its tasks.
        const deletedAt = Date.now();
        const isOn = on(id);
        change((todos) => todos.map((t) => (isLive(t) && isOn(t) ? withEdit(t, { deletedAt, boardId: id }) : t)));
        editBoard(id, { deletedAt });
      },
      /** With the tasks that were deleted with it. */
      restoreBoard(id: string) {
        const board = latestBoards().find((b) => b.id === id);
        if (!board || isLive(board)) return;
        change((todos) => todos.map((t) => (deletedWith(board, t) ? withEdit(t, { deletedAt: null }) : t)));
        editBoard(id, { deletedAt: null });
      },
      /** Adds those from a backup. */
      merge(todos: Todo[], boards: Board[]) {
        changeBoards((mine) => mergeLive(mine, boards));
        change((mine) => mergeLive(mine, todos));
      },
    };
  }, [change, latestAll, changeBoards, latestBoards]);

  // Deleted ones can be restored for a while.
  useEffect(() => {
    if (dropExpired(latestAll()) !== latestAll()) change((todos) => dropExpired(todos));
    if (dropExpired(latestBoards()) !== latestBoards()) changeBoards((all) => dropExpired(all));
  }, [latestAll, change, latestBoards, changeBoards]);

  /** All there is, with what was deleted. */
  const newest = useCallback(() => ({ todos: latestAll(), boards: latestBoards() }), [latestAll, latestBoards]);
  /** Changes a whole list. Null leaves it alone. */
  const rewrite = useCallback(
    (tasks: ((all: Todo[]) => Todo[]) | null, boards: ((all: Board[]) => Board[]) | null) => {
      if (boards) changeBoards(boards);
      if (tasks) change(tasks);
    },
    [change, changeBoards],
  );
  /** Without what was deleted. */
  const latest = useCallback(() => latestAll().filter(isLive), [latestAll]);
  const todos = useMemo(() => items.filter(isLive), [items]);
  /** Those that can still be restored. A task left without anything also ends up deleted, but is nothing to restore. */
  const deleted = useMemo(() => items.filter((t) => !isLive(t) && !isBlank(t)), [items]);
  const boards = useMemo(() => liveBoards(boardItems), [boardItems]);
  const deletedBoards = useMemo(() => boardItems.filter((b) => !isLive(b)), [boardItems]);
  const currentBoards = useCallback(() => liveBoards(latestBoards()), [latestBoards]);
  const saveFailed = tasksFailed || boardsFailed;
  const retrySave = useCallback(() => Promise.all([retryTasks(), retryBoards()]), [retryTasks, retryBoards]);
  return useMemo(
    () => ({ todos, deleted, all: items, latest, boards, deletedBoards, latestBoards: currentBoards, actions, newest, rewrite, saveFailed, retrySave }),
    [todos, deleted, items, latest, boards, deletedBoards, currentBoards, actions, newest, rewrite, saveFailed, retrySave],
  );
}

export type TodosState = ReturnType<typeof useTodos>;
