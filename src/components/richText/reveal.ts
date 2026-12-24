import type { EditorView } from '@tiptap/pm/view';

/** Opens the sections that the element at `pos` is folded in. */
export function unfold(view: EditorView, pos: number) {
  const el = view.nodeDOM(pos);
  for (let parent = el?.parentElement; parent && parent !== view.dom; parent = parent.parentElement) {
    if (parent.dataset.type === 'details' && !parent.classList.contains('is-open')) {
      parent.querySelector<HTMLButtonElement>(':scope > button')?.click();
    }
  }
}
