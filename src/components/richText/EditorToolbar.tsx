import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import type { ReactNode } from 'react';
import { Menu } from '../Menu';
import { LANGUAGES, LANGUAGE_LABELS, languageFrom } from '../../lib/languages';
import { modKey } from '../../lib/keys';
import { normalizeUrl } from '../../lib/url';
import { CALLOUTS, CALLOUT_LABELS, setCallout, type CalloutKind } from './callout';
import { FontMenu } from './FontMenu';
import { LinkDialog } from './LinkDialog';
import { newMath, type MathTarget } from './math';
import { startPageLink } from './pageLink';
import { resizePicture, selectedPicture } from './picture';
import { toggleSection } from './section';
import { fontAt } from './textFont';

const icon = (paths: ReactNode) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    {paths}
  </svg>
);
const ICONS = {
  bullets: icon(
    <>
      <path d="M8 5h9M8 10h9M8 15h9" />
      <path d="M3.5 5h.01M3.5 10h.01M3.5 15h.01" strokeWidth="2.6" />
    </>,
  ),
  numbers: icon(
    <>
      <path d="M9 5h8M9 10h8M9 15h8" />
      <path d="M2.8 4.2 4.2 3.4V8M2.6 12.4c.3-1.2 2.4-1.2 2.4.2 0 1-1.4 1.6-2.4 3h2.6" strokeWidth="1.3" />
    </>,
  ),
  checks: icon(
    <>
      <path d="M10 6h7M10 14h7" />
      <path d="m2.5 6 1.7 1.7L7.4 4.4M2.5 14l1.7 1.7 3.2-3.3" />
    </>,
  ),
  link: icon(
    <path d="M8.5 11.5a3 3 0 0 0 4.3 0l2.9-2.9a3 3 0 0 0-4.3-4.3l-1 1M11.5 8.5a3 3 0 0 0-4.3 0l-2.9 2.9a3 3 0 0 0 4.3 4.3l1-1" />,
  ),
  code: icon(<path d="m7 5.5-4.5 4.5L7 14.5M13 5.5l4.5 4.5-4.5 4.5" />),
  page: icon(
    <>
      <circle cx="10" cy="10" r="3" />
      <path d="M13 7v4a2 2 0 0 0 4 0v-1a7 7 0 1 0-3 5.7" />
    </>,
  ),
  section: icon(<path d="m3 5 2.5 2.5L8 5M11 6.2h6M4 11.5h13M4 15.5h13" />),
  image: icon(
    <>
      <path d="M3 4h14v12H3zM3 13.5l4-4 6 6M11 13.5l2.5-2.5 3.5 3.5" />
      <circle cx="12.8" cy="7.6" r="1.1" />
    </>,
  ),
  diagram: icon(<path d="M2.5 3.5h6v5h-6zM11.5 11.5h6v5h-6zM5.5 8.5V14h6M9.5 12l2 2-2 2" />),
  math: icon(<path d="M2.5 11h2l2.5 5L10 4h7.5M11.5 9l5 6M16.5 9l-5 6" />),
  table: icon(<path d="M3 4h14v12H3zM3 8.5h14M3 12.2h14M10 4v12" />),
};

/** Percent of the text's width. */
const SIZES = [25, 50, 75, 100];

interface Props {
  editor: Editor;
  /** Asking for the address of a link. */
  linking: boolean;
  onLinking: (open: boolean) => void;
  onMath: (target: MathTarget) => void;
  onImage: () => void;
  onDiagram: () => void;
}

/** Formatting for the text the cursor is in. Links, code, tables, callouts and images show their own controls while you're on one. */
export function EditorToolbar({ editor, linking, onLinking: setLinking, onMath, onImage, onDiagram }: Props) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level: e.isActive('heading') ? Number(e.getAttributes('heading').level) : 0,
      font: fontAt(e),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      bullets: e.isActive('bulletList'),
      numbers: e.isActive('orderedList'),
      checks: e.isActive('taskList'),
      code: e.isActive('codeBlock'),
      language: languageFrom(e.getAttributes('codeBlock').language) ?? '',
      table: e.isActive('table'),
      section: e.isActive('details'),
      heading: e.isActive('detailsSummary'),
      callout: e.isActive('callout') ? String(e.getAttributes('callout').kind) : null,
      picture: selectedPicture(e),
      link: e.isActive('link') ? String(e.getAttributes('link').href ?? '') : null,
    }),
  });
  // Imported and older notes can hold any address, so only a web one can be opened.
  const webLink = on.link && normalizeUrl(on.link);
  const run = () => editor.chain().focus();

  /** Lists hold no sections, and code and section headings only text. */
  const inList = on.bullets || on.numbers || on.checks;
  const textOnly = on.code || on.heading;
  const button = (
    label: string,
    pressed: boolean | undefined,
    content: ReactNode,
    onClick: () => void,
    { keys, disabled }: { keys?: string; disabled?: boolean } = {},
  ) => (
    <button
      type="button"
      className="toolbar__button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      title={keys ? `${label} (${keys})` : label}
      onClick={onClick}
    >
      {content}
    </button>
  );
  const saveLink = (href: string) => {
    setLinking(false);
    if (!href) run().extendMarkRange('link').unsetLink().run();
    else if (on.link === null && editor.state.selection.empty) {
      // Nothing selected to turn into a link, so the address is its own text.
      run()
        .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
        .run();
    } else run().extendMarkRange('link').setLink({ href }).run();
  };

  return (
    <>
      <div
        className="toolbar"
        role="group"
        aria-label="Formatting"
        // Buttons leave the cursor and selection in the text.
        onMouseDown={(e) => {
          if (!(e.target instanceof HTMLSelectElement)) e.preventDefault();
        }}
      >
        <select
          aria-label="Text style"
          value={on.level}
          onChange={(e) => {
            const level = Number(e.target.value);
            if (level === 0) run().setParagraph().run();
            else run().setHeading({ level: level as 1 | 2 | 3 }).run();
          }}
        >
          <option value={0}>Normal text</option>
          <option value={1}>Heading 1</option>
          <option value={2}>Heading 2</option>
          <option value={3}>Heading 3</option>
        </select>
        <FontMenu editor={editor} font={on.font} disabled={on.code} />
        <div className="toolbar__group">
          {button('Bold', on.bold, <b>B</b>, () => run().toggleBold().run(), { keys: modKey('B') })}
          {button('Italic', on.italic, <i>I</i>, () => run().toggleItalic().run(), { keys: modKey('I') })}
          {button('Underline', on.underline, <u>U</u>, () => run().toggleUnderline().run(), { keys: modKey('U') })}
        </div>
        <div className="toolbar__group">
          {button('Bulleted list', on.bullets, ICONS.bullets, () => run().toggleBulletList().run())}
          {button('Numbered list', on.numbers, ICONS.numbers, () => run().toggleOrderedList().run())}
          {button('Checklist', on.checks, ICONS.checks, () => run().toggleTaskList().run())}
        </div>
        <div className="toolbar__group">
          {button('Link', on.link !== null, ICONS.link, () => setLinking(true), { keys: modKey('K') })}
          {button('Link to a note or problem', undefined, ICONS.page, () => startPageLink(editor), {
            keys: '@',
            disabled: textOnly,
          })}
          {button('Code block', on.code, ICONS.code, () =>
            on.code ? run().setParagraph().run() : run().setCodeBlock({ language: 'python' }).run(),
          )}
          {button('Image', undefined, ICONS.image, onImage)}
          {button('Diagram', undefined, ICONS.diagram, onDiagram)}
          {button('Math', undefined, ICONS.math, () => onMath(newMath(editor)), { disabled: textOnly })}
          {button('Collapsible section', on.section, ICONS.section, () => toggleSection(editor), {
            disabled: inList && !on.section,
          })}
          {!on.table &&
            button('Table', undefined, ICONS.table, () =>
              run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
            )}
          {on.table && (
            <Menu
              label="Table options"
              floating
              icon={ICONS.table}
              items={[
                { label: 'Add row', onSelect: () => run().addRowAfter().run() },
                { label: 'Add column', onSelect: () => run().addColumnAfter().run() },
                { label: 'Delete row', onSelect: () => run().deleteRow().run() },
                { label: 'Delete column', onSelect: () => run().deleteColumn().run() },
                { label: 'Delete table', danger: true, onSelect: () => run().deleteTable().run() },
              ]}
            />
          )}
        </div>
        {on.code && (
          <select
            className="toolbar__extra"
            aria-label="Code language"
            value={on.language}
            onChange={(e) => run().updateAttributes('codeBlock', { language: e.target.value || null }).run()}
          >
            <option value="">Plain text</option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {LANGUAGE_LABELS[l]}
              </option>
            ))}
          </select>
        )}
        {/* One at a time: code and images in a callout show their own. */}
        {on.callout !== null && !on.code && !on.picture && (
          <select
            className="toolbar__extra"
            aria-label="Callout"
            value={on.callout}
            onChange={(e) => setCallout(editor, (e.target.value as CalloutKind) || null)}
          >
            {CALLOUTS.map((kind) => (
              <option key={kind} value={kind}>
                {CALLOUT_LABELS[kind]}
              </option>
            ))}
            <option value="">No callout</option>
          </select>
        )}
        {on.picture && (
          <select
            className="toolbar__extra"
            aria-label="Image size"
            value={on.picture.width ?? ''}
            onChange={(e) => {
              resizePicture(editor, on.picture!.pos, Number(e.target.value) || null);
              editor.view.focus();
            }}
          >
            <option value="">Original size</option>
            {[...new Set([...SIZES, on.picture.width ?? 100])]
              .sort((a, b) => a - b)
              .map((size) => (
                <option key={size} value={size}>
                  {size}% width
                </option>
              ))}
          </select>
        )}
        {webLink && (
          <a className="toolbar__open" href={webLink} target="_blank" rel="noreferrer">
            Open link
          </a>
        )}
      </div>
      {linking && <LinkDialog url={on.link ?? ''} onSave={saveLink} onCancel={() => setLinking(false)} />}
    </>
  );
}
