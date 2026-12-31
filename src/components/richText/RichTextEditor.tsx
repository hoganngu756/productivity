import { Extension, getSchema, textInputRule, type AnyExtension, type Editor, type JSONContent } from '@tiptap/core';
import { ListItem, TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useContext, useEffect, useRef, useState } from 'react';
import { finishJump, useJump, whenShown } from '../../lib/jump';
import { withMod } from '../../lib/keys';
import { isPageKind } from '../../lib/pages';
import { ImagesContext } from '../../lib/images';
import type { RichDoc } from '../../lib/richDoc';
import { PagesContext } from '../../lib/usePages';
import { BlockIndent } from './blockIndent';
import { Callout } from './callout';
import { CodeColors } from './codeColors';
import { CodeKeys } from './codeKeys';
import { Diagram, saveDiagram, type DiagramTarget } from './diagram';
import { DiagramDialog } from './DiagramDialog';
import { EditorToolbar } from './EditorToolbar';
import { Found, showFound } from './found';
import { fromMarkdown } from './fromMarkdown';
import { Outline } from './Outline';
import { pasteTables } from './pasteTables';
import { MathDialog } from './MathDialog';
import { MathFormula, saveMath, type MathTarget } from './math';
import { startsWithCode } from './listCode';
import { ListIndent } from './listIndent';
import { PageLink, openPage } from './pageLink';
import { Picture, PictureFiles, addPictures } from './picture';
import { SECTIONS } from './section';
import { SelectionIndent } from './selectionIndent';
import { SlashMenu } from './slashMenu';
import { TextFont } from './textFont';
import { alertHeight, toolbarHeight } from './toolbarHeight';
import { WebImage } from './webImage';

/** Text ending in anything else gets an empty line after it, so there's always somewhere to go on writing. */
const CAN_END_IN = ['paragraph', 'heading'];

/**
 * A Tab with nothing to indent would move the focus on, usually to the Copy button of a code block further down.
 * It stays in the text; Escape and then Tab is the way out. Goes last, after everything that does use Tab.
 */
const KeepTab = Extension.create({
  name: 'keepTab',
  priority: 1,
  addKeyboardShortcuts: () => ({ Tab: () => true, 'Shift-Tab': () => true }),
});

/** ⌘] and ⌘[ do what Tab and Shift+Tab do. Left to the browser, they would go back or on a page. */
const BracketKeys = Extension.create({
  name: 'bracketKeys',
  addKeyboardShortcuts() {
    // Handed on as the key itself. keyboardShortcut() would lose a selected block once it had moved.
    const tab = (shiftKey: boolean) => () => {
      const { view } = this.editor;
      const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey });
      view.someProp('handleKeyDown', (handle) => handle(view, event));
      return true;
    };
    return { 'Mod-]': tab(false), 'Mod-[': tab(true) };
  },
});

/** Whether there is selected text that a link can go on, which code isn't. */
function canLink({ state }: Editor['view']) {
  const { from, to } = state.selection;
  let can = false;
  state.doc.nodesBetween(from, to, (node, _pos, parent) => {
    if (node.isText && parent?.type.allowsMarkType(state.schema.marks.link)) can = true;
  });
  return from < to && can;
}

/** Typing --> makes an arrow, except in code. Backspace right after puts it back. */
const Arrows = Extension.create({
  name: 'arrows',
  addInputRules: () => [textInputRule({ find: /-->$/, replace: '→' })],
});

const formats = (levels: (1 | 2 | 3 | 4 | 5 | 6)[]): AnyExtension[] => [
  StarterKit.configure({
    heading: { levels },
    // Clicking puts the cursor in a link, to edit it; the toolbar and ⌘/Ctrl+click open it.
    link: { openOnClick: false, defaultProtocol: 'https' },
    trailingNode: { notAfter: CAN_END_IN },
    codeBlock: { enableTabIndentation: true, tabSize: 4 },
    listItem: false,
  }),
  startsWithCode(ListItem),
  TaskList,
  startsWithCode(TaskItem).configure({ nested: true }),
  TableKit,
  ...SECTIONS,
  // Images on other websites. Those added here are pictures.
  WebImage,
];
const EXTENSIONS = [...formats([1, 2, 3]), CodeColors, Callout, ListIndent, TextFont];

const schema = getSchema([...EXTENSIONS, PageLink, MathFormula, Picture, Diagram]);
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
  /** The key of the page this is on, so that @ doesn't offer a link to itself, and a search can jump here. */
  page?: string;
  onChange: (next: { text: string; doc: RichDoc }) => void;
}

/** Space to keep between the cursor and the edges of the window, in px. */
const CARET_SPACE = 12;

/** Use it through RichTextField, which loads it on demand. */
export default function RichTextEditor({
  label,
  placeholder = 'Start writing, or type / for callouts, code and more',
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
  /** The diagram being drawn in the window. */
  const [diagram, setDiagram] = useState<DiagramTarget | null>(null);
  const newDiagram = () => setDiagram({ id: null, pos: editorRef.current!.state.selection.to });
  /** Why the last image couldn't be added. */
  const [problem, setProblem] = useState('');
  const filePicker = useRef<HTMLInputElement>(null);
  const pickImages = () => filePicker.current?.click();
  const addFiles = (e: Editor, files: File[], pos: number) => {
    setProblem('');
    void addPictures(e, files, pos, images, setProblem);
  };
  /** Keeps the cursor out from under what stays in view while you scroll. Measured each time, as the toolbar wraps. */
  const [scrolling] = useState(() => {
    const keepClear = (space: number) => ({
      left: 0,
      right: 0,
      get top() {
        return space + (editorRef.current ? toolbarHeight(editorRef.current.view) : 0);
      },
      get bottom() {
        return space + (editorRef.current ? alertHeight(editorRef.current.view) : 0);
      },
    });
    return { scrollThreshold: keepClear(0), scrollMargin: keepClear(CARET_SPACE) };
  });
  /** Pressed on the text and not let go yet. */
  const pressing = useRef(false);
  useEffect(() => {
    const release = () => {
      pressing.current = false;
    };
    // Dragging ends without a mouseup.
    const ends = ['mouseup', 'dragend', 'keydown'] as const;
    for (const type of ends) window.addEventListener(type, release, true);
    return () => ends.forEach((type) => window.removeEventListener(type, release, true));
  }, []);
  const [linking, setLinking] = useState(false);
  /** Escape was pressed last, so that Tab leaves the text instead of indenting. */
  const leaving = useRef(false);
  const [extensions] = useState(() => [
    ...EXTENSIONS,
    Found,
    Arrows,
    KeepTab,
    BracketKeys,
    BlockIndent,
    SelectionIndent,
    CodeKeys,
    PageLink.configure({ pages, self: page }),
    MathFormula.configure({ onEdit: setMath }),
    Picture.configure({ images }),
    Diagram.configure({ images, onEdit: setDiagram }),
    PictureFiles.configure({ onFiles: (files, pos) => addFiles(editorRef.current!, files, pos), onProblem: setProblem }),
    SlashMenu.configure({ onMath: setMath, onImage: pickImages, onDiagram: newDiagram }),
    Placeholder.configure({ placeholder }),
  ]);
  const editor = useEditor({
    extensions,
    content: initial,
    editorProps: {
      ...scrolling,
      handleDOMEvents: {
        mousedown: () => {
          pressing.current = true;
          leaving.current = false;
          return false;
        },
        keydown: (view, e) => {
          // Buttons and wide code in the text can have the focus themselves.
          if (e.key === 'Tab' && (leaving.current || e.target !== view.dom)) {
            leaving.current = false;
            // Keeps the editor from handling it, so the browser moves the focus.
            return true;
          }
          if (withMod(e) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k' && canLink(view)) {
            // Without selected text, it opens the search.
            e.preventDefault();
            setLinking(true);
            return true;
          }
          if (e.key === 'Escape' && leaving.current) {
            // For the keys of the page.
            leaving.current = false;
            view.dom.blur();
            return true;
          }
          // Shift comes first when going backwards. An open menu takes the Escape for itself.
          if (e.key !== 'Shift') leaving.current = e.key === 'Escape' && !document.querySelector('.popup-menu');
          return false;
        },
      },
      handlePaste: (view, event) => pasteTables(view, event, formats([1, 2, 3, 4, 5, 6])),
      // The page moving under a click would make it miss a link near the edge.
      handleScrollToSelection: () => pressing.current,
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

  useJump(page, (jump) => {
    if (jump.place !== page) return;
    whenShown(
      // Asking for the view throws before the editor is on the page, and after it has gone.
      () => (editorRef.current?.isDestroyed === false ? editorRef.current.view.dom : undefined),
      () => {
        finishJump(jump);
        showFound(editorRef.current!, jump.words);
      },
    );
  });

  useEffect(() => {
    if (doc === shown.current) return;
    shown.current = doc;
    editor.chain().setMeta('addToHistory', false).setContent(contentOf(text, doc, oldFormat), { emitUpdate: false }).run();
  }, [editor, text, doc, oldFormat]);

  return (
    <div className="rich-editor-frame">
      <Outline editor={editor} />
      <div className="rich-editor">
        <EditorToolbar editor={editor} linking={linking} onLinking={setLinking} onMath={setMath} onImage={pickImages} onDiagram={newDiagram} />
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
        {diagram && (
          <DiagramDialog
            id={diagram.id}
            onClose={() => {
              setDiagram(null);
              // Later, once the page can be reached again.
              setTimeout(() => editor.isDestroyed || editor.view.focus());
            }}
            onSave={(id, drawing) => {
              setDiagram(null);
              saveDiagram(editor, diagram, id, drawing);
              setTimeout(() => editor.isDestroyed || editor.view.focus());
            }}
          />
        )}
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
