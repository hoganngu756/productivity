import * as backup from '../../../lib/backup';
import { sanitizeNotes, sanitizeTopics, type Note, type Topic } from './note';

/** Version 2 added formatted notes. Version 1 files, with notes in Markdown, still work. */
const FORMAT: backup.BackupFormat = { kind: 'productivity.notes', version: 2, label: 'a notes backup' };

export const createBackup = (topics: readonly Topic[], notes: readonly Note[]) =>
  backup.writeBackup(FORMAT, { topics, notes });
export const backupFileName = () => backup.backupFileName('notes');

/** What a backup file holds, or why it can't be used. `skipped` counts entries too damaged to read. */
export function readBackup(text: string): { topics: Topic[]; notes: Note[]; skipped: number } | { error: string } {
  const parsed = backup.parseBackup(text, FORMAT, ['topics', 'notes']);
  if ('error' in parsed) return parsed;
  const topics = sanitizeTopics(parsed.data.topics);
  const notes = sanitizeNotes(parsed.data.notes);
  return { topics, notes, skipped: parsed.data.topics.length + parsed.data.notes.length - topics.length - notes.length };
}
