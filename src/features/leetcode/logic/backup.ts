import * as backup from '../../../lib/backup';
import { sanitizeProblems, type Problem } from './problem';

/** Version 2 added formatted notes. Version 1 files, with plain notes, still work. */
const FORMAT: backup.BackupFormat = { kind: 'productivity.leetcode', version: 2, label: 'a LeetCode backup' };

export const createBackup = (problems: readonly Problem[], now?: number) => backup.writeBackup(FORMAT, { problems }, now);
export const backupFileName = (now?: number) => backup.backupFileName('leetcode', now);

/** The problems in a backup file, or why it can't be used. `skipped` counts entries too damaged to read. */
export function readBackup(text: string): { problems: Problem[]; skipped: number } | { error: string } {
  const parsed = backup.parseBackup(text, FORMAT, ['problems']);
  if ('error' in parsed) return parsed;
  const problems = sanitizeProblems(parsed.data.problems);
  return { problems, skipped: parsed.data.problems.length - problems.length };
}

export function mergeBackup(current: readonly Problem[], incoming: readonly Problem[]) {
  const { items, ...counts } = backup.mergeItems(current, incoming);
  return { problems: items, ...counts };
}
