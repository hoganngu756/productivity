import { useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu } from '../../../components/Menu';
import { useNoteFontItems } from '../../../components/richText/noteFontItems';
import { RichTextField } from '../../../components/richText/RichTextField';
import { formatEdited } from '../../../lib/edited';
import { useNow } from '../../../lib/useNow';
import { TEMPLATES_HREF, templateHref, topicHref } from '../hooks/useNotesAddress';
import type { Topic } from '../logic/note';
import { isBlank, sortTemplates, templateName, type Template } from '../logic/template';
import { TitleField } from './TitleField';

interface ListProps {
  templates: Template[];
  topics: Topic[];
  onAdd: () => void;
}

export function TemplateList({ templates, topics, onAdd }: ListProps) {
  return (
    <>
      <BackLink href={topicHref(null)}>All notes</BackLink>
      <header className="page-head">
        <h1 tabIndex={-1}>Templates</h1>
        <button type="button" className="button button--primary" onClick={onAdd}>
          New template
        </button>
      </header>
      <p className="template-hint">
        A new note offers these to start with. Changing one doesn’t change the notes you made from it.
      </p>
      {templates.length === 0 ? (
        <p className="page__empty">No templates yet.</p>
      ) : (
        <ul className="note-list" aria-label="Templates">
          {sortTemplates(templates).map((t) => (
            <li key={t.id}>
              <a href={templateHref(t.id)}>{templateName(t)}</a>
              <span className="note-list__topic">{topics.find((topic) => topic.id === t.topicId)?.name ?? 'Any topic'}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

interface PageProps {
  template: Template;
  /** In display order. */
  topics: Topic[];
  saved: boolean;
  onChange: (patch: Partial<Pick<Template, 'name' | 'topicId' | 'body' | 'doc'>>) => void;
  onDelete: () => void;
}

/** One template. Render with key={template.id}. */
export function TemplatePage({ template, topics, saved, onChange, onDelete }: PageProps) {
  const root = useRef<HTMLElement>(null);
  const [isNew] = useState(!template.name && isBlank(template));
  const fonts = useNoteFontItems();
  const now = Math.max(useNow(), template.updatedAt);
  const hasTopic = topics.some((t) => t.id === template.topicId);
  return (
    <article ref={root} className="note">
      <div className="note__bar">
        <BackLink href={TEMPLATES_HREF}>Templates</BackLink>
        <p className="page__saved">
          {saved ? 'Saved' : 'Not saved'}
          {template.updatedAt > 0 && `, last edited ${formatEdited(template.updatedAt, now)}`}
        </p>
        <Menu
          label="Template options"
          items={[
            ...fonts,
            {
              label: 'Delete template',
              group: '',
              danger: true,
              onSelect: () => {
                if (window.confirm(`Delete the template "${templateName(template)}" for good? Notes made from it stay.`)) onDelete();
              },
            },
          ]}
        />
      </div>
      <h1 className="visually-hidden" tabIndex={-1}>
        {templateName(template)}
      </h1>
      <div className="note__head">
        <TitleField
          label="Name"
          value={template.name}
          focusFirst={isNew}
          onChange={(name) => onChange({ name })}
          onEnter={() => root.current?.querySelector<HTMLElement>('.rich-editor__text')?.focus()}
        />
        <label className="note__topic">
          <span>Offer first in</span>
          <select value={hasTopic ? template.topicId! : ''} onChange={(e) => onChange({ topicId: e.target.value || null })}>
            <option value="">Any topic</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <RichTextField
        label="Template"
        text={template.body}
        doc={template.doc}
        oldFormat="markdown"
        onChange={({ text, doc }) => onChange({ body: text, doc })}
      />
    </article>
  );
}
