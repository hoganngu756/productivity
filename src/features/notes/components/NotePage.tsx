import { useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu } from '../../../components/Menu';
import { LinkedFrom } from '../../../components/LinkedFrom';
import { RichTextField } from '../../../components/richText/RichTextField';
import { formatEdited } from '../../../lib/edited';
import { pageKey } from '../../../lib/pages';
import { useNow } from '../../../lib/useNow';
import { noteTitle, type Note, type Topic } from '../logic/note';
import { blankContent, isBlank, isUnstarted, sortTemplates, templateName, usesTemplate, type Template } from '../logic/template';
import { TitleField } from './TitleField';

interface Props {
  note: Note;
  /** In display order. */
  topics: Topic[];
  templates: Template[];
  back: { href: string; label: string };
  /** False when the browser refused to store the latest changes. */
  saved: boolean;
  onChange: (patch: Partial<Pick<Note, 'title' | 'body' | 'doc' | 'topicId' | 'pinned'>>) => void;
  onSaveAsTemplate: () => void;
  onDelete: () => void;
}

/** One note. Render with key={note.id}. */
export function NotePage({ note, topics, templates, back, saved, onChange, onSaveAsTemplate, onDelete }: Props) {
  const page = pageKey({ kind: 'note', id: note.id });
  const root = useRef<HTMLElement>(null);
  const [isNew] = useState(!note.title.trim() && isBlank(note));
  /** Decided once: the choice keeps its place while you write, so the text under it doesn't move. */
  const [offersTemplates] = useState(templates.length > 0 && isUnstarted(note, templates));
  const now = Math.max(useNow(), note.updatedAt);
  const hasTopic = topics.some((t) => t.id === note.topicId);

  return (
    <article ref={root} className="note">
      <div className="note__bar">
        <BackLink href={back.href}>{back.label}</BackLink>
        <p className="page__saved">
          {saved ? 'Saved' : 'Not saved'}, last edited {formatEdited(note.updatedAt, now)}
        </p>
        <Menu
          label="Note options"
          items={[
            { label: note.pinned ? 'Unpin note' : 'Pin note', onSelect: () => onChange({ pinned: !note.pinned }) },
            { label: 'Save as template', onSelect: onSaveAsTemplate, disabled: isBlank(note) },
            {
              label: 'Delete note',
              danger: true,
              onSelect: () => {
                if (window.confirm(`Delete "${noteTitle(note)}"? You can restore it for 30 days.`)) onDelete();
              },
            },
          ]}
        />
      </div>
      <h1 className="visually-hidden" tabIndex={-1}>
        {noteTitle(note)}
      </h1>
      <div className="note__head">
        <TitleField
          label="Title"
          value={note.title}
          focusFirst={isNew}
          onChange={(title) => onChange({ title })}
          onEnter={() => root.current?.querySelector<HTMLElement>('.rich-editor__text')?.focus()}
        />
        <label className="note__topic">
          <span>Topic</span>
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

      {/* Until you write something, one template can be swapped for another. */}
      {offersTemplates && (
        <div
          className="template-choice"
          role="group"
          aria-label="Start with"
          style={{ visibility: isUnstarted(note, templates) ? undefined : 'hidden' }}
        >
          <span aria-hidden="true">Start with</span>
          {sortTemplates(templates, note.topicId).map((t) => {
            const used = !isBlank(note) && usesTemplate(note, t);
            return (
              <button
                key={t.id}
                type="button"
                className="button"
                aria-pressed={used}
                onClick={() => onChange(used ? blankContent : { body: t.body, doc: t.doc })}
              >
                {templateName(t)}
              </button>
            );
          })}
        </div>
      )}

      <RichTextField
        label="Note"
        text={note.body}
        doc={note.doc}
        oldFormat="markdown"
        page={page}
        onChange={({ text, doc }) => onChange({ body: text, doc })}
      />

      <LinkedFrom page={page} />
    </article>
  );
}
