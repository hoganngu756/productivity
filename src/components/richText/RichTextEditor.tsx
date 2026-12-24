import { getSchema, type AnyExtension, type JSONContent } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState } from 'react';
import type { RichDoc } from '../../lib/richDoc';
import { CodeColors } from './codeColors';
import { EditorToolbar } from './EditorToolbar';
import { fromMarkdown } from './fromMarkdown';

/** Text ending in anything else gets an empty line after it, so there's always somewhere to go on writing. */
const CAN_END_IN = ['paragraph', 'heading'];

const formats = (levels: (1 | 2 | 3 | 4 | 5 | 6)[]): AnyExtension[] => [
  StarterKit.configure({
    heading: { levels },
    // Clicking puts the cursor in a link, to edit it; the toolbar and ⌘/Ctrl+click open it.
    link: { openOnClick: false, defaultProtocol: 'https' },
    trailingNode: { notAfter: CAN_END_IN },
    codeBlock: { enableTabIndentation: true, tabSize: 4 },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit,
  // Online images only: pictures pasted as data would soon fill the browser's storage.
  Image.configure({ inline: true, allowBase64: false }),
];
const EXTENSIONS = [...formats([1, 2, 3]), CodeColors];
const schema = getSchema(EXTENSIONS);

const plain = (text: string): JSONContent => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
});

/** What to open the editor with. Anything it can't hold falls back to plain text, never to nothing. */
function contentOf(text: string, doc: RichDoc | null, oldFormat: RichTextProps['oldFormat']): JSONContent {
  if (!doc && oldFormat !== 'markdown') return plain(text);
  try {
    const content = doc ? (doc as JSONContent) : fromMarkdown(text, formats([1, 2, 3, 4, 5, 6]));
    if (!content.content?.length) return plain('');
    schema.nodeFromJSON(content).check();
    // Added here too, so the editor doesn't add it later and count that as an edit.
    const last = content.content.at(-1)?.type ?? '';
    return CAN_END_IN.includes(last) ? content : { ...content, content: [...content.content, { type: 'paragraph' }] };
  } catch {
    // Damaged, or from a newer version.
  }
  return plain(text);
}

export interface RichTextProps {
  /** Names the field for screen readers. */
  label: string;
  placeholder?: string;
  /** The text without formatting. */
  text: string;
  /** The formatted text. Null for text from before this editor, until it is edited. */
  doc: RichDoc | null;
  /** What `text` is when there is no `doc`. Plain unless told otherwise: plain text read as Markdown gets mangled. */
  oldFormat?: 'plain' | 'markdown';
  onChange: (next: { text: string; doc: RichDoc }) => void;
}

/** Use it through RichTextField, which loads it on demand. */
export default function RichTextEditor({
  label,
  placeholder = 'Start writing',
  text,
  doc,
  oldFormat,
  onChange,
}: RichTextProps) {
  /** The document on screen, to tell changes from another tab or an import from the ones made here. */
  const shown = useRef(doc);
  const latest = useRef(onChange);
  latest.current = onChange;

  // Only worked out once: converting older text takes a moment.
  const [initial] = useState(() => contentOf(text, doc, oldFormat));
  const [extensions] = useState(() => [...EXTENSIONS, Placeholder.configure({ placeholder })]);
  const editor = useEditor({
    extensions,
    content: initial,
    editorProps: {
      attributes: { class: 'rich-text rich-editor__text', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label },
      handleClick: (_view, _pos, e) => {
        const link = (e.target as HTMLElement).closest?.('a');
        if (!link?.href || !(e.metaKey || e.ctrlKey)) return false;
        window.open(link.href, '_blank', 'noopener,noreferrer');
        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      const next = e.getJSON() as RichDoc;
      shown.current = next;
      latest.current({ text: e.getText({ blockSeparator: '\n' }).replace(/\n{2,}/g, '\n').trim(), doc: next });
    },
  });

  useEffect(() => {
    if (doc === shown.current) return;
    shown.current = doc;
    editor.chain().setMeta('addToHistory', false).setContent(contentOf(text, doc, oldFormat), { emitUpdate: false }).run();
  }, [editor, text, doc, oldFormat]);

  return (
    <div className="rich-editor">
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
