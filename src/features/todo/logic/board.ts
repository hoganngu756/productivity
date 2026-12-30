import { newId } from '../../../lib/id';
import { moveInOrder } from '../../../lib/order';
import { isLive, type Deletable } from '../../../lib/trash';
import type { Todo } from './todo';

/** Holds tasks. The board and the list show those of one, the calendar those of all. */
export interface Board extends Deletable {
  id: string;
  name: string;
  /** Listed from low to high. */
  position: number;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

/** Used while nothing is stored, and for tasks from before there were boards. The id is fixed so that two browser tabs, or a backup, never double it. */
export const FIRST_BOARD: Board = { id: 'board', name: 'My board', position: 0, deletedAt: null, createdAt: 0, updatedAt: 0 };

/** Goes after all of `boards`. */
export const createBoard = (name: string, boards: readonly Board[], now = Date.now()): Board => ({
  id: newId(),
  name,
  position: Math.max(-1, ...boards.map((b) => b.position)) + 1,
  deletedAt: null,
  createdAt: now,
  updatedAt: now,
});

export const sortBoards = (boards: readonly Board[]) =>
  [...boards].sort((a, b) => a.position - b.position || a.createdAt - b.createdAt || a.id.localeCompare(b.id));

/** `boards` with the one at place `from` moved to place `to`, counting in sorted order. */
export const moveBoard = (boards: readonly Board[], from: number, to: number): Board[] => moveInOrder(sortBoards(boards), from, to);

/** The board a task shows on: the oldest of `boards`, of which there is at least one, if its own is gone. */
export const homeOf = (todo: Pick<Todo, 'boardId'>, boards: readonly Board[]): Board =>
  boards.find((b) => b.id === todo.boardId) ?? boards.reduce((oldest, b) => (b.createdAt < oldest.createdAt ? b : oldest));

/** Whether a task was deleted because its board was, rather than on its own. */
export const deletedWith = (board: Board, todo: Todo) => todo.boardId === board.id && !isLive(todo) && todo.deletedAt === board.deletedAt;

const time = <T>(v: unknown, otherwise: T) => (typeof v === 'number' && Number.isFinite(v) ? v : otherwise);

/** Drops anything in storage that isn't a board. */
export const sanitizeBoards = (raw: unknown): Board[] =>
  (Array.isArray(raw) ? raw : [])
    .filter((v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string')
    .map((v) => ({
      id: v.id,
      name: (typeof v.name === 'string' && v.name.trim()) || 'Untitled',
      // The oldest first, for those from before they had an order.
      position: time(v.position, time(v.createdAt, 0)),
      deletedAt: time(v.deletedAt, null),
      createdAt: time(v.createdAt, 0),
      updatedAt: time(v.updatedAt, 0),
    }));

/** How small a board can be shown. */
export const ZOOMS: readonly number[] = [0.5, 0.6, 0.75, 0.9, 1];
/** Undefined at the last one. */
export const smaller = (zoom: number) => ZOOMS.filter((z) => z < zoom).at(-1);
export const larger = (zoom: number) => ZOOMS.find((z) => z > zoom);
