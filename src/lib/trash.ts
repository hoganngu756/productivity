import { mergeItems } from './backup';
import type { Synced } from './sync';

/** Something that can be restored for a while after it is deleted. It stays in its list, marked. */
export interface Deletable extends Synced {
  /** Epoch ms, or null while it isn't deleted. */
  deletedAt: number | null;
}

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_DELETED_MS = 30 * DAY;

export const isLive = (item: Deletable) => item.deletedAt === null;

const expires = (item: Deletable) => (item.deletedAt ?? Infinity) + KEEP_DELETED_MS;
export const daysLeft = (item: Deletable, now: number) => Math.max(1, Math.ceil((expires(item) - now) / DAY));

/** Without what was deleted too long ago. The same list when that is nothing. */
export const dropExpired = <T extends Deletable>(items: T[], now = Date.now()): T[] =>
  items.some((item) => expires(item) <= now) ? items.filter((item) => expires(item) > now) : items;

/** Adds a backup. What it holds comes back even if it was deleted here since. */
export function mergeLive<T extends Deletable>(mine: readonly T[], incoming: readonly T[]): T[] {
  const deleted = new Map(mine.filter((item) => !isLive(item)).map((item) => [item.id, item]));
  const revived = incoming.map((item) => {
    const old = deleted.get(item.id);
    deleted.delete(item.id);
    // Newer than the deletion, or other tabs would hold on to that.
    return old ? { ...item, updatedAt: Math.max(item.updatedAt, old.updatedAt + 1) } : item;
  });
  return [...mergeItems(mine.filter(isLive), revived).items, ...deleted.values()];
}
