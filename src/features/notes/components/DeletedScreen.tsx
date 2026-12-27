import { BackLink } from '../../../components/BackLink';
import { DeletedList, type DeletedRow } from '../../../components/DeletedList';
import { topicHref } from '../hooks/useNotesAddress';
import { deletedWith, noteTitle, type Note, type Topic } from '../logic/note';

interface Props {
  /** Deleted ones only. */
  topics: Topic[];
  notes: Note[];
  /** Topics that are still there, to say where a note was. */
  liveTopics: Topic[];
  onRestoreTopic: (topic: Topic) => void;
  onRestoreNote: (note: Note) => void;
  onEmpty: () => void;
}

/** Notes and topics that can still be restored. Notes deleted with their topic are part of it. */
export function DeletedScreen({ topics, notes, liveTopics, onRestoreTopic, onRestoreNote, onEmpty }: Props) {
  const nameOf = (id: string) => [...liveTopics, ...topics].find((t) => t.id === id)?.name;
  const rows: DeletedRow[] = [
    ...topics.map((topic) => {
      const size = notes.filter((n) => deletedWith(topic, n)).length;
      return {
        item: topic,
        name: topic.name,
        detail: `Topic with ${size === 0 ? 'no notes' : `${size} ${size === 1 ? 'note' : 'notes'}`}`,
        text: '',
        restore: () => onRestoreTopic(topic),
      };
    }),
    ...notes
      .filter((n) => !topics.some((topic) => deletedWith(topic, n)))
      .map((note) => {
        const topic = nameOf(note.topicId);
        return {
          item: note,
          name: noteTitle(note),
          detail: topic ? `Note in ${topic}` : 'Note',
          // Without a title, the name is that line already.
          text: note.title.trim() ? note.body.split('\n')[0] : '',
          restore: () => onRestoreNote(note),
        };
      }),
  ];

  return (
    <>
      <BackLink href={topicHref(null)}>All notes</BackLink>
      <DeletedList rows={rows} what="Notes and topics" onEmpty={onEmpty} />
    </>
  );
}
