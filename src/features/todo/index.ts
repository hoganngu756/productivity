import { createListStore } from '../../lib/listStore';
import type { StorageAdapter } from '../../lib/storage';
import { sanitizeTodos } from './logic/todo';

// Public surface of the to-do list. Other parts of the app import from here only.
export { TodoFeature } from './components/TodoFeature';
export { useTodos, type TodoData, type TodosState } from './hooks/useTodos';
export { sanitizeTodos, todoEntries, type Todo } from './logic/todo';
export const createTodoStore = (storage: StorageAdapter) => createListStore(storage, 'todo.todos', sanitizeTodos);
