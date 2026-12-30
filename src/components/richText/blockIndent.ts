import { Extension, type Editor } from '@tiptap/core';
import { NodeSelection, Plugin, type EditorState } from '@tiptap/pm/state';
import { ITEMS, nextItem } from './listCode';
import { shiftItem } from './listIndent';

const LISTS = ['bulletList', 'orderedList', 'taskList'];

/** The code block that is selected as a whole, with where it is. */
function selected({ selection }: EditorState) {
  return selection instanceof NodeSelection && selection.node.type.name === 'codeBlock' ? selection : null;
}

/** Puts the block, with what is up to `end`, at `to`, a position from before that. Keeps the block selected. */
function move(editor: Editor, block: NodeSelection, to: number, { end = block.to, split = false } = {}) {
  const { content } = editor.state.doc.slice(block.from, end);
  const tr = editor.state.tr.delete(block.from, end);
  let at = tr.mapping.map(to);
  if (split) {
    tr.split(at);
    at += 1;
  }
  tr.insert(at, content);
  editor.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, at)).scrollIntoView());
}

/** Under the list above, into its last item. */
function indent(editor: Editor, block: NodeSelection) {
  const before = block.$from.nodeBefore;
  if (before && LISTS.includes(before.type.name)) return move(editor, block, block.from - 2);
  // It is a bullet itself.
  const item = block.$from.parent.type.name;
  if (ITEMS.includes(item) && block.$from.index() === 0 && !editor.commands.sinkListItem(item)) shiftItem(editor, 1);
}

/** Out to after the list it is under, taking along what follows it in its item, as that can't go before it. */
function outdent(editor: Editor, block: NodeSelection) {
  const { $from } = block;
  if (!ITEMS.includes($from.parent.type.name)) return;
  if ($from.index() === 0) {
    if (!shiftItem(editor, -1)) editor.commands.liftListItem($from.parent.type.name);
    return;
  }
  const list = $from.depth - 1;
  const last = $from.index(list) === $from.node(list).childCount - 1;
  move(editor, block, last ? $from.after(list) : $from.after(), { end: $from.end(), split: !last });
}

/** Around a block, in px, where a click still counts as level with it. */
const NEAR = 4;

/** The code block level with the pointer, when the pointer is to one side of it. */
function beside(root: HTMLElement, { clientX: x, clientY: y }: MouseEvent) {
  return [...root.querySelectorAll('pre')].find((pre) => {
    const { top, bottom, left, right } = pre.getBoundingClientRect();
    return y >= top - NEAR && y <= bottom + NEAR && (x < left || x > right);
  });
}

/**
 * Clicking beside a code block selects all of it, and Tab and Shift+Tab then move the block, where with the
 * cursor in the code they indent its lines.
 */
export const BlockIndent = Extension.create({
  name: 'blockIndent',
  // Ahead of the list items, which would move the whole bullet.
  priority: 200,
  addKeyboardShortcuts() {
    const on = (change: typeof indent) => () => {
      const block = selected(this.editor.state);
      if (block) change(this.editor, block);
      return !!block;
    };
    const enter = () => {
      const block = selected(this.editor.state);
      return !!block && ITEMS.includes(block.$from.parent.type.name) && nextItem(this.editor, block.$from.depth);
    };
    return {
      Tab: on(indent),
      'Shift-Tab': on(outdent),
      Enter: enter,
      // It would put a line break in place of the code.
      'Shift-Enter': () => enter() || !!selected(this.editor.state),
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          // It would replace all of the code. Backspace still deletes it.
          handleTextInput: (view) => !!selected(view.state),
          handleDOMEvents: {
            mousedown: (view, event) => {
              if (event.button !== 0 || (event.target as Element).closest('pre, button, input, a')) return false;
              const code = beside(view.dom, event)?.querySelector('code');
              if (!code) return false;
              const at = view.posAtDOM(code, 0) - 1;
              event.preventDefault();
              view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
              view.focus();
              return true;
            },
          },
        },
      }),
    ];
  },
});
