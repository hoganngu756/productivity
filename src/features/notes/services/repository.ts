import { createListStore, type ListStore } from '../../../lib/listStore';
import type { StorageAdapter } from '../../../lib/storage';
import { STARTER_TOPICS, sanitizeNotes, sanitizeTopics, type Note, type Topic } from '../logic/note';

export interface NotesData {
  topics: Topic[];
  notes: Note[];
}

export interface NotesRepository {
  load(): Promise<NotesData>;
  topics: ListStore<Topic>;
  notes: ListStore<Note>;
}

export function createNotesRepository(storage: StorageAdapter): NotesRepository {
  const topics = createListStore(storage, 'notes.topics', sanitizeTopics);
  const notes = createListStore(storage, 'notes.notes', sanitizeNotes);
  return {
    async load() {
      const [savedTopics, savedNotes] = await Promise.all([topics.load(), notes.load()]);
      return { topics: savedTopics ?? STARTER_TOPICS, notes: savedNotes ?? [] };
    },
    topics,
    notes,
  };
}
