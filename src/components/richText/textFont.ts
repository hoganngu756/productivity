import { Mark, mergeAttributes, type Editor } from '@tiptap/core';
import { NOTE_FONTS, type NoteFont } from '../../lib/noteFont';

/** Default for anything unknown, such as a font from a newer version. */
const fontFrom = (v: unknown): NoteFont => (NOTE_FONTS.includes(v as NoteFont) ? (v as NoteFont) : 'default');

/** Text in another font than the rest. In the default one, it has no mark. global.css has what each looks like. */
export const TextFont = Mark.create({
  name: 'font',
  addAttributes: () => ({ name: { default: 'default', rendered: false } }),
  parseHTML: () => [{ tag: 'span[data-text-font]', getAttrs: (el) => ({ name: fontFrom(el.getAttribute('data-text-font')) }) }],
  renderHTML: ({ mark, HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { 'data-text-font': fontFrom(mark.attrs.name) }), 0],
});

/** The font of the selected text, or of what you'd type next. Null when there are several. */
export function fontAt({ state }: Editor): NoteFont | null {
  const { from, to, empty, $from } = state.selection;
  const { font } = state.schema.marks;
  if (empty) return fontFrom(font.isInSet(state.storedMarks ?? $from.marks())?.attrs.name);
  const found = new Set<NoteFont>();
  state.doc.nodesBetween(from, to, (node, _pos, parent) => {
    // Code has a font of its own.
    if (node.isText && parent?.type.allowsMarkType(font)) found.add(fontFrom(font.isInSet(node.marks)?.attrs.name));
  });
  if (found.size > 1) return null;
  return [...found][0] ?? 'default';
}

/** For the selected text, or for what you type next. */
export function setFont(editor: Editor, name: NoteFont) {
  const chain = editor.chain().focus();
  if (name === 'default') chain.unsetMark('font').run();
  else chain.setMark('font', { name }).run();
}
