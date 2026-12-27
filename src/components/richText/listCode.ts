import type { Node } from '@tiptap/core';

/**
 * Lets a list item begin with code. Without that, making its line a code block takes it out of the list.
 * Enter then has to add a line to the code, where it would otherwise start the next item.
 */
export const startsWithCode = <O, S>(item: Node<O, S>) =>
  item.extend({
    content: '(paragraph | codeBlock) block*',
    addKeyboardShortcuts() {
      const usual = this.parent?.() ?? {};
      return {
        ...usual,
        Enter: (props) => {
          const { $from, empty } = this.editor.state.selection;
          if (!$from.parent.type.spec.code) return usual.Enter?.(props) ?? false;
          // Enter after two empty lines leaves the code, which the code block sees to.
          const leaving = empty && $from.parentOffset === $from.parent.content.size && $from.parent.textContent.endsWith('\n\n');
          return !leaving && this.editor.commands.newlineInCode();
        },
      };
    },
  });
