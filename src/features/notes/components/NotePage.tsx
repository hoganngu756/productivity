import { useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu } from '../../../components/Menu';
import { RichTextField } from '../../../components/richText/RichTextField';
import { formatEdited } from '../../../lib/edited';
import { useNow } from '../../../lib/useNow';
import { isEmpty, noteTitle, type Note, type Topic } from '../logic/note';

interface Props {
  note: Note;
  /** In display order. */
  topics: Topic[];
  back: { href: string; label: string };
  /** False when the browser refused to store the latest changes. */
  saved: boolean;
  onChange: (patch: Partial<Pick<Note, 'title' | 'body' | 'doc' | 'topicId'>>) => void;
  onDelete: () => void;
}

/** One note. Render with key={note.id}. */
export function NotePage({ note, topics, back, saved, onChange, onDelete }: Props) {
  const root = useRef<HTMLElement>(null);
  const [isNew] = useState(isEmpty(note));
  const now = Math.max(useNow(), note.updatedAt);
  const hasTopic = topics.some((t) => t.id === note.topicId);

  return (
    <article ref={root} className="note">
      <div className="note__bar">
        <BackLink href={back.href}>{back.label}</BackLink>
        <Menu
          label="Note options"
          items={[
            {
              label: 'Delete note',
              danger: true,
              onSelect: () => {
                if (window.confirm(`Delete "${noteTitle(note)}"?`)) onDelete();
              },
            },
          ]}
        />
      </div>
      <h1 className="visually-hidden" tabIndex={-1}>
        {noteTitle(note)}
      </h1>
      <div className="note__fields">
        <label className="field">
          <span className="field__label">Title</span>
          <input
            data-focus-first={isNew || undefined}
            value={note.title}
            onChange={(e) => onChange({ title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
              e.preventDefault();
              root.current?.querySelector<HTMLElement>('.rich-editor__text')?.focus();
            }}
          />
        </label>
        <label className="field">
          <span className="field__label">Topic</span>
          <select value={hasTopic ? note.topicId : ''} onChange={(e) => onChange({ topicId: e.target.value })}>
            {!hasTopic && <option value="">No topic</option>}
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <RichTextField
        label="Note"
        text={note.body}
        doc={note.doc}
        oldFormat="markdown"
        onChange={({ text, doc }) => onChange({ body: text, doc })}
      />

      <p className="page__saved">
        {saved ? 'Saved' : 'Not saved'}, last edited {formatEdited(note.updatedAt, now)}
      </p>
    </article>
  );
}
