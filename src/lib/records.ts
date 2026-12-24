/** Anything kept by id. Any call may reject. */
export interface Records<T> {
  get(id: string): Promise<T | undefined>;
  set(id: string, record: T): Promise<void>;
  remove(id: string): Promise<void>;
  ids(): Promise<string[]>;
}

/** Used by tests. */
export function memoryRecords<T>(): Records<T> {
  const data = new Map<string, T>();
  return {
    get: async (id) => data.get(id),
    set: async (id, record) => void data.set(id, record),
    remove: async (id) => void data.delete(id),
    ids: async () => [...data.keys()],
  };
}

/** Kept in IndexedDB, which has room for more than text. */
export function indexedDbRecords<T>(name: string, storeName: string): Records<T> {
  let opened: Promise<IDBDatabase> | undefined;
  const open = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => (opened = undefined);
        // Lets another tab delete or upgrade it.
        db.onversionchange = () => {
          db.close();
          opened = undefined;
        };
        resolve(db);
      };
    }).catch((error: unknown) => {
      opened = undefined;
      throw error;
    }));

  async function run<R>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = ask(transaction.objectStore(storeName));
      // Only a completed transaction is really stored; a full disk shows up as an abort.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  return {
    get: (id) => run<T | undefined>('readonly', (store) => store.get(id)),
    set: async (id, record) => void (await run('readwrite', (store) => store.put(record, id))),
    remove: (id) => run('readwrite', (store) => store.delete(id)),
    ids: async () => (await run('readonly', (store) => store.getAllKeys())).map(String),
  };
}
