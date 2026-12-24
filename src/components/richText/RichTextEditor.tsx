import { getSchema, type AnyExtension, type Editor, type JSONContent } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useContext, useEffect, useRef, useState } from 'react';
import { isPageKind } from '../../lib/pages';
import { ImagesContext } from '../../lib/images';
import type { RichDoc } from '../../lib/richDoc';
import { PagesContext } from '../../lib/usePages';
import { Callout } from './callout';
import { CodeColors } from './codeColors';
import { EditorToolbar } from './EditorToolbar';
import { fromMarkdown } from './fromMarkdown';
import { Outline } from './Outline';
import { MathDialog } from './MathDialog';
import { MathFormula, saveMath, type MathTarget } from './math';
import { PageLink, openPage } from './pageLink';
import { Picture, PictureFiles, addPictures } from './picture';
import { SECTIONS } from './section';
import { SlashMenu } from './slashMenu';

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
  ...SECTIONS,
  // Images on other websites. Those added here are pictures.
  Image.configure({ inline: true, allowBase64: false }),
];
const EXTENSIONS = [...formats([1, 2, 3]), CodeColors, Callout];

const schema = getSchema([...EXTENSIONS, PageLink, MathFormula, Picture]);
/** One paragraph per line. */
const plain = (text: string): JSONContent => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
});

/**
 * Notes had question blocks for a while, a question with its answer. They open as a paragraph followed by the
 * answer, so nothing written in them is lost.
 */
const withoutQuestions = (doc: JSONContent): JSONContent => ({
  ...doc,
  content: doc.content?.flatMap((node) => {
    if (node.type !== 'question') return [node];
    const [prompt, answer] = node.content ?? [];
    return [{ type: 'paragraph', content: prompt?.content ?? [] }, ...(answer?.content ?? [])];
  }),
});

/** What to open the editor with. Anything it can't hold falls back to plain text, never to nothing. */
function contentOf(text: string, doc: RichDoc | null, oldFormat: RichTextProps['oldFormat']): JSONContent {
  if (!doc && oldFormat !== 'markdown') return plain(text);
  try {
    const content = doc ? withoutQuestions(doc as JSONContent) : fromMarkdown(text, formats([1, 2, 3, 4, 5, 6]));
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
  /** The key of the page this is on, so that @ doesn't offer a link to itself. */
  page?: string;
  onChange: (next: { text: string; doc: RichDoc }) => void;
}

/** Use it through RichTextField, which loads it on demand. */
export default function RichTextEditor({
  label,
  placeholder = 'Start writing',
  text,
  doc,
  oldFormat,
  page,
  onChange,
}: RichTextProps) {
  /** The document on screen, to tell changes from another tab or an import from the ones made here. */
  const shown = useRef(doc);
  const latest = useRef(onChange);
  latest.current = onChange;

  // Only worked out once: converting older text takes a moment.
  const [initial] = useState(() => contentOf(text, doc, oldFormat));
  const pages = useContext(PagesContext);
  const editorRef = useRef<Editor | null>(null);
  /** The formula being written in the dialog. */
  const [math, setMath] = useState<MathTarget | null>(null);
  const images = useContext(ImagesContext);
  /** Why the last image couldn't be added. */
  const [problem, setProblem] = useState('');
  const filePicker = useRef<HTMLInputElement>(null);
  const pickImages = () => filePicker.current?.click();
  const addFiles = (e: Editor, files: File[], pos: number) => {
    setProblem('');
    void addPictures(e, files, pos, images, setProblem);
  };
  const [extensions] = useState(() => [
    ...EXTENSIONS,
    PageLink.configure({ pages, self: page }),
    MathFormula.configure({ onEdit: setMath }),
    Picture.configure({ images }),
    PictureFiles.configure({ onFiles: (files, pos) => addFiles(editorRef.current!, files, pos), onProblem: setProblem }),
    SlashMenu.configure({ onMath: setMath, onImage: pickImages }),
    Placeholder.configure({ placeholder }),
  ]);
  const editor = useEditor({
    extensions,
    content: initial,
    editorProps: {
      attributes: { class: 'rich-text rich-editor__text', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label },
      handleClick: (_view, _pos, e) => {
        const link = (e.target as HTMLElement).closest?.('a');
        if (!link?.href) return false;
        const [kind, ...id] = link.dataset.page?.split(':') ?? [];
        if (isPageKind(kind) && !(e.metaKey || e.ctrlKey)) {
          openPage({ kind, id: id.join(':') });
          return true;
        }
        if (!(e.metaKey || e.ctrlKey)) return false;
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

  editorRef.current = editor;

  useEffect(() => {
    if (doc === shown.current) return;
    shown.current = doc;
    editor.chain().setMeta('addToHistory', false).setContent(contentOf(text, doc, oldFormat), { emitUpdate: false }).run();
  }, [editor, text, doc, oldFormat]);

  return (
    <div className="rich-editor-frame">
      <Outline editor={editor} />
      <div className="rich-editor">
        <EditorToolbar editor={editor} onMath={setMath} onImage={pickImages} />
        <input
          ref={filePicker}
          type="file"
          accept="image/*"
          multiple
          aria-label="Image files"
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            // So picking the same file again still counts as a change.
            e.target.value = '';
            if (files.length > 0) addFiles(editor, files, editor.state.selection.to);
          }}
        />
        {problem && (
          <p className="rich-editor__problem" role="alert">
            {problem}
          </p>
        )}
        <EditorContent editor={editor} />
        {math && (
          <MathDialog
            source={math.source}
            isNew={math.pos === null}
            onCancel={() => setMath(null)}
            onSave={(source) => {
              setMath(null);
              saveMath(editor, math.pos, source);
            }}
          />
        )}
      </div>
    </div>
  );
}
