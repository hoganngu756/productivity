import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { highlightTree } from '@lezer/highlight';
import { LANGUAGE_SUPPORT, codeHighlighter } from '../../lib/codeLanguages';
import { languageFrom } from '../../lib/languages';

type Span = { from: number; to: number; classes: string };
/** Documents share the nodes an edit didn't touch, so only the code block being typed in is parsed again. */
const known = new WeakMap<Node, Span[]>();

function colorsOf(block: Node): Span[] {
  const seen = known.get(block);
  if (seen) return seen;
  const spans: Span[] = [];
  const language = languageFrom(block.attrs.language);
  if (language) {
    const tree = LANGUAGE_SUPPORT[language]().language.parser.parse(block.textContent);
    highlightTree(tree, codeHighlighter, (from, to, classes) => spans.push({ from, to, classes }));
  }
  known.set(block, spans);
  return spans;
}

function decorate(doc: Node): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock') return;
    for (const { from, to, classes } of colorsOf(node)) {
      decorations.push(Decoration.inline(pos + 1 + from, pos + 1 + to, { class: classes }));
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

/** Colors code blocks like the code editor does. Only for display; nothing is added to the text. */
export const CodeColors = Extension.create({
  name: 'codeColors',
  addProseMirrorPlugins() {
    const key = new PluginKey<DecorationSet>('codeColors');
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_, { doc }) => decorate(doc),
          apply: (tr, old) => (tr.docChanged ? decorate(tr.doc) : old),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
    ];
  },
});
