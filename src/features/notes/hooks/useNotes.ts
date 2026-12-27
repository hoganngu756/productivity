import { useCallback, useEffect, useMemo } from 'react';
import { mergeItems } from '../../../lib/backup';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
import { useSyncedList } from '../../../lib/useSyncedList';
import { createNote, createTopic, deletedWith, moveTopic, type Note, type NoteSort, type Topic } from '../logic/note';
import { createTemplate, type Template } from '../logic/template';
import type { NotesData, NotesRepository } from '../services/repository';

export interface UseNotesOptions {
  initial: NotesData;
  repository: NotesRepository;
}

/** Topics and notes, kept in storage and in step with other tabs. */
export function useNotes({ initial, repository }: UseNotesOptions) {
  const topicList = useSyncedList(initial.topics, repository.topics);
  const noteList = useSyncedList(initial.notes, repository.notes);
  const templateList = useSyncedList(initial.templates, repository.templates);
  const { change: changeTemplates, latest: latestTemplates } = templateList;
  const { change: changeTopics, latest: latestTopics } = topicList;
  const { change: changeNotes, latest: latestNotes } = noteList;

  const actions = useMemo(
    () => ({
      addTopic(name: string): Topic {
        const topic = createTopic(name, latestTopics());
        changeTopics((topics) => [...topics, topic]);
        return topic;
      },
      renameTopic(id: string, name: string) {
        changeTopics((topics) => topics.map((t) => (t.id === id ? withEdit(t, { name }) : t)));
      },
      /** Places count in display order. */
      moveTopic(from: number, to: number) {
        changeTopics((topics) => [
          ...moveTopic(topics.filter(isLive), from, to),
          ...topics.filter((t) => !isLive(t)),
        ]);
      },
      /** Its notes go with it. Returns when, which `restoreTopic` needs to find them. */
      removeTopic(id: string): number {
        // The same time for all of them, so that restoring the topic finds its notes.
        const deletedAt = Date.now();
        changeNotes((notes) => notes.map((n) => (n.topicId === id && isLive(n) ? withEdit(n, { deletedAt }) : n)));
        changeTopics((topics) => topics.map((t) => (t.id === id ? withEdit(t, { deletedAt }) : t)));
        return deletedAt;
      },
      /** With the notes that were deleted with it. */
      restoreTopic(topic: Topic) {
        changeNotes((notes) => notes.map((n) => (deletedWith(topic, n) ? withEdit(n, { deletedAt: null }) : n)));
        changeTopics((topics) => topics.map((t) => (t.id === topic.id ? withEdit(t, { deletedAt: null }) : t)));
      },
      addNote(topicId: string): Note {
        const note = createNote(topicId);
        changeNotes((notes) => [note, ...notes]);
        return note;
      },
      updateNote(id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'doc' | 'topicId' | 'pinned'>>) {
        // Pinning or moving a note isn't writing in it.
        const written = 'title' in patch || 'body' in patch || 'doc' in patch;
        const change = written ? { ...patch, editedAt: Date.now() } : patch;
        changeNotes((notes) => notes.map((n) => (n.id === id ? withEdit(n, change) : n)));
      },
      removeNote(id: string) {
        changeNotes((notes) => notes.map((n) => (n.id === id ? withEdit(n, { deletedAt: Date.now() }) : n)));
      },
      restoreNote(id: string) {
        changeNotes((notes) => notes.map((n) => (n.id === id ? withEdit(n, { deletedAt: null }) : n)));
      },
      /** For good. */
      eraseNote(id: string) {
        changeNotes((notes) => notes.filter((n) => n.id !== id));
      },
      /** Erases everything that was deleted. */
      emptyDeleted() {
        changeNotes((notes) => notes.filter(isLive));
        changeTopics((topics) => topics.filter(isLive));
      },
      /** How lists of notes are sorted, for next time. */
      rememberSort: (sort: NoteSort) => void repository.saveSort(sort),
      addTemplate(fields?: Parameters<typeof createTemplate>[0]): Template {
        const template = createTemplate(fields);
        changeTemplates((templates) => [...templates, template]);
        return template;
      },
      updateTemplate(id: string, patch: Partial<Pick<Template, 'name' | 'topicId' | 'body' | 'doc'>>) {
        changeTemplates((templates) => templates.map((t) => (t.id === id ? withEdit(t, patch) : t)));
      },
      removeTemplate(id: string) {
        changeTemplates((templates) => templates.filter((t) => t.id !== id));
      },
      /** Puts back one that was just removed. */
      restoreTemplate(template: Template) {
        changeTemplates((templates) => [...templates.filter((t) => t.id !== template.id), withEdit(template, {})]);
      },
      /** Adds those from a backup. */
      merge(topics: Topic[], notes: Note[], templates: Template[]) {
        changeTopics((mine) => mergeLive(mine, topics));
        changeNotes((mine) => mergeLive(mine, notes));
        changeTemplates((mine) => mergeItems(mine, templates).items);
      },
    }),
    [repository, changeTopics, latestTopics, changeNotes, changeTemplates],
  );

  useEffect(() => {
    if (dropExpired(latestNotes()) !== latestNotes()) changeNotes((notes) => dropExpired(notes));
    if (dropExpired(latestTopics()) !== latestTopics()) changeTopics((topics) => dropExpired(topics));
  }, [latestNotes, changeNotes, latestTopics, changeTopics]);

  /** Without what was deleted. */
  const latest = useCallback(
    () => ({ topics: latestTopics().filter(isLive), notes: latestNotes().filter(isLive), templates: latestTemplates() }),
    [latestTopics, latestNotes, latestTemplates],
  );
  const topics = useMemo(() => topicList.items.filter(isLive), [topicList.items]);
  const notes = useMemo(() => noteList.items.filter(isLive), [noteList.items]);
  const deleted = useMemo(
    () => ({ topics: topicList.items.filter((t) => !isLive(t)), notes: noteList.items.filter((n) => !isLive(n)) }),
    [topicList.items, noteList.items],
  );
  const templates = templateList.items;
  const saveFailed = topicList.saveFailed || noteList.saveFailed || templateList.saveFailed;
  const { retrySave: retryTopics } = topicList;
  const { retrySave: retryNotes } = noteList;
  const { retrySave: retryTemplates } = templateList;
  const retrySave = useCallback(
    () => Promise.all([retryTopics(), retryNotes(), retryTemplates()]),
    [retryTopics, retryNotes, retryTemplates],
  );

  return useMemo(
    () => ({ topics, notes, deleted, templates, sort: initial.sort, latest, actions, saveFailed, retrySave }),
    [topics, notes, deleted, templates, latest, actions, saveFailed, retrySave],
  );
}

export type NotesState = ReturnType<typeof useNotes>;
