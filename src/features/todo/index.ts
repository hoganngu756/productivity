import { createListStore } from '../../lib/listStore';
import type { StorageAdapter } from '../../lib/storage';
import type { TodoViewStore } from './components/TodoFeature';
import { FIRST_BOARD, ZOOMS, sanitizeBoards } from './logic/board';
import { COLORS, sanitizeTodos } from './logic/todo';

// Public surface of the to-do list. Other parts of the app import from here only.
export { TodoFeature, type TodoView, type TodoViewStore } from './components/TodoFeature';
export { useTodos, type TodoData, type TodosState } from './hooks/useTodos';
export { FIRST_BOARD, sanitizeBoards, type Board } from './logic/board';
export { sanitizeTodos, todoEntries, type Todo } from './logic/todo';

const VIEW_KEY = 'todo.view';
/** From when there was one board. */
const WIDTH_KEY = 'todo.boardWidth';
const WIDTHS_KEY = 'todo.boardWidths';
const BOARD_KEY = 'todo.board';
const ALL_KEY = 'todo.allBoards';
const isWidth = (v: unknown): v is number => typeof v === 'number' && v > 0;
const ZOOM_KEY = 'todo.boardZoom';
const SORT_KEY = 'todo.sort';
const COLOR_KEY = 'todo.color';
const DRAFT_KEY = 'todo.draft';
/** How each view was left. */
export const loadTodoView = async (storage: StorageAdapter): Promise<TodoViewStore> => {
  const [view, width, widths, board, all, zooms, sort, color, draft] = await Promise.all([VIEW_KEY, WIDTH_KEY, WIDTHS_KEY, BOARD_KEY, ALL_KEY, ZOOM_KEY, SORT_KEY, COLOR_KEY, DRAFT_KEY].map((key) => storage.get<unknown>(key)));
  return {
    initial: view === 'list' || view === 'calendar' ? view : 'board',
    save: (next) => void storage.set(VIEW_KEY, next),
    widths:
      typeof widths === 'object' && widths !== null
        ? Object.fromEntries(Object.entries(widths).filter((entry): entry is [string, number] => isWidth(entry[1])))
        : isWidth(width)
          ? { [FIRST_BOARD.id]: width }
          : {},
    saveWidths: (next) => void storage.set(WIDTHS_KEY, next),
    board: typeof board === 'string' ? board : null,
    saveBoard: (next) => void storage.set(BOARD_KEY, next),
    zooms: Object.fromEntries(Object.entries(zooms ?? {}).filter((entry): entry is [string, number] => ZOOMS.includes(entry[1] as number))),
    saveZooms: (next) => void storage.set(ZOOM_KEY, next),
    all: all !== false,
    saveAll: (next) => void storage.set(ALL_KEY, next),
    sort: sort === 'date' ? 'date' : 'mine',
    saveSort: (next) => void storage.set(SORT_KEY, next),
    color: COLORS.find((c) => c === color) ?? null,
    saveColor: (next) => void storage.set(COLOR_KEY, next),
    draft: typeof draft === 'string' ? draft : '',
    saveDraft: (next) => void storage.set(DRAFT_KEY, next),
  };
};
export const createTodoStore = (storage: StorageAdapter) => createListStore(storage, 'todo.todos', sanitizeTodos);
export const createBoardStore = (storage: StorageAdapter) => createListStore(storage, 'todo.boards', sanitizeBoards);
