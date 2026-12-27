import { newId } from '../../../lib/id';
import { moveInOrder } from '../../../lib/order';
import { linksIn, type Page } from '../../../lib/pages';
import { sanitizeDoc, type RichDoc } from '../../../lib/richDoc';
import { hasWords, searchWords } from '../../../lib/search';
import { isLive, type Deletable } from '../../../lib/trash';

export interface Topic extends Deletable {
  id: string;
  name: string;
  /** Topics are listed lowest first. Only the order matters, so a topic can move without touching the others. */
  position: number;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

export interface Note extends Deletable {
  id: string;
  /** May name a topic that no longer exists; the note is then only under "All notes". */
  topicId: string;
  title: string;
  /** Listed above the others. */
  pinned: boolean;
  /** The text without formatting, for search. In notes from before the rich text editor, Markdown. */
  body: string;
  /** The formatted text. Null in notes from before the rich text editor, until they are edited. */
  doc: RichDoc | null;
  createdAt: number;
  /** When its title or text last changed. This is the time you see. */
  editedAt: number;
  /** When anything about it last changed, such as its topic. This is what tabs and backups go by. */
  updatedAt: number;
}

/** Used while nothing is stored. The ids are fixed so that two browser tabs, or a backup, never double them. */
export const STARTER_TOPICS: Topic[] = [
  { id: 'leetcode', name: 'LeetCode', position: 0, deletedAt: null, createdAt: 0, updatedAt: 0 },
  { id: 'data-structures', name: 'Data structures', position: 1, deletedAt: null, createdAt: 0, updatedAt: 0 },
  { id: 'ai-assisted-coding', name: 'AI-assisted coding', position: 2, deletedAt: null, createdAt: 0, updatedAt: 0 },
  { id: 'system-design', name: 'System design', position: 3, deletedAt: null, createdAt: 0, updatedAt: 0 },
];

/** Goes after all of `topics`. */
export const createTopic = (name: string, topics: readonly Topic[], now = Date.now()): Topic => ({
  id: newId(),
  name,
  position: Math.max(-1, ...topics.map((t) => t.position)) + 1,
  deletedAt: null,
  createdAt: now,
  updatedAt: now,
});

export const createNote = (topicId: string, now = Date.now()): Note => ({
  id: newId(),
  topicId,
  title: '',
  pinned: false,
  body: '',
  doc: null,
  deletedAt: null,
  createdAt: now,
  editedAt: now,
  updatedAt: now,
});

const TITLE_LENGTH = 80;
/** A note's title, or else its first line, cut short. Empty when it has neither. */
function ownTitle({ title, body }: Note): string {
  if (title.trim()) return title.trim();
  // The marks at the start are from Markdown, in notes from before the rich text editor.
  const line = (body.match(/\S.*/)?.[0] ?? '').replace(/^(#+|[-*>]|\d+\.)\s+/, '').trim();
  return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH).trim()}…` : line;
}
export const noteTitle = (note: Note) => ownTitle(note) || 'Untitled';
/** What the rest of the app can link to. */
export const notePages = (notes: readonly Note[]): Page[] =>
  notes.filter(isLive).map((n) => ({ kind: 'note', id: n.id, title: ownTitle(n), links: linksIn(n.doc) }));

export const sortTopics = (topics: readonly Topic[]) =>
  [...topics].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

/** `topics` with the one at place `from` moved to place `to`, counting in sorted order. */
export const moveTopic = (topics: readonly Topic[], from: number, to: number): Topic[] =>
  moveInOrder(sortTopics(topics), from, to);

/** Whether a note was deleted because its topic was, rather than on its own. */
export const deletedWith = (topic: Topic, note: Note) =>
  note.topicId === topic.id && note.deletedAt !== null && note.deletedAt === topic.deletedAt;

/** Whether another topic already has this name, ignoring case. */
export const nameTaken = (topics: readonly Topic[], name: string, except?: string) =>
  topics.some((t) => t.id !== except && t.name.toLowerCase() === name.trim().toLowerCase());

export const NOTE_SORTS = { edited: 'Last edited', title: 'Title' } as const;
export type NoteSort = keyof typeof NOTE_SORTS;
export const sanitizeNoteSort = (v: unknown): NoteSort => (v === 'title' ? v : 'edited');

const byTitle = (a: Note, b: Note) =>
  noteTitle(a).localeCompare(noteTitle(b), undefined, { numeric: true, sensitivity: 'base' });

/** Finds every word in the title or text; pinned notes first and then the newest edit, or by title. A null topic means all of them. */
export function filterNotes(notes: readonly Note[], topicId: string | null, query: string, sort: NoteSort = 'edited'): Note[] {
  const words = searchWords(query);
  return notes
    .filter((n) => topicId === null || n.topicId === topicId)
    .filter((n) => hasWords([n.title, n.body], words))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (sort === 'title' && byTitle(a, b)) || b.editedAt - a.editedAt);
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** The entries that are objects with an id; anything else in storage is dropped. */
const entries = (raw: unknown) =>
  (Array.isArray(raw) ? raw : []).filter(
    (v): v is Record<string, unknown> & { id: string } => typeof v === 'object' && v !== null && typeof v.id === 'string',
  );
const times = (v: Record<string, unknown>) => ({
  deletedAt: typeof v.deletedAt === 'number' && Number.isFinite(v.deletedAt) ? v.deletedAt : null,
  createdAt: time(v.createdAt),
  updatedAt: time(v.updatedAt ?? v.createdAt),
});

export const sanitizeTopics = (raw: unknown): Topic[] =>
  entries(raw).map((v) => ({
    id: v.id,
    name: text(v.name).trim() || 'Untitled',
    // Topics saved before they could be moved were listed oldest first.
    position: typeof v.position === 'number' && Number.isFinite(v.position) ? v.position : time(v.createdAt),
    ...times(v),
  }));

export const sanitizeNotes = (raw: unknown): Note[] =>
  entries(raw).map((v) => ({
    id: v.id,
    topicId: text(v.topicId),
    title: text(v.title),
    pinned: v.pinned === true,
    body: text(v.body),
    doc: sanitizeDoc(v.doc),
    // Before, every change counted as an edit.
    editedAt: time(v.editedAt ?? v.updatedAt ?? v.createdAt),
    ...times(v),
  }));

/** Where a new note goes when no topic is open: with the note added last. `topics` are in display order. */
export function lastTopic(topics: readonly Topic[], notes: readonly Note[]): Topic | undefined {
  const [newest] = notes
    .filter((n) => topics.some((t) => t.id === n.topicId))
    .sort((a, b) => b.createdAt - a.createdAt);
  return topics.find((t) => t.id === newest?.topicId) ?? topics[0];
}
