import { sanitizeEvents, type CalendarEvent } from '../features/events';
import { sanitizeProblems, type Problem } from '../features/leetcode';
import { sanitizeNotes, sanitizeTemplates, sanitizeTopics, type Note, type Template, type Topic } from '../features/notes';
import { sanitizeSessions, sanitizeSettings, type SessionRecord, type TimerSettings } from '../features/timer';
import { sanitizeBoards, sanitizeTodos, type Board, type Todo } from '../features/todo';
import { attachmentIds, isImage, isPdf } from '../lib/attachments';
import { fromBase64, toBase64 } from '../lib/base64';
import { imagesIn } from '../lib/images';

interface BackupData {
  topics: Topic[];
  notes: Note[];
  templates: Template[];
  problems: Problem[];
  todos: Todo[];
  /** None in files from before there were several. */
  boards: Board[];
  events: CalendarEvent[];
  sessions: SessionRecord[];
  /** Null in files from before the timer was backed up. */
  settings: TimerSettings | null;
}

const KIND = 'productivity.backup';
/** The newest version of each kind of file; version 2 of a backup added templates, version 3 callouts and pinned notes, version 4 diagrams, version 5 tasks, version 6 events, version 7 files attached to tasks, version 8 boards, version 9 strings between notes, version 10 events that repeat, and version 11 fonts in the text of notes. The other two are from when notes and LeetCode had their own backups. */
const VERSIONS: Record<string, number> = { [KIND]: 11, 'productivity.notes': 5, 'productivity.leetcode': 4 };
/** The lists a file of each kind must have. */
const LISTS: Record<string, string[]> = {
  [KIND]: ['topics', 'notes', 'problems', 'images'],
  'productivity.notes': ['topics', 'notes'],
  'productivity.leetcode': ['problems'],
};

/** Ids of all images and attached files in use. */
export const usedImages = ({ notes, templates, problems, events, todos }: Pick<BackupData, 'notes' | 'templates' | 'problems' | 'events' | 'todos'>) =>
  new Set([
    ...[...notes.map((n) => n.doc), ...templates.map((t) => t.doc), ...problems.map((p) => p.notesDoc), ...events.map((e) => e.notesDoc)].flatMap(imagesIn),
    ...todos.flatMap((t) => attachmentIds(t.files)),
  ]);

export async function writeBackup(data: BackupData, images: ReadonlyMap<string, Blob>, now = Date.now()): Promise<string> {
  const { topics, notes, templates, problems, todos, boards, events, sessions, settings } = data;
  type Stored = { id: string; type: string; data: string };
  const pictures: Stored[] = [];
  const files: Stored[] = [];
  for (const [id, blob] of images) (isImage(blob) ? pictures : files).push({ id, type: blob.type, data: await toBase64(blob) });
  return JSON.stringify({
    kind: KIND,
    version: VERSIONS[KIND],
    exportedAt: new Date(now).toISOString(),
    topics,
    notes,
    templates,
    problems,
    todos,
    boards,
    events,
    timer: { settings, sessions },
    images: pictures,
    files,
  });
}

/** What a backup file holds, or why it can't be used. `skipped` counts entries too damaged to read. */
export function readBackup(
  text: string,
): { data: BackupData; images: Map<string, Blob>; skipped: number } | { error: string } {
  const wrongFile = { error: 'That file isn’t a backup from this app.' };
  let raw: Record<string, unknown> | null;
  try {
    raw = JSON.parse(text);
  } catch {
    return wrongFile;
  }
  const kind = raw?.kind;
  if (!raw || typeof kind !== 'string' || !Object.hasOwn(VERSIONS, kind)) return wrongFile;
  if (typeof raw.version !== 'number' || raw.version > VERSIONS[kind]) {
    return { error: 'That backup was made by a newer version of this app.' };
  }
  if (!LISTS[kind].every((key) => Array.isArray(raw[key]))) return wrongFile;

  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const timer = (kind === KIND && raw.timer ? raw.timer : {}) as { settings?: unknown; sessions?: unknown };
  const data: BackupData = {
    topics: sanitizeTopics(list(raw.topics)),
    notes: sanitizeNotes(list(raw.notes)),
    templates: sanitizeTemplates(list(raw.templates)),
    problems: sanitizeProblems(list(raw.problems)),
    todos: sanitizeTodos(raw.todos),
    boards: sanitizeBoards(raw.boards),
    events: sanitizeEvents(raw.events),
    sessions: sanitizeSessions(timer.sessions),
    settings: timer.settings ? sanitizeSettings(timer.settings) : null,
  };
  const images = new Map<string, Blob>();
  for (const [i, entry] of [...list(raw.images), ...list(raw.files)].entries()) {
    const { id, type, data: base64 } = (entry ?? {}) as Record<string, unknown>;
    if (typeof id !== 'string' || typeof base64 !== 'string' || typeof type !== 'string') continue;
    // Attached files can be of any kind.
    if (i < list(raw.images).length && !isImage({ type })) continue;
    try {
      // Nothing that a browser would run.
      images.set(id, fromBase64(base64, isImage({ type }) || isPdf({ type }) ? type : 'application/octet-stream'));
    } catch {
      // Damaged, so it counts as skipped.
    }
  }
  const found = [raw.topics, raw.notes, raw.templates, raw.problems, raw.todos, raw.boards, raw.events, raw.images, raw.files, timer.sessions].reduce<number>((n, v) => n + list(v).length, 0);
  const read =
    data.topics.length + data.notes.length + data.templates.length + data.problems.length + data.todos.length + data.boards.length + data.events.length + data.sessions.length + images.size;
  return { data, images, skipped: found - read };
}
