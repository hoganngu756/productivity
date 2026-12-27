import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import type { ImageStore } from '../../lib/images';
import { Picture, imageSize, pictureView, place } from './picture';

/** The diagram being drawn. */
export interface DiagramTarget {
  /** Its picture, which has the drawing inside it. Null for a new one. */
  id: string | null;
  /** Where it is, or where a new one goes. */
  pos: number;
}

export interface Drawing {
  /** A PNG that also holds the shapes, so that it can be opened again. */
  blob: Blob;
  /** As shown, in pixels. */
  width: number;
  height: number;
  /** The labels in it, for search. */
  text: string;
}

interface Options {
  images: ImageStore;
  /** Opens the drawing window. */
  onEdit: (target: DiagramTarget) => void;
}

/** A drawing, kept and shown as an image. Click it, or press Enter on it, to change it. */
export const Diagram = Picture.extend<Options>({
  name: 'diagram',
  addOptions() {
    return { images: this.parent!().images, onEdit: () => {} };
  },
  addAttributes() {
    return { ...this.parent?.(), text: { default: '', rendered: false } };
  },
  parseHTML: () => [
    {
      tag: 'img[data-diagram]',
      priority: 60,
      getAttrs: (el) => ({
        id: el.getAttribute('data-diagram'),
        text: el.getAttribute('data-text') ?? '',
        ...imageSize(el),
      }),
    },
  ],
  renderHTML: ({ node }) => {
    const { id, text, width, naturalWidth, naturalHeight } = node.attrs;
    return ['img', { 'data-diagram': id, 'data-text': text, 'data-width': width, width: naturalWidth, height: naturalHeight }];
  },
  renderText: ({ node }) => node.attrs.text,

  addNodeView() {
    const { images, onEdit } = this.options;
    return (props) => {
      const { id, text } = props.node.attrs;
      return pictureView(props, {
        images,
        alt: text ? `Diagram: ${text}` : 'Diagram',
        onOpen: (pos) => onEdit({ id, pos }),
      });
    };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection } = this.editor.state;
        if (!(selection instanceof NodeSelection) || selection.node.type !== this.type) return false;
        this.options.onEdit({ id: selection.node.attrs.id, pos: selection.from });
        return true;
      },
    };
  },
});

/** Puts a finished drawing in the text. `id` is its new picture; null, for an empty one, takes the diagram out. */
export function saveDiagram(editor: Editor, target: DiagramTarget, id: string | null, drawing: Drawing | null) {
  const { state, view } = editor;
  const attrs = id && drawing && { id, text: drawing.text, naturalWidth: drawing.width, naturalHeight: drawing.height };
  if (target.id === null) {
    if (attrs) place(editor, target.pos, [state.schema.nodes.diagram.create(attrs)]);
    return;
  }
  // Another tab can have changed the text in the meantime.
  let at: number | null = null;
  state.doc.descendants((node, pos) => {
    if (node.type.name === 'diagram' && node.attrs.id === target.id && (at === null || pos === target.pos)) at = pos;
  });
  if (at !== null) {
    const node = state.doc.nodeAt(at)!;
    view.dispatch(
      attrs ? state.tr.setNodeMarkup(at, undefined, { ...node.attrs, ...attrs }) : state.tr.delete(at, at + node.nodeSize),
    );
  } else if (attrs) place(editor, target.pos, [state.schema.nodes.diagram.create(attrs)]);
}
