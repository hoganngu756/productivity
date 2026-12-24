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

const svg = (path: string) =>
  `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="${path}" /></svg>`;
const COPY = svg('M7.5 7.5h9v9h-9zM12.5 7.5v-4h-9v9h4');
const DONE = svg('m4 10.5 4 4 8-9');

/** The block with a button that copies its code. */
function codeBlockView() {
  const dom = document.createElement('pre');
  const contentDOM = document.createElement('code');
  const button = document.createElement('button');
  let timer = 0;
  const show = (label: string, icon: string) => {
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = icon;
  };
  show('Copy code', COPY);
  button.type = 'button';
  button.contentEditable = 'false';
  // Leaves the cursor where it is.
  button.addEventListener('mousedown', (e) => e.preventDefault());
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(contentDOM.textContent ?? '');
      show('Copied', DONE);
    } catch {
      show('Couldn’t copy', COPY);
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => show('Copy code', COPY), 2000);
  });
  dom.append(button, contentDOM);
  return {
    dom,
    contentDOM,
    ignoreMutation: (mutation: { target: globalThis.Node }) => button.contains(mutation.target),
    stopEvent: (e: Event) => button.contains(e.target as globalThis.Node),
    destroy: () => window.clearTimeout(timer),
  };
}

/** Colors code blocks like the code editor does, and adds a copy button. Only for display; nothing is added to the text. */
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
        props: { decorations: (state) => key.getState(state), nodeViews: { codeBlock: codeBlockView } },
      }),
    ];
  },
});
