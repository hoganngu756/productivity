import { Extension, getTextBetween, getTextSerializersFromSchema, type Editor } from '@tiptap/core';
import { NodeSelection, Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { findWords, untilNextAction } from '../../lib/jump';
import { bestLine } from '../../lib/search';
import { unfold } from './reveal';

const key = new PluginKey<DecorationSet>('found');

/** Marks what a search found. Not part of the text. */
export const Found = Extension.create({
  name: 'found',
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key,
      state: {
        init: () => DecorationSet.empty,
        apply: (tr, old) => (tr.getMeta(key) as DecorationSet | undefined) ?? old.map(tr.mapping, tr.doc),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
  ],
});

/** Clears the marks when you do something. */
const clearLater = (editor: Editor) =>
  untilNextAction(() => {
    if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(key, DecorationSet.empty));
  });

/** For a diagram, whose labels are part of a picture. */
function showBlock(editor: Editor, pos: number) {
  const { view } = editor;
  unfold(view, pos);
  const { doc, tr } = view.state;
  const marks = DecorationSet.create(doc, [Decoration.node(pos, pos + 1, { class: 'found-block' })]);
  view.dispatch(tr.setMeta(key, marks).setSelection(NodeSelection.create(doc, pos)).setMeta('addToHistory', false));
  const el = view.nodeDOM(pos);
  if (el instanceof HTMLElement) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 4);
  clearLater(editor);
}

/** Scrolls to the line with the most of `words`, and marks them there until you do something. */
export function showFound(editor: Editor, words: string[]) {
  const { state, view } = editor;
  const textSerializers = getTextSerializersFromSchema(state.schema);
  // The same lines that search looks at.
  const lines: { text: string; pos: number; start: number }[] = [];
  state.doc.descendants((node, pos) => {
    if (!node.isTextblock && !node.isAtom) return true;
    const whole = { from: pos, to: pos + node.nodeSize };
    // As shown: math and links are one character long in the document, but have text of their own.
    const shown = getTextBetween(state.doc, whole, { textSerializers }).split('\n');
    let start = pos + 1;
    node.textBetween(0, node.content.size, undefined, (leaf) => (leaf.type.name === 'hardBreak' ? '\n' : '\ufffc'))
      .split('\n')
      .forEach((text, i) => {
        lines.push({ text: shown[i] ?? text, pos, start });
        start += text.length + 1;
      });
    return false;
  });
  const line = lines[bestLine(lines.map((l) => l.text), words)];
  if (!line) return;

  const block = state.doc.nodeAt(line.pos)!;
  if (block.isAtom) return showBlock(editor, line.pos);
  const text = block
    .textBetween(line.start - line.pos - 1, block.content.size, undefined, (leaf) => (leaf.type.name === 'hardBreak' ? '\n' : '\ufffc'))
    .split('\n')[0];
  const found = findWords(text, words);
  const at = line.start + Math.min(text.length, ...found.map(({ from }) => from));
  unfold(view, line.pos);
  const marks = found.map(({ from, to }) => Decoration.inline(line.start + from, line.start + to, { class: 'found' }));
  view.dispatch(
    view.state.tr
      .setMeta(key, DecorationSet.create(view.state.doc, marks))
      // Where Tab or a click on the toolbar goes on from.
      .setSelection(TextSelection.create(view.state.doc, at))
      .setMeta('addToHistory', false),
  );
  // A third of the way down, clear of the toolbar.
  window.scrollTo(0, view.coordsAtPos(at).top + window.scrollY - window.innerHeight / 3);
  clearLater(editor);
}
