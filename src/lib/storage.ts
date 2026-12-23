/**
 * Persistence boundary for the whole app.
 *
 * Features never touch localStorage directly; they get a StorageAdapter.
 * The interface is async so a SQLite- or server-backed adapter can be
 * dropped in later without changing any callers.
 */
export interface StorageAdapter {
  get<T>(key: string): Promise<T | undefined>;
  /** False when the value could not be stored, e.g. storage is full or blocked. Never rejects. */
  set<T>(key: string, value: T): Promise<boolean>;
  remove(key: string): Promise<void>;
  /** Calls back when another tab changes the key. Returns a function that stops it. */
  subscribe(key: string, onChange: () => void): () => void;
}

export function createLocalStorageAdapter(prefix = 'productivity:'): StorageAdapter {
  return {
    async get<T>(key: string) {
      try {
        const raw = window.localStorage.getItem(prefix + key);
        return raw == null ? undefined : (JSON.parse(raw) as T);
      } catch {
        return undefined;
      }
    },
    async set<T>(key: string, value: T) {
      try {
        window.localStorage.setItem(prefix + key, JSON.stringify(value));
        return true;
      } catch {
        // Storage full or blocked (e.g. private mode): keep running in memory.
        return false;
      }
    },
    async remove(key: string) {
      try {
        window.localStorage.removeItem(prefix + key);
      } catch {
        // Ignore, same as set().
      }
    },
    subscribe(key: string, onChange: () => void) {
      // Browsers only send this to the other tabs. A null key means everything was cleared.
      const onStorage = (e: StorageEvent) => {
        if (e.key === null || e.key === prefix + key) onChange();
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    },
  };
}

/** In-memory adapter, used by tests. */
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

export const storage: StorageAdapter = createLocalStorageAdapter();
