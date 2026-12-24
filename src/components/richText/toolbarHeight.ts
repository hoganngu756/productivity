import type { EditorView } from '@tiptap/pm/view';

/** How much of the top of the window the toolbar covers while you scroll through the text. */
export const toolbarHeight = (view: EditorView) =>
  view.dom.closest('.rich-editor')?.querySelector<HTMLElement>('.toolbar')?.offsetHeight ?? 0;

/** The same for the bottom, where the warning about unsaved changes shows, a little above the edge. */
export function alertHeight(view: EditorView) {
  const alert = view.dom.closest('.page')?.querySelector<HTMLElement>('.page__alert');
  return alert ? alert.offsetHeight + parseFloat(getComputedStyle(alert).bottom || '0') : 0;
}
