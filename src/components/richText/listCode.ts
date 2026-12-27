import type { Editor, Node } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

/** Takes away the empty lines that asked to leave, and starts the next item below this one. */
function nextItem(editor: Editor) {
  const { state, view } = editor;
  const { $from } = state.selection;
  const item = $from.node(-1).type;
  const tr = state.tr.delete($from.pos - 2, $from.pos);
  const after = tr.mapping.map($from.after(-1));
  tr.insert(after, item.createAndFill()!);
  view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(after + 1))).scrollIntoView());
  return true;
}

/**
 * Lets a list item begin with code. Without that, making its line a code block takes it out of the list.
 * Enter then has to add a line to the code, where it would otherwise start the next item.
 */
export const startsWithCode = <O, S>(item: Node<O, S>) =>
  item.extend({
    // Ahead of the code block, which would leave the code for a line with no bullet.
    priority: 101,
    content: '(paragraph | codeBlock) block*',
    addKeyboardShortcuts() {
      const usual = this.parent?.() ?? {};
      return {
        ...usual,
        Enter: (props) => {
          const { $from, empty } = this.editor.state.selection;
          if (!$from.parent.type.spec.code) return usual.Enter?.(props) ?? false;
          // Enter after two empty lines leaves the code.
          const leaving = empty && $from.parentOffset === $from.parent.content.size && $from.parent.textContent.endsWith('\n\n');
          if (!leaving) return this.editor.commands.newlineInCode();
          // In a callout or the like inside an item, the code block leaves as usual.
          return $from.node(-1).type.name === this.name && nextItem(this.editor);
        },
      };
    },
  });
