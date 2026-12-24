import type { AnyExtension, Editor } from '@tiptap/core';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';

/** Text folded under a heading. Always closed at first; opening one isn't an edit, so it isn't saved. */
export const SECTIONS: AnyExtension[] = [
  Details.configure({
    renderToggleButton: ({ element, isOpen }) => {
      element.setAttribute('aria-label', isOpen ? 'Collapse section' : 'Expand section');
      element.setAttribute('aria-expanded', String(isOpen));
    },
  }),
  DetailsSummary,
  DetailsContent,
];

/** Folds the selected lines into a section, left open to go on writing, or turns the section back into text. */
export function toggleSection(editor: Editor) {
  if (editor.isActive('details')) return void editor.chain().focus().unsetDetails().run();
  if (!editor.chain().focus().setDetails().run()) return;
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const el = node instanceof Element ? node : node.parentElement;
  el?.closest('[data-type="details"]')?.querySelector<HTMLButtonElement>(':scope > button')?.click();
}
