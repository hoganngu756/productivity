import type { Synced } from './sync';

/** "2026-12-23", in local time. */
export function dayStamp(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const backupFileName = () => `productivity-backup-${dayStamp()}.json`;

export interface MergedItems<T> {
  items: T[];
  added: number;
  /** Items you have, replaced by a more recently edited copy. */
  updated: number;
  unchanged: number;
}

/** Adds a backup to what's here. Nothing is removed, and the more recently edited copy of an item wins. */
export function mergeItems<T extends Synced>(current: readonly T[], incoming: readonly T[]): MergedItems<T> {
  const byId = new Map(current.map((item) => [item.id, item]));
  const result = { added: 0, updated: 0, unchanged: 0 };
  for (const item of incoming) {
    const mine = byId.get(item.id);
    if (mine && mine.updatedAt >= item.updatedAt) {
      result.unchanged += 1;
      continue;
    }
    result[mine ? 'updated' : 'added'] += 1;
    byId.set(item.id, item);
  }
  return { items: [...byId.values()], ...result };
}
