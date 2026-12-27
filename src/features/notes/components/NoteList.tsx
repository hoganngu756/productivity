import { useMemo } from 'react';
import { Marked } from '../../../components/Marked';
import { Menu } from '../../../components/Menu';
import { formatEdited } from '../../../lib/edited';
import { requestJump } from '../../../lib/jump';
import { pageKey } from '../../../lib/pages';
import { matchIn, searchWords } from '../../../lib/search';
import { useNow } from '../../../lib/useNow';
import { noteHref } from '../hooks/useNotesAddress';
import { NOTE_SORTS, filterNotes, noteTitle, type Note, type NoteSort, type Topic } from '../logic/note';

interface Props {
  notes: Note[];
  topics: Topic[];
  /** Null for all notes, which then say their topic. */
  topicId: string | null;
  query: string;
  onQuery: (query: string) => void;
  /** Looks for the same in all notes. */
  onSearchAll: () => void;
  sort: NoteSort;
  onSort: (sort: NoteSort) => void;
  onPin: (note: Note) => void;
  onMove: (note: Note, topic: Topic) => void;
  onDelete: (note: Note) => void;
  /** The note being dragged to a topic, or null once it is let go. */
  dragged: Note | null;
  onDrag: (note: Note | null) => void;
}

export function NoteList({ notes, topics, topicId, query, onQuery, onSearchAll, sort, onSort, onPin, onMove, onDelete, dragged, onDrag }: Props) {
  const now = useNow();
  const visible = useMemo(() => filterNotes(notes, topicId, query, sort), [notes, topicId, query, sort]);
  const words = searchWords(query);
  const inTopic = topicId === null ? notes : notes.filter((n) => n.topicId === topicId);
  const elsewhere = topicId !== null && visible.length === 0 ? filterNotes(notes, null, query).length : 0;

  /** The line that was searched for, unless the title has it all. */
  const matchOf = (n: Note) => {
    const title = noteTitle(n).toLowerCase();
    const inText = words.filter((word) => !title.includes(word));
    return inText.length > 0 ? matchIn([{ text: n.body, place: pageKey({ kind: 'note', id: n.id }) }], inText) : null;
  };

  const topicName = (n: Note) => topics.find((t) => t.id === n.topicId)?.name ?? 'No topic';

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
        <div className="page__empty">
          <p>No notes match this search.</p>
          {elsewhere > 0 && (
            <button type="button" className="button" onClick={onSearchAll}>
              Search all notes ({elsewhere})
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="note-list-bar">
            {words.length > 0 && (
              <span>
                Showing {visible.length} of {inTopic.length}
              </span>
            )}
            <label>
              <span>Sort by</span>
              <select value={sort} onChange={(e) => onSort(e.target.value as NoteSort)}>
                {Object.entries(NOTE_SORTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <ul className="note-list" aria-label="Notes">
            {visible.map((n) => {
              const match = matchOf(n);
              return (
                <li
                  key={n.id}
                  draggable
                  data-dragging={dragged?.id === n.id || undefined}
                  onDragStart={(e) => {
                    // A private type, so dropping it on a text field doesn't insert anything.
                    e.dataTransfer.setData('application/x-note', '');
                    e.dataTransfer.effectAllowed = 'move';
                    onDrag(n);
                  }}
                  onDragEnd={() => onDrag(null)}
                >
                  {/* Its click area covers the whole row. Not draggable itself, or the browser would drag the link. */}
                  <div className="note-list__main">
                    <a
                      href={noteHref(n.id)}
                      data-item={n.id}
                      data-untitled={!n.title.trim() || undefined}
                      draggable={false}
                      onClick={(e) => {
                        const jump = match?.jump;
                        // Not when it opens in another tab.
                        if (!jump || e.metaKey || e.ctrlKey || e.shiftKey) return;
                        window.addEventListener('hashchange', () => requestJump(jump), { once: true });
                      }}
                    >
                      <Marked text={noteTitle(n)} words={words} />
                    </a>
                    {match?.snippet && (
                      <p className="note-list__match">
                        <Marked text={match.snippet} words={words} />
                      </p>
                    )}
                  </div>
                  {topicId === null && (
                    <span className="note-list__topic" title={topicName(n)}>
                      {topicName(n)}
                    </span>
                  )}
                  <span className="note-list__edited">{formatEdited(n.editedAt, Math.max(now, n.editedAt))}</span>
                  <div className="note-list__actions">
                    <button
                      type="button"
                      className="note-list__pin"
                      aria-label={`Pin ${noteTitle(n)}`}
                      aria-pressed={n.pinned}
                      title={n.pinned ? 'Unpin' : 'Pin to the top'}
                      onClick={(e) => {
                        const button = e.currentTarget;
                        onPin(n);
                        // Moving the row makes the browser drop focus.
                        requestAnimationFrame(() => button.focus({ preventScroll: true }));
                      }}
                    >
                      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                        <path d="M7 3h6M8 3v5l-2.5 3.5h9L12 8V3M10 11.5V17" />
                      </svg>
                    </button>
                    <Menu
                      label={`${noteTitle(n)} options`}
                      // The list would cut it off.
                      floating
                      items={[
                        { label: n.pinned ? 'Unpin note' : 'Pin note', onSelect: () => onPin(n) },
                        ...topics
                          .filter((t) => t.id !== n.topicId)
                          .map((t) => ({ label: `Move to ${t.name}`, onSelect: () => onMove(n, t) })),
                        { label: 'Delete note', danger: true, onSelect: () => onDelete(n) },
                      ]}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
