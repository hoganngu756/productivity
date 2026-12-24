import { Node, mergeAttributes, type Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { drawMath } from './latex';

/** The formula being written. */
export interface MathTarget {
  /** Where it is, or null for a new one. */
  pos: number | null;
  /** As typed. */
  source: string;
}

interface Options {
  /** Asks for the formula's text. */
  onEdit: (target: MathTarget) => void;
}

/** A formula in a line of text. Click it, or press Enter on it, to change it. */
export const MathFormula = Node.create<Options>({
  name: 'math',
  group: 'inline',
  inline: true,
  atom: true,
  addOptions: () => ({ onEdit: () => {} }),
  addAttributes: () => ({ source: { default: '', rendered: false } }),
  parseHTML: () => [{ tag: 'span[data-math]', getAttrs: (el) => ({ source: el.getAttribute('data-math') }) }],
  renderHTML: ({ node, HTMLAttributes }) => [
    'span',
    mergeAttributes(HTMLAttributes, { 'data-math': node.attrs.source }),
    node.attrs.source,
  ],
  renderText: ({ node }) => node.attrs.source,

  addNodeView() {
    return ({ node, getPos }) => {
      const dom = document.createElement('span');
      dom.className = 'math';
      dom.title = 'Click to edit';
      drawMath(dom, node.attrs.source);
      dom.addEventListener('click', () => this.options.onEdit({ pos: getPos() ?? null, source: node.attrs.source }));
      return { dom, ignoreMutation: () => true };
    };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection } = this.editor.state;
        if (!(selection instanceof NodeSelection) || selection.node.type !== this.type) return false;
        this.options.onEdit({ pos: selection.from, source: selection.node.attrs.source });
        return true;
      },
    };
  },
});

/** A new formula, starting from the selected text. */
export function newMath(editor: Editor): MathTarget {
  const { from, to } = editor.state.selection;
  return { pos: null, source: editor.state.doc.textBetween(from, to, ' ').trim() };
}

/** Puts the formula in the text. An empty one is removed. */
export function saveMath(editor: Editor, pos: number | null, source: string) {
  const at = pos !== null && editor.state.doc.nodeAt(pos)?.type.name === 'math' ? pos : null;
  const chain = editor.chain().focus();
  if (at !== null) chain.deleteRange({ from: at, to: at + 1 });
  if (source) chain.insertContentAt(at ?? editor.state.selection, { type: 'math', attrs: { source } });
  chain.run();
}
