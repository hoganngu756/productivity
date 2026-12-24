import { createListStore, type ListStore } from '../../../lib/listStore';
import type { StorageAdapter } from '../../../lib/storage';
import { STARTER_TEMPLATES, sanitizeTemplates, type Template } from '../logic/template';
import { STARTER_TOPICS, sanitizeNotes, sanitizeTopics, type Note, type Topic } from '../logic/note';

export interface NotesData {
  topics: Topic[];
  notes: Note[];
  templates: Template[];
}

export interface NotesRepository {
  load(): Promise<NotesData>;
  topics: ListStore<Topic>;
  notes: ListStore<Note>;
  templates: ListStore<Template>;
}

export function createNotesRepository(storage: StorageAdapter): NotesRepository {
  const topics = createListStore(storage, 'notes.topics', sanitizeTopics);
  const notes = createListStore(storage, 'notes.notes', sanitizeNotes);
  const templates = createListStore(storage, 'notes.templates', sanitizeTemplates);
  return {
    async load() {
      const [savedTopics, savedNotes, savedTemplates] = await Promise.all([topics.load(), notes.load(), templates.load()]);
      return {
        topics: savedTopics ?? STARTER_TOPICS,
        notes: savedNotes ?? [],
        templates: savedTemplates ?? STARTER_TEMPLATES,
      };
    },
    topics,
    notes,
    templates,
  };
}
