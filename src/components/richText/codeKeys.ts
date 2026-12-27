import { Extension, type Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';
import { languageFrom } from '../../lib/languages';
import { ITEMS, nextItem } from './listCode';

const INDENT = '    ';

/** Indents every line the selection touches, or takes that back. */
function shiftLines({ state, view }: Editor, out: boolean) {
  const { $from, from, to } = state.selection;
  const { tr } = state;
  let line = $from.start();
  for (const text of $from.parent.textContent.split('\n')) {
    if (line <= to && line + text.length >= from) {
      const at = tr.mapping.map(line);
      if (!out) tr.insertText(INDENT, at);
      else tr.delete(at, at + Math.min(text.length - text.trimStart().length, INDENT.length));
    }
    line += text.length + 1;
  }
  view.dispatch(tr);
  return true;
}

/** Makes a line of ``` in a list, with or without a language, a code block. Elsewhere the code block does that. */
function fence(editor: Editor) {
  const { $from, empty } = editor.state.selection;
  const { textContent: text, type } = $from.parent;
  const [, language] = (empty && type.name === 'paragraph' && $from.parentOffset === text.length && text.match(/^```([\w+#-]*)$/)) || [];
  if (language === undefined || $from.depth < 2 || !ITEMS.includes($from.node(-1).type.name)) return false;
  return editor
    .chain()
    .deleteRange({ from: $from.start(), to: $from.end() })
    .setCodeBlock({ language: languageFrom(language) as string })
    .run();
}

/** What keys do in code, where the code block or the list around it would do something else. */
export const CodeKeys = Extension.create({
  name: 'codeKeys',
  // Ahead of both of those.
  priority: 160,
  addKeyboardShortcuts() {
    const { editor } = this;
    const at = () => {
      const { $from, $to, empty } = editor.state.selection;
      if (!$from.parent.type.spec.code) return null;
      const inItem = $from.depth > 1 && ITEMS.includes($from.node(-1).type.name);
      return { $from, empty, inItem, inside: $from.sameParent($to), atEnd: empty && $from.parentOffset === $from.parent.content.size };
    };
    const tab = (out: boolean) => () => {
      const code = at();
      if (!code || code.empty) return false;
      if (code.inside) return shiftLines(editor, out);
      // The code block would put the text of everything selected in the code.
      for (const item of ITEMS) if (out ? editor.commands.liftListItem(item) : editor.commands.sinkListItem(item)) break;
      return true;
    };
    return {
      // A list would start its next item.
      Enter: () => {
        const code = at();
        if (!code) return fence(editor);
        if (!code.inItem || !code.inside) return false;
        // After two empty lines it leaves the code.
        if (code.atEnd && code.$from.parent.textContent.endsWith('\n\n')) return nextItem(editor, code.$from.depth - 1, 2);
        return editor.commands.newlineInCode();
      },
      'Shift-Enter': () => !!at() && editor.commands.newlineInCode(),
      // The code block adds a line below itself when it is the last thing in its item.
      ArrowDown: () => {
        const code = at();
        if (!code?.atEnd || !code.inItem) return false;
        const next = Selection.findFrom(editor.state.doc.resolve(code.$from.after()), 1);
        if (next) editor.view.dispatch(editor.state.tr.setSelection(next).scrollIntoView());
        return !!next;
      },
      Backspace: () => {
        const code = at();
        return !!code?.inItem && code.$from.parent.content.size === 0 && editor.commands.setNode('paragraph');
      },
      Tab: tab(false),
      'Shift-Tab': tab(true),
    };
  },
});
