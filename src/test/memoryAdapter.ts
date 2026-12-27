import type { StorageAdapter } from '../lib/storage';

/** Storage that is gone after the test. */
export function createMemoryAdapter(): StorageAdapter {
  const data = new Map<string, string>();
  return {
    async get<T>(key: string) {
      const raw = data.get(key);
      return raw == null ? undefined : (JSON.parse(raw) as T);
    },
    async set<T>(key: string, value: T) {
      data.set(key, JSON.stringify(value));
      return true;
    },
    async remove(key: string) {
      data.delete(key);
    },
    // Nothing else can reach this data.
    subscribe: () => () => {},
  };
}
