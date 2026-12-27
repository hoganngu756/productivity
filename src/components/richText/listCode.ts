import type { Editor, Node } from '@tiptap/core';
import { TextSelection, type EditorState } from '@tiptap/pm/state';

export const ITEMS = ['listItem', 'taskItem'];

/** Whether Tab is for the code: the cursor is in it, past the very start, or some of it is selected. */
export function inCode({ selection: { $from, $to, empty } }: EditorState) {
  return !!$from.parent.type.spec.code && $from.sameParent($to) && !(empty && $from.parentOffset === 0);
}

/** Starts an item below the one at `depth`, taking away `$from.pos - extra` up to the cursor first. */
export function nextItem({ state, view }: Editor, depth: number, extra = 0) {
  const { $from } = state.selection;
  const tr = state.tr;
  if (extra) tr.delete($from.pos - extra, $from.pos);
  const after = tr.mapping.map($from.after(depth));
  tr.insert(after, $from.node(depth).type.createAndFill()!);
  view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1))).scrollIntoView());
  return true;
}

/** Lets a list item begin with code. Without that, making its line a code block takes it out of the list. */
export const startsWithCode = <O, S>(item: Node<O, S>) =>
  item.extend({
    content: '(paragraph | codeBlock) block*',
    addKeyboardShortcuts() {
      const usual = this.parent?.() ?? {};
      return {
        ...usual,
        Tab: (props) => !inCode(this.editor.state) && (usual.Tab?.(props) ?? false),
        'Shift-Tab': (props) => !inCode(this.editor.state) && (usual['Shift-Tab']?.(props) ?? false),
      };
    },
  });
