import { Extension, type Editor } from '@tiptap/core';
import { ITEMS, inCode } from './listCode';

const LISTS = ['bulletList', 'orderedList', 'taskList'];
export const DEEPEST = 6;
/** As far as a list inside another one is moved in, in px. */
const STEP = 24;

/**
 * Moves the whole list in or out, for a bullet with nothing above it to go under. False when there is no list
 * here, or no further to go.
 */
export function shiftList(editor: Editor, by: 1 | -1) {
  const { state, view } = editor;
  const { $from } = state.selection;
  let depth = $from.depth;
  while (depth > 0 && !LISTS.includes($from.node(depth).type.name)) depth--;
  if (depth === 0 || (by === 1 && $from.index(depth) > 0)) return false;
  const indent = $from.node(depth).attrs.indent + by;
  if (indent < 0 || indent > DEEPEST) return false;
  view.dispatch(state.tr.setNodeAttribute($from.before(depth), 'indent', indent));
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
      Tab: () => usable() && (sink() || shiftList(editor, 1)),
      'Shift-Tab': () => usable() && (shiftList(editor, -1) || lift()),
    };
  },
});
