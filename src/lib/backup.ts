import type { Synced } from './sync';

export interface BackupFormat {
  kind: string;
  version: number;
  /** What to call it in messages, e.g. "a LeetCode backup". */
  label: string;
}

export function writeBackup({ kind, version }: BackupFormat, data: object, now = Date.now()): string {
  return JSON.stringify({ kind, version, exportedAt: new Date(now).toISOString(), ...data }, null, 2);
}

/** "leetcode-backup-2026-12-23.json", in local time. */
export function backupFileName(name: string, now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${name}-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

/** The lists named in `keys`, or why the file can't be used. */
export function parseBackup<K extends string>(
  text: string,
  format: BackupFormat,
  keys: readonly K[],
): { data: Record<K, unknown[]> } | { error: string } {
  const wrongFile = { error: `That file isn’t ${format.label}.` };
  let data: ({ kind?: unknown; version?: unknown } & Partial<Record<K, unknown>>) | null;
  try {
    data = JSON.parse(text);
  } catch {
    return wrongFile;
  }
  if (data?.kind !== format.kind || !keys.every((key) => Array.isArray(data[key]))) return wrongFile;
  if (typeof data.version !== 'number' || data.version > format.version) {
    return { error: 'That backup was made by a newer version of this app.' };
  }
  return { data: data as Record<K, unknown[]> };
}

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
