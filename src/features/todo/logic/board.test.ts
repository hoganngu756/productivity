import { expect, it } from 'vitest';
import { FIRST_BOARD, createBoard, homeOf, moveBoard, sanitizeBoards, sortBoards } from './board';
import { createTodo, insertAfter, moveTodo, openTodos, sanitizeTodos, todoEntries } from './todo';

const work = { ...FIRST_BOARD, id: 'work', name: 'Work', position: 5, createdAt: 5 };
const boards = [FIRST_BOARD, work];

it('puts tasks from before there were boards on the first one, unchanged', () => {
  const old = { id: 'a', title: 'Old', x: 0.4, y: 30, z: 2, position: 3, updatedAt: 9 };
  const [todo] = sanitizeTodos([old]);
  expect(todo).toMatchObject({ ...old, boardId: FIRST_BOARD.id });
  expect(homeOf(todo, boards)).toBe(FIRST_BOARD);
});

it('shows a task whose board is gone on the first one there is, so that it is never lost', () => {
  expect(homeOf(createTodo({ boardId: 'gone' }, []), [work])).toBe(work);
  // Whatever order they are in.
  expect(homeOf(createTodo({ boardId: 'gone' }, []), [work, FIRST_BOARD])).toBe(FIRST_BOARD);
});

it('lists a new board last, in your own order after that, and drops what is no board', () => {
  const added = createBoard('School', boards);
  expect(sortBoards([added, work, FIRST_BOARD]).map((b) => b.name)).toEqual(['My board', 'Work', 'School']);
  const moved = moveBoard([FIRST_BOARD, work, added], 2, 0);
  expect(sortBoards(moved).map((b) => b.name)).toEqual(['School', 'My board', 'Work']);
  // From before they had an order.
  const { position: _, ...old } = work;
  expect(sanitizeBoards([old])[0].position).toBe(work.createdAt);
  expect(sanitizeBoards([null, { name: 'no id' }, { id: 'x', name: ' ' }, work])).toEqual([{ ...FIRST_BOARD, id: 'x', name: 'Untitled' }, work]);
});

it('orders the tasks of one board without counting those of others', () => {
  const at = (id: string, position: number, boardId: string) => createTodo({ id, position, boardId, title: id }, []);
  const todos = [at('a', 0, 'work'), at('x', 1, FIRST_BOARD.id), at('b', 2, 'work'), at('y', 3, FIRST_BOARD.id), at('c', 4, 'work')];
  const ids = (all: typeof todos, board: string) => openTodos(all).filter((t) => t.boardId === board).map((t) => t.title);
  const onWork = (t: { boardId: string }) => t.boardId === 'work';
  const moved = moveTodo(todos, 2, 0, onWork);
  expect(ids(moved, 'work')).toEqual(['c', 'a', 'b']);
  expect(ids(moved, FIRST_BOARD.id)).toEqual(['x', 'y']);
  const [added, all] = insertAfter(todos, 'a', onWork);
  expect(added.boardId).toBe('work');
  expect(ids(all, 'work')).toEqual(['a', '', 'b', 'c']);
});

it('says in the search what board a task is on, once there are several', () => {
  const todo = createTodo({ title: 'Report', boardId: 'work' }, []);
  expect(todoEntries([todo], boards)[0].where).toBe('Work');
  expect(todoEntries([todo], [work])[0].where).toBeUndefined();
});
