import { Extension, type Editor } from '@tiptap/core';
import type { NodeType, ResolvedPos } from '@tiptap/pm/model';
import { liftListItem, sinkListItem } from '@tiptap/pm/schema-list';
import { EditorState, NodeSelection, TextSelection, type Command } from '@tiptap/pm/state';
import { ITEMS } from './listCode';
import { DEEPEST } from './listIndent';

/** Selected items next to each other in the same list: where the list, the first and the last of them start. */
type Run = { list: number; first: number; last: number };

const inTable = ($pos: ResolvedPos) => Array.from({ length: $pos.depth }, (_, i) => $pos.node(i + 1)).some((node) => node.type.name === 'table');

/** The items the selection touches, leaving out those inside another one of them, as they move along with it. */
function selectedRuns({ doc, selection: { from, to } }: EditorState): Run[] {
  const items = new Set<number>();
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === 'table') return false;
    // Dragging down to the start of a line doesn't show it as selected.
    if (!node.isTextblock || (node.content.size > 0 && to === pos + 1)) return true;
    const $pos = doc.resolve(pos);
    for (let depth = $pos.depth; depth > 0; depth--) {
      if (!ITEMS.includes($pos.node(depth).type.name)) continue;
      items.add($pos.before(depth));
      break;
    }
    return false;
  });
  const runs = new Map<number, Run>();
  for (const item of [...items].sort((a, b) => a - b)) {
    const $item = doc.resolve(item);
    let covered = false;
    for (let depth = $item.depth; depth > 0; depth--) covered ||= items.has($item.before(depth));
    if (covered) continue;
    const list = $item.before();
    runs.set(list, { list, first: runs.get(list)?.first ?? item, last: item });
  }
  return [...runs.values()];
}

/** Moves every selected item in or out by one. False when none are selected. */
function shiftItems({ state, view }: Editor, out: boolean) {
  const runs = selectedRuns(state);
  if (runs.length === 0) return false;
  const { tr } = state;
  const run = (command: (item: NodeType) => Command, { first, last }: Run) => {
    // The inside of the first line of an item is two further than the item.
    const selection = TextSelection.create(tr.doc, first + 2, last + 2);
    const item = tr.doc.nodeAt(first)!.type;
    return command(item)(EditorState.create({ doc: tr.doc, selection }), (made) => made.steps.forEach((step) => tr.step(step)));
  };
  // From the last to the first, so that the places of those still to come stay right.
  for (const items of [...runs].reverse()) {
    const { indent } = tr.doc.nodeAt(items.list)!.attrs;
    const nested = ITEMS.includes(tr.doc.resolve(items.list).parent.type.name);
    if (out) {
      if (indent > 0) tr.setNodeAttribute(items.list, 'indent', indent - 1);
      // Further out than this is out of the list. That would leave some with a bullet and others without.
      else if (nested || runs.length === 1) run(liftListItem, items);
    } else if (!run(sinkListItem, items) && indent < DEEPEST && (!nested || runs.length === 1)) {
      // With nothing above to go under, the list itself moves. Not when others are about to join it: they'd move twice.
      tr.setNodeAttribute(items.list, 'indent', indent + 1);
    }
  }
  if (tr.docChanged) view.dispatch(tr.scrollIntoView());
  return true;
}

/** Tab and Shift+Tab with more than one line selected move all the list items in it. */
export const SelectionIndent = Extension.create({
  name: 'selectionIndent',
  // Ahead of the code and the list items, which look only at where the selection starts.
  priority: 170,
  addKeyboardShortcuts() {
    const shift = (out: boolean) => () => {
      const { selection } = this.editor.state;
      const { $from, $to } = selection;
      if (selection.empty || selection instanceof NodeSelection || ($from.sameParent($to) && $from.parent.isTextblock)) return false;
      return !inTable($from) && !inTable($to) && shiftItems(this.editor, out);
    };
    return { Tab: shift(false), 'Shift-Tab': shift(true) };
  },
});
