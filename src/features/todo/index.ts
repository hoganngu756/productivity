import { createListStore } from '../../lib/listStore';
import type { StorageAdapter } from '../../lib/storage';
import type { TodoViewStore } from './components/TodoFeature';
import { sanitizeTodos } from './logic/todo';

// Public surface of the to-do list. Other parts of the app import from here only.
export { TodoFeature, type TodoView, type TodoViewStore } from './components/TodoFeature';
export { useTodos, type TodoData, type TodosState } from './hooks/useTodos';
export { sanitizeTodos, todoEntries, type Todo } from './logic/todo';
const VIEW_KEY = 'todo.view';
/** Whether you last looked at the board or the list. */
export const loadTodoView = async (storage: StorageAdapter): Promise<TodoViewStore> => ({
  initial: (await storage.get<unknown>(VIEW_KEY)) === 'list' ? 'list' : 'board',
  save: (view) => void storage.set(VIEW_KEY, view),
});
export const createTodoStore = (storage: StorageAdapter) => createListStore(storage, 'todo.todos', sanitizeTodos);
