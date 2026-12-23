import { sanitizeProblems, type Problem } from './problem';

const KIND = 'productivity.leetcode';
const VERSION = 1;

export function createBackup(problems: readonly Problem[], now = Date.now()): string {
  return JSON.stringify({ kind: KIND, version: VERSION, exportedAt: new Date(now).toISOString(), problems }, null, 2);
}

/** "leetcode-backup-2026-12-23.json", in local time. */
export function backupFileName(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `leetcode-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

/** The problems in a backup file, or why it can't be used. `skipped` counts entries too damaged to read. */
export function readBackup(text: string): { problems: Problem[]; skipped: number } | { error: string } {
  let data: { kind?: unknown; version?: unknown; problems?: unknown } | null;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'That file isn’t a LeetCode backup.' };
  }
  if (data?.kind !== KIND || !Array.isArray(data.problems)) return { error: 'That file isn’t a LeetCode backup.' };
  if (typeof data.version !== 'number' || data.version > VERSION) {
    return { error: 'That backup was made by a newer version of this app.' };
  }
  const problems = sanitizeProblems(data.problems);
  return { problems, skipped: data.problems.length - problems.length };
}

export interface Merge {
  problems: Problem[];
  added: number;
  /** Problems you have, replaced by a more recently edited copy. */
  updated: number;
  unchanged: number;
}

/** Adds a backup to what's here. Nothing is removed, and the more recently edited copy of a problem wins. */
export function mergeBackup(current: readonly Problem[], incoming: readonly Problem[]): Merge {
  const byId = new Map(current.map((p) => [p.id, p]));
  const result = { added: 0, updated: 0, unchanged: 0 };
  for (const p of incoming) {
    const mine = byId.get(p.id);
    if (mine && mine.updatedAt >= p.updatedAt) {
      result.unchanged += 1;
      continue;
    }
    result[mine ? 'updated' : 'added'] += 1;
    byId.set(p.id, p);
  }
  return { problems: [...byId.values()], ...result };
}
