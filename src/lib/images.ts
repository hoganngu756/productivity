import { createContext } from 'react';
import { indexedDbRecords, memoryRecords, type Records } from './records';
import type { RichDoc } from './richDoc';

/** What is kept per image. */
export interface ImageRecord {
  blob: Blob;
  /** Epoch ms when it was first found in no note. */
  unusedSince?: number;
}

/** Where images are kept, by id. */
export type ImageRecords = Records<ImageRecord>;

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
export const createMemoryRecords = (): ImageRecords => memoryRecords();
/** localStorage only has room for about 5 MB of text. */
export const createIndexedDbRecords = (): ImageRecords => indexedDbRecords('productivity', 'images');

export const ImagesContext = createContext<ImageStore>(createImageStore(createMemoryRecords()));

/** Ids of the images in a document. */
export function imagesIn(doc: RichDoc | null): string[] {
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return;
    const { type, attrs, content } = value as { type?: unknown; attrs?: { id?: unknown }; content?: unknown };
    if ((type === 'picture' || type === 'diagram') && typeof attrs?.id === 'string') found.add(attrs.id);
    if (Array.isArray(content)) content.forEach(visit);
  };
  visit(doc);
  return [...found];
}

/** Kinds that are stored. Not SVG, which can hold scripts: those are redrawn as one of these. */
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'];
