import { Extension, type Editor } from '@tiptap/core';
import type { Transaction } from '@tiptap/pm/state';
import { ITEMS, inCode } from './listCode';

const LISTS = ['bulletList', 'orderedList', 'taskList'];
export const DEEPEST = 6;
/** As far as a list inside another one is moved in, in px. */
const STEP = 24;

/** Items next to each other in the same list: where the list, the first and the last of them start. */
export type Run = { list: number; first: number; last: number };

/**
 * Moves the items in or out where they are, as a list of their own when others in it stay. Lists that end up
 * equally far in become one again. False when there is no further to go.
 */
export function moveItems(tr: Transaction, { list, first, last }: Run, by: 1 | -1) {
  const indent = tr.doc.nodeAt(list)!.attrs.indent + by;
  if (indent < 0 || indent > DEEPEST) return false;
  const after = last + tr.doc.nodeAt(last)!.nodeSize;
  if (tr.doc.resolve(after).nodeAfter) tr.split(after);
  let start = list;
  if (tr.doc.resolve(first).nodeBefore) {
    tr.split(first);
    start = first + 1;
  }
  tr.setNodeAttribute(start, 'indent', indent);
  const moved = tr.doc.nodeAt(start)!;
  const end = start + moved.nodeSize;
  if (tr.doc.resolve(end).nodeAfter?.sameMarkup(moved)) tr.join(end);
  if (tr.doc.resolve(start).nodeBefore?.sameMarkup(moved)) tr.join(start);
  return true;
}

/** Moves the bullet in when it has nothing above it to go under, or out when its list was moved in. False otherwise. */
export function shiftItem(editor: Editor, by: 1 | -1) {
  const { state, view } = editor;
  const { $from } = state.selection;
  let depth = $from.depth;
  while (depth > 0 && !LISTS.includes($from.node(depth).type.name)) depth--;
  if (depth === 0 || (by === 1 && $from.index(depth) > 0)) return false;
  const item = $from.posAtIndex($from.index(depth), depth);
  const { tr } = state;
  if (!moveItems(tr, { list: $from.before(depth), first: item, last: item }, by)) return false;
  view.dispatch(tr.scrollIntoView());
  return true;
}

export const ListIndent = Extension.create({
  name: 'listIndent',
  // Ahead of the list items, whose Shift+Tab would take the bullet away. For Tab, they are asked first.
  priority: 150,
  addGlobalAttributes: () => [
    {
      types: LISTS,
      attributes: {
        indent: {
          default: 0,
          parseHTML: (el) => Math.min(Math.max(Math.trunc(Number(el.getAttribute('data-indent'))) || 0, 0), DEEPEST),
          renderHTML: ({ indent }) => (indent ? { 'data-indent': indent, style: `margin-left: ${indent * STEP}px` } : {}),
        },
      },
    },
  ],
  addKeyboardShortcuts() {
    const { editor } = this;
    const usable = () => !inCode(editor.state) && !editor.isActive('table');
    const sink = () => ITEMS.some((item) => editor.commands.sinkListItem(item));
    /** The code block would keep it for its lines, of which this is the first, with nothing to take away. */
    const lift = () =>
      editor.isActive('codeBlock') &&
      !editor.state.selection.$from.parent.textContent.startsWith(' ') &&
      ITEMS.some((item) => editor.commands.liftListItem(item));
    return {
      Tab: () => usable() && (sink() || shiftItem(editor, 1)),
      'Shift-Tab': () => usable() && (shiftItem(editor, -1) || lift()),
    };
  },
});
