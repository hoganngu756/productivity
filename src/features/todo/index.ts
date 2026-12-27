import { createListStore } from '../../lib/listStore';
import type { StorageAdapter } from '../../lib/storage';
import type { TodoViewStore } from './components/TodoFeature';
import { COLORS, sanitizeTodos } from './logic/todo';

// Public surface of the to-do list. Other parts of the app import from here only.
export { TodoFeature, type TodoView, type TodoViewStore } from './components/TodoFeature';
export { useTodos, type TodoData, type TodosState } from './hooks/useTodos';
export { sanitizeTodos, todoEntries, type Todo } from './logic/todo';

const VIEW_KEY = 'todo.view';
const WIDTH_KEY = 'todo.boardWidth';
const SORT_KEY = 'todo.sort';
const COLOR_KEY = 'todo.color';
/** How each view was left. */
export const loadTodoView = async (storage: StorageAdapter): Promise<TodoViewStore> => {
  const [view, width, sort, color] = await Promise.all([VIEW_KEY, WIDTH_KEY, SORT_KEY, COLOR_KEY].map((key) => storage.get<unknown>(key)));
  return {
    initial: view === 'list' || view === 'calendar' ? view : 'board',
    save: (next) => void storage.set(VIEW_KEY, next),
    width: typeof width === 'number' && width > 0 ? width : null,
    saveWidth: (next) => void storage.set(WIDTH_KEY, next),
    sort: sort === 'date' ? 'date' : 'mine',
    saveSort: (next) => void storage.set(SORT_KEY, next),
    color: COLORS.find((c) => c === color) ?? null,
    saveColor: (next) => void storage.set(COLOR_KEY, next),
  };
};
export const createTodoStore = (storage: StorageAdapter) => createListStore(storage, 'todo.todos', sanitizeTodos);
