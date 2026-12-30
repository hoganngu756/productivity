// Public surface of the notes section. Other parts of the app import from here only.
export { NotesFeature } from './components/NotesFeature';
export { useNotes, type NotesState } from './hooks/useNotes';
export { noteEntries } from './logic/search';
export { notePages, sanitizeNotes, sanitizeTopics, type Note, type Topic } from './logic/note';
export { SUBJECTS, sanitizeSubjects, subjectsIn, type Subject } from './logic/subject';
export { sanitizeTemplates, type Template } from './logic/template';
export { createNotesRepository, type NotesData, type NotesRepository } from './services/repository';
