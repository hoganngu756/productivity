import { shift } from '@floating-ui/dom';
import { Extension, type Editor } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';
import { CALLOUTS, CALLOUT_LABELS, setCallout } from './callout';
import { newMath, type MathTarget } from './math';
import { startPageLink } from './pageLink';
import { popupMenu } from './popupMenu';
import { toggleSection } from './section';

interface Options {
  onMath: (target: MathTarget) => void;
  onImage: () => void;
  onDiagram: () => void;
}

interface Item {
  title: string;
  /** Says what it is where the name alone doesn't. */
  detail?: string;
  /** Other words that find it. */
  words?: string;
  /** Where it can't go. */
  notIn?: string[];
  run: (editor: Editor, options: Options) => void;
}

const LISTS = ['bulletList', 'orderedList', 'taskList'];
const heading = (level: 1 | 2 | 3): Item => ({
  title: `Heading ${level}`,
  words: `h${level} title`,
  notIn: LISTS,
  run: (e) => e.chain().focus().setHeading({ level }).run(),
});
const ITEMS: Item[] = [
  heading(1),
  heading(2),
  heading(3),
  { title: 'Bulleted list', words: 'unordered points', run: (e) => e.chain().focus().toggleBulletList().run() },
  { title: 'Numbered list', words: 'ordered steps', run: (e) => e.chain().focus().toggleOrderedList().run() },
  { title: 'Checklist', words: 'todo to-do tasks', run: (e) => e.chain().focus().toggleTaskList().run() },
  { title: 'Code block', words: 'snippet python', run: (e) => e.chain().focus().setCodeBlock({ language: 'python' }).run() },
  ...CALLOUTS.map((kind): Item => ({
    title: CALLOUT_LABELS[kind],
    detail: 'Callout',
    words: 'callout box highlight',
    notIn: [...LISTS, 'callout'],
    run: (e) => setCallout(e, kind),
  })),
  { title: 'Image', words: 'picture photo screenshot', run: (_e, { onImage }) => onImage() },
  { title: 'Diagram', words: 'drawing sketch whiteboard architecture tree graph boxes', run: (_e, { onDiagram }) => onDiagram() },
  { title: 'Math', words: 'formula equation latex', run: (e, { onMath }) => onMath(newMath(e)) },
  {
    title: 'Table',
    words: 'grid rows columns',
    notIn: ['table'],
    run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  { title: 'Collapsible section', words: 'toggle fold hide', notIn: [...LISTS, 'details'], run: toggleSection },
  { title: 'Link to a note or problem', words: 'mention page @', run: startPageLink },
  { title: 'Quote', words: 'blockquote', notIn: ['blockquote'], run: (e) => e.chain().focus().toggleBlockquote().run() },
  { title: 'Divider', words: 'line rule separator', run: (e) => e.chain().focus().setHorizontalRule().run() },
];

/** Those with a word starting with `query`, the ones whose name starts with it first. */
function search(editor: Editor, query: string): Item[] {
  const q = query.toLowerCase();
  const late = (item: Item) => Number(!item.title.toLowerCase().startsWith(q));
  return ITEMS.filter((item) => !item.notIn?.some((name) => editor.isActive(name)))
    .filter((item) => ` ${item.title} ${item.words ?? ''}`.toLowerCase().includes(` ${q}`))
    .sort((a, b) => late(a) - late(b));
}

/** Typing / at the start of a line or after a space offers everything that can be inserted. */
export const SlashMenu = Extension.create<Options>({
  name: 'slashMenu',
  addOptions: () => ({ onMath: () => {}, onImage: () => {}, onDiagram: () => {} }),
  addProseMirrorPlugins() {
    return [
      Suggestion<Item, Item>({
        pluginKey: new PluginKey('slashMenu'),
        editor: this.editor,
        char: '/',
        floatingUi: { middleware: [shift({ padding: 8 })] },
        items: ({ query }) => search(this.editor, query),
        // Not in code or section headings, which hold only text.
        allow: ({ state, range }) => {
          const { type } = state.doc.resolve(range.from).parent;
          return !!type.contentMatch.matchType(state.schema.nodes.math);
        },
        command: ({ editor, range, props: item }) => {
          editor.chain().focus().deleteRange(range).run();
          item.run(editor, this.options);
        },
        render: () => popupMenu<Item>(this.editor.view.dom, 'Insert', ({ title, detail }) => ({ title, detail })),
      }),
    ];
  },
});
