import type { StorageAdapter } from './storage';

/** One list in storage. */
export interface ListStore<T> {
  /** What is stored right now, or undefined when nothing readable is. */
  load(): Promise<T[] | undefined>;
  /** False when the list could not be stored. */
  save(items: T[]): Promise<boolean>;
  /** Calls back when another tab saves the list. Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
}

export function createListStore<T>(storage: StorageAdapter, key: string, sanitize: (raw: unknown) => T[]): ListStore<T> {
  return {
    async load() {
      const raw = await storage.get<unknown>(key);
      return Array.isArray(raw) ? sanitize(raw) : undefined;
    },
    save: (items) => storage.set(key, items),
    subscribe: (listener) => storage.subscribe(key, listener),
  };
}
