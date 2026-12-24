import { createContext } from 'react';
import type { RichDoc } from './richDoc';

/** What is kept per image. */
export interface ImageRecord {
  blob: Blob;
  /** Epoch ms when it was first found in no note. */
  unusedSince?: number;
}

/** Where images are kept, by id. Any call may reject. */
export interface ImageRecords {
  get(id: string): Promise<ImageRecord | undefined>;
  set(id: string, record: ImageRecord): Promise<void>;
  remove(id: string): Promise<void>;
  ids(): Promise<string[]>;
}

/** The images in notes. Documents only hold their ids, so the notes themselves stay small. */
export interface ImageStore {
  /** Undefined when it isn't here or can't be read. */
  get(id: string): Promise<Blob | undefined>;
  /** False when it could not be stored. */
  put(id: string, blob: Blob): Promise<boolean>;
  /** Clears out images that no document has used for a while. `used` must name every one still in use. */
  sweep(used: ReadonlySet<string>, now?: number): Promise<void>;
}

/** Long enough for an undo in an open tab to still find its image. */
export const KEEP_UNUSED_MS = 7 * 24 * 60 * 60 * 1000;

export function createImageStore(records: ImageRecords): ImageStore {
  return {
    async get(id) {
      try {
        return (await records.get(id))?.blob;
      } catch {
        return undefined;
      }
    },
    async put(id, blob) {
      try {
        await records.set(id, { blob });
        return true;
      } catch {
        return false;
      }
    },
    async sweep(used, now = Date.now()) {
      try {
        for (const id of await records.ids()) {
          const record = await records.get(id);
          if (!record) continue;
          const { blob, unusedSince } = record;
          if (used.has(id)) {
            if (unusedSince !== undefined) await records.set(id, { blob });
          } else if (unusedSince === undefined) await records.set(id, { blob, unusedSince: now });
          else if (now - unusedSince > KEEP_UNUSED_MS) await records.remove(id);
        }
      } catch {
        // Only housekeeping: the next start tries again.
      }
    },
  };
}

/** Used by tests. */
export function createMemoryRecords(): ImageRecords {
  const data = new Map<string, ImageRecord>();
  return {
    get: async (id) => data.get(id),
    set: async (id, record) => void data.set(id, record),
    remove: async (id) => void data.delete(id),
    ids: async () => [...data.keys()],
  };
}

/** Kept in IndexedDB: localStorage only has room for about 5 MB of text. */
export function createIndexedDbRecords(name = 'productivity'): ImageRecords {
  const STORE = 'images';
  let opened: Promise<IDBDatabase> | undefined;
  const open = () =>
    (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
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

  async function run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = ask(transaction.objectStore(STORE));
      // Only a completed transaction is really stored; a full disk shows up as an abort.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  return {
    get: (id) => run<ImageRecord | undefined>('readonly', (store) => store.get(id)),
    set: async (id, record) => void (await run('readwrite', (store) => store.put(record, id))),
    remove: (id) => run('readwrite', (store) => store.delete(id)),
    ids: async () => (await run('readonly', (store) => store.getAllKeys())).map(String),
  };
}

export const ImagesContext = createContext<ImageStore>(createImageStore(createMemoryRecords()));

/** Ids of the images in a document. */
export function imagesIn(doc: RichDoc | null): string[] {
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return;
    const { type, attrs, content } = value as { type?: unknown; attrs?: { id?: unknown }; content?: unknown };
    if (type === 'picture' && typeof attrs?.id === 'string') found.add(attrs.id);
    if (Array.isArray(content)) content.forEach(visit);
  };
  visit(doc);
  return [...found];
}

/** Kinds that are stored. Not SVG, which can hold scripts: those are redrawn as one of these. */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'];
