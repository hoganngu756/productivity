import type { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import { useMedia } from '../../lib/useMedia';

interface Heading {
  pos: number;
  level: number;
  text: string;
}

/** Shorter notes don't need one. */
const MIN_HEADINGS = 3;

function headingsIn(editor: Editor): Heading[] {
  const found: Heading[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'heading') return !node.isTextblock;
    const text = node.textContent.trim();
    if (text) found.push({ pos, level: Number(node.attrs.level), text });
    return false;
  });
  return found;
}

/** Scrolls to a heading, opening the sections it's folded in, and puts the cursor at its end. */
function goTo(editor: Editor, pos: number) {
  const { view, state } = editor;
  const node = state.doc.nodeAt(pos);
  const el = view.nodeDOM(pos);
  if (!node || !(el instanceof HTMLElement)) return;
  for (let parent = el.parentElement; parent && parent !== view.dom; parent = parent.parentElement) {
    if (parent.dataset.type === 'details' && !parent.classList.contains('is-open')) {
      parent.querySelector<HTMLButtonElement>(':scope > button')?.click();
    }
  }
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 1 + node.content.size)));
  // On phones that would open the keyboard over the text.
  if (!window.matchMedia?.('(hover: none)').matches) view.focus();
  // The toolbar stays on top of the text.
  const toolbar = view.dom.closest('.rich-editor')?.querySelector<HTMLElement>('.toolbar')?.offsetHeight ?? 0;
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - toolbar - 16);
}

/** The headings of a longer text: beside it when there's room, else folded above it. */
export function Outline({ editor }: { editor: Editor }) {
  const headings = useEditorState({ editor, selector: ({ editor: e }) => headingsIn(e) });
  const beside = useMedia('(min-width: 1280px)');
  if (headings.length < MIN_HEADINGS) return null;

  const top = Math.min(...headings.map((h) => h.level));
  const list = (
    <ul>
      {headings.map(({ pos, level, text }) => (
        <li key={pos} style={{ paddingLeft: `${(level - top) * 12}px` }}>
          <button type="button" onClick={() => goTo(editor, pos)}>
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
  return beside ? (
    <nav className="outline outline--beside" aria-label="Outline">
      <div>
        <p className="outline__title">Outline</p>
        {list}
      </div>
    </nav>
  ) : (
    <nav className="outline" aria-label="Outline">
      <details>
        <summary>Outline</summary>
        {list}
      </details>
    </nav>
  );
}
