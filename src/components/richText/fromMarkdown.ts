import type { AnyExtension, JSONContent } from '@tiptap/core';
import { MarkdownManager } from '@tiptap/markdown';
import { languageFrom } from '../../lib/languages';

/**
 * Turns a note from before the rich text editor, written in Markdown, into a document. `extensions` must know
 * all six heading levels; the editor has three, so the smaller ones become the third.
 */
export function fromMarkdown(markdown: string, extensions: AnyExtension[]): JSONContent {
  const text = markdown
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
    // The editor has no footnotes; escaped, they stay as text instead of turning into odd links. Not in code.
    .map((part, i) => (i % 2 === 0 ? part.replaceAll('[^', '\\[^') : part))
    .join('');
  return tidy(new MarkdownManager({ extensions }).parse(text));
}

function tidy(node: JSONContent): JSONContent {
  const next = { ...node };
  if (node.type === 'heading') next.attrs = { ...node.attrs, level: Math.min(Number(node.attrs?.level) || 1, 3) };
  if (node.type === 'codeBlock') next.attrs = { ...node.attrs, language: languageFrom(node.attrs?.language) ?? null };
  if (node.content) next.content = node.content.map(tidy);
  return next;
}
