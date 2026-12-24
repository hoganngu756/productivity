import { useMemo } from 'react';
import { formatEdited } from '../../../lib/edited';
import { useNow } from '../../../lib/useNow';
import { noteHref } from '../hooks/useNotesAddress';
import { filterNotes, noteTitle, type Note, type Topic } from '../logic/note';

interface Props {
  notes: Note[];
  topics: Topic[];
  /** Null for all notes, which then say their topic. */
  topicId: string | null;
  query: string;
  onQuery: (query: string) => void;
  /** Called as a note's link is followed. */
  onOpen: () => void;
}

export function NoteList({ notes, topics, topicId, query, onQuery, onOpen }: Props) {
  const now = useNow();
  const visible = useMemo(() => filterNotes(notes, topicId, query), [notes, topicId, query]);

  if (!query.trim() && visible.length === 0) {
    return (
      <div className="page__empty">
        <h2>No notes here yet</h2>
        <p>Write down one idea per note, so it’s easy to find and reread.</p>
      </div>
    );
  }
  return (
    <>
      <input
        type="search"
        aria-label="Search notes"
        placeholder="Search titles and text"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      {visible.length === 0 ? (
        <p className="page__empty">No notes match this search.</p>
      ) : (
        <ul className="note-list" aria-label="Notes">
          {visible.map((n) => (
            <li key={n.id}>
              {/* Its click area covers the whole row. */}
              <a href={noteHref(n.id)} data-item={n.id} onClick={onOpen}>
                {noteTitle(n)}
              </a>
              {topicId === null && (
                <span className="note-list__topic">{topics.find((t) => t.id === n.topicId)?.name ?? 'No topic'}</span>
              )}
              <span className="note-list__edited">{formatEdited(n.updatedAt, Math.max(now, n.updatedAt))}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
