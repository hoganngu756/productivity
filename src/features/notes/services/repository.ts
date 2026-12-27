import { createListStore, type ListStore } from '../../../lib/listStore';
import type { StorageAdapter } from '../../../lib/storage';
import { STARTER_TEMPLATES, sanitizeTemplates, type Template } from '../logic/template';
import { STARTER_TOPICS, sanitizeNoteSort, sanitizeNotes, sanitizeTopics, type Note, type NoteSort, type Topic } from '../logic/note';

export interface NotesData {
  topics: Topic[];
  notes: Note[];
  templates: Template[];
  /** How lists of notes are sorted. */
  sort: NoteSort;
}

export interface NotesRepository {
  load(): Promise<NotesData>;
  topics: ListStore<Topic>;
  notes: ListStore<Note>;
  templates: ListStore<Template>;
  saveSort(sort: NoteSort): Promise<boolean>;
}

const SORT = 'notes.sort';

export function createNotesRepository(storage: StorageAdapter): NotesRepository {
  const topics = createListStore(storage, 'notes.topics', sanitizeTopics);
  const notes = createListStore(storage, 'notes.notes', sanitizeNotes);
  const templates = createListStore(storage, 'notes.templates', sanitizeTemplates);
  return {
    async load() {
      const [savedTopics, savedNotes, savedTemplates, sort] = await Promise.all([
        topics.load(),
        notes.load(),
        templates.load(),
        storage.get<unknown>(SORT),
      ]);
      return {
        topics: savedTopics ?? STARTER_TOPICS,
        notes: savedNotes ?? [],
        templates: savedTemplates ?? STARTER_TEMPLATES,
        sort: sanitizeNoteSort(sort),
      };
    },
    topics,
    notes,
    templates,
    saveSort: (sort) => storage.set(SORT, sort),
  };
}
