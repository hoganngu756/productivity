import { Node, mergeAttributes, type Editor } from '@tiptap/core';

export const CALLOUTS = ['idea', 'mistake', 'info'] as const;
export type CalloutKind = (typeof CALLOUTS)[number];
export const CALLOUT_LABELS: Record<CalloutKind, string> = { idea: 'Key idea', mistake: 'Common mistake', info: 'Good to know' };
const kindFrom = (v: unknown): CalloutKind => (CALLOUTS.includes(v as CalloutKind) ? (v as CalloutKind) : 'info');

/** A colored box for something that should stand out. Its label shows the kind, and isn't part of the text. */
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes: () => ({ kind: { default: 'info', rendered: false } }),
  parseHTML: () => [
    {
      tag: 'div[data-callout]',
      contentElement: '[data-callout-text]',
      getAttrs: (el) => ({ kind: kindFrom(el.getAttribute('data-callout')) }),
    },
  ],
  renderHTML: ({ node, HTMLAttributes }) => {
    const kind = kindFrom(node.attrs.kind);
    const label = CALLOUT_LABELS[kind];
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-callout': kind, role: 'note', 'aria-label': label }),
      ['span', { class: 'callout__label', contenteditable: 'false' }, label],
      ['div', { 'data-callout-text': '' }, 0],
    ];
  },
});

/** Puts the selected lines in a callout, changes the kind of the one the cursor is in, or with null takes it away. */
export function setCallout(editor: Editor, kind: CalloutKind | null) {
  const chain = editor.chain().focus();
  if (kind === null) chain.command(unwrap).run();
  else if (editor.isActive('callout')) chain.updateAttributes('callout', { kind }).run();
  else chain.wrapIn('callout', { kind }).run();
}

/** Replaces the callout around the cursor with everything in it. */
const unwrap: Parameters<ReturnType<Editor['chain']>['command']>[0] = ({ tr }) => {
  const { $from } = tr.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name !== 'callout') continue;
    const start = $from.start(depth);
    const range = tr.doc.resolve(start).blockRange(tr.doc.resolve($from.end(depth)), (parent) => parent === node);
    if (range) tr.lift(range, depth - 1);
    return !!range;
  }
  return false;
};
