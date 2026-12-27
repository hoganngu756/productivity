import { useState, type DragEvent } from 'react';
import { Menu } from '../../../components/Menu';
import { useDragOrder } from '../../../components/useDragOrder';
import { topicHref } from '../hooks/useNotesAddress';
import type { Note, Topic } from '../logic/note';

interface Props {
  /** In display order. */
  topics: Topic[];
  notes: Note[];
  /** Null for all notes. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
  onRename: (topic: Topic) => void;
  onDelete: (topic: Topic) => void;
  /** Places count in display order. */
  onMove: (from: number, to: number) => void;
  /** A note on its way to a topic. */
  draggedNote: Note | null;
  onDropNote: (note: Note, topic: Topic) => void;
}

/** The topics as a side list, or as a menu on phones. CSS shows one of the two. */
export function TopicList({ topics, notes, selected, onSelect, onAdd, onRename, onDelete, onMove, draggedNote, onDropNote }: Props) {
  const [moved, setMoved] = useState('');
  const move = (from: number, to: number) => {
    onMove(from, to);
    setMoved(`${topics[from].name} moved to position ${to + 1} of ${topics.length}`);
  };
  const dragProps = useDragOrder({
    type: 'application/x-topic',
    direction: 'vertical',
    count: topics.length,
    onMove: move,
  });
  /** The topic the dragged note is over. */
  const [over, setOver] = useState<string | null>(null);
  const dropProps = (note: Note, topic: Topic) =>
    note.topicId === topic.id
      ? {}
      : {
          'data-over': over === topic.id || undefined,
          onDragOver: (e: DragEvent) => {
            e.preventDefault();
            setOver(topic.id);
          },
          onDragLeave: (e: DragEvent) => {
            // Moving onto something inside the row isn't leaving it.
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
          },
          onDrop: (e: DragEvent) => {
            e.preventDefault();
            setOver(null);
            onDropNote(note, topic);
          },
        };
  const entries = [
    { id: null, name: 'All notes', count: notes.length, topic: undefined },
    ...topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      count: notes.filter((n) => n.topicId === topic.id).length,
      topic,
    })),
  ];
  return (
    <div className="topics">
      <nav aria-label="Topics" className="topics__nav">
        <ul>
          {/* "All notes" stays first; the topics after it can be dragged. */}
          {entries.map(({ id, name, count, topic }, entry) => (
            <li
              key={id ?? ''}
              className="topics__row"
              data-selected={id === selected || undefined}
              {...(topic && (draggedNote ? dropProps(draggedNote, topic) : dragProps(entry - 1)))}
            >
              {/* Not draggable itself, or the browser would drag the link instead of the row. */}
              <a
                href={topicHref(id)}
                className="topics__link"
                draggable={false}
                aria-current={id === selected ? 'page' : undefined}
              >
                <span className="topics__name" title={name}>{name}</span> <span className="topics__count">{count}</span>
              </a>
              {topic && (
                <Menu
                  label={`${name} options`}
                  // A long list of topics scrolls, which would cut it off.
                  floating
                  items={[
                    { label: 'Rename', onSelect: () => onRename(topic) },
                    { label: 'Move up', disabled: entry === 1, onSelect: () => move(entry - 1, entry - 2) },
                    { label: 'Move down', disabled: entry === topics.length, onSelect: () => move(entry - 1, entry) },
                    { label: 'Delete', danger: true, onSelect: () => onDelete(topic) },
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
        <span className="visually-hidden" role="log">
          {moved}
        </span>
      </nav>
      <select
        className="topics__select"
        aria-label="Topic"
        value={selected ?? ''}
        onChange={(e) => onSelect(e.target.value || null)}
      >
        {entries.map(({ id, name, count }) => (
          <option key={id ?? ''} value={id ?? ''}>
            {name} ({count})
          </option>
        ))}
      </select>
      <button type="button" className="button topics__add" onClick={onAdd}>
        Add topic
      </button>
    </div>
  );
}
