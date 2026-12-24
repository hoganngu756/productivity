import { useMemo } from 'react';
import { withEdit } from '../../../lib/sync';
import { useSyncedList } from '../../../lib/useSyncedList';
import { createNote, createTopic, moveTopic, type Note, type Topic } from '../logic/note';
import type { NotesData, NotesRepository } from '../services/repository';

export interface UseNotesOptions {
  initial: NotesData;
  repository: NotesRepository;
}

/** Topics and notes, kept in storage and in step with other tabs. */
export function useNotes({ initial, repository }: UseNotesOptions) {
  const topicList = useSyncedList(initial.topics, repository.topics);
  const noteList = useSyncedList(initial.notes, repository.notes);
  const { change: changeTopics, latest: latestTopics } = topicList;
  const { change: changeNotes } = noteList;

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
        changeTopics((topics) => moveTopic(topics, from, to));
      },
      /** Its notes go with it. */
      removeTopic(id: string) {
        changeNotes((notes) => notes.filter((n) => n.topicId !== id));
        changeTopics((topics) => topics.filter((t) => t.id !== id));
      },
      addNote(topicId: string): Note {
        const note = createNote(topicId);
        changeNotes((notes) => [note, ...notes]);
        return note;
      },
      updateNote(id: string, patch: Partial<Pick<Note, 'title' | 'body' | 'doc' | 'topicId'>>) {
        changeNotes((notes) => notes.map((n) => (n.id === id ? withEdit(n, patch) : n)));
      },
      removeNote(id: string) {
        changeNotes((notes) => notes.filter((n) => n.id !== id));
      },
      replaceAll(topics: Topic[], notes: Note[]) {
        changeTopics(() => topics);
        changeNotes(() => notes);
      },
    }),
    [changeTopics, latestTopics, changeNotes],
  );

  return {
    topics: topicList.items,
    notes: noteList.items,
    latest: () => ({ topics: topicList.latest(), notes: noteList.latest() }),
    actions,
    saveFailed: topicList.saveFailed || noteList.saveFailed,
    retrySave: () => Promise.all([topicList.retrySave(), noteList.retrySave()]),
  };
}
