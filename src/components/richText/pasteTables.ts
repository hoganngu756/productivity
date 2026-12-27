import type { AnyExtension } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { fromMarkdown } from './fromMarkdown';

/** The line under a table's headings, such as |---|:--:| or ---|---. */
const DIVIDER = /^[ \t]*(?=.*\|)\|?([ \t]*:?-+:?[ \t]*\|)*([ \t]*:?-+:?[ \t]*)?$/;

const hasTable = (text: string) => {
  const lines = text.split(/\r?\n/);
  return lines.some((line, i) => i > 0 && lines[i - 1].includes('|') && DIVIDER.test(line));
};

/**
 * The copy button of a chat with an LLM gives Markdown. When it has a table, it is pasted formatted. A table
 * copied as it looks on a page is already one, and the editor takes it from there.
 */
export function pasteTables(view: EditorView, event: ClipboardEvent, extensions: AnyExtension[]) {
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (!hasTable(text) || /<table/i.test(event.clipboardData?.getData('text/html') ?? '')) return false;
  const { $from } = view.state.selection;
  // Code and section headings hold only text, and a table has no tables in its cells.
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.spec.tableRole) return false;
  }
  if ($from.parent.type.spec.code || $from.parent.type.name === 'detailsSummary') return false;
  try {
    const doc = view.state.schema.nodeFromJSON(fromMarkdown(text, extensions));
    doc.check();
    view.dispatch(view.state.tr.replaceSelection(doc.slice(0)).scrollIntoView());
    return true;
  } catch {
    return false;
  }
}
