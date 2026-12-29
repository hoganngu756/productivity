import { Extension, Node, mergeAttributes, type Editor, type NodeViewRenderer } from '@tiptap/core';
import { Fragment, type Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin, Selection, TextSelection, type Transaction } from '@tiptap/pm/state';
import { newId } from '../../lib/id';
import { createImageStore, createMemoryRecords, type ImageStore } from '../../lib/images';
import { prepareImage } from '../../lib/prepareImage';

const MIN_WIDTH = 10;
/** Diagrams are pictures too, once drawn. */
const isPicture = (node: PMNode | null | undefined) => ['picture', 'diagram', 'image'].includes(node?.type.name ?? '');
/** Where the size is kept. Images on other websites already have a `width`, in the pixels their page gave them. */
const sizeOf = (node: PMNode) => (node.type.name === 'image' ? 'percent' : 'width');

/** Sets how wide the picture at `pos` is, in percent of the text. Null means its own size. */
export function resizePicture(editor: Editor, pos: number, width: number | null) {
  // Unlike replacing the node, this keeps it selected.
  const node = editor.state.doc.nodeAt(pos);
  if (node && isPicture(node)) editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, sizeOf(node), width));
}

/** The sizes in an image tag that came from here. */
export const imageSize = (el: Element) => {
  const size = (name: string) => Number(el.getAttribute(name)) || null;
  return { width: size('data-width'), naturalWidth: size('width'), naturalHeight: size('height') };
};

/** An image kept in this browser. The document only holds its id. Drag its edge to change its size. */
export const Picture = Node.create<{ images: ImageStore }>({
  name: 'picture',
  group: 'block',
  atom: true,
  draggable: true,
  addOptions: () => ({ images: createImageStore(createMemoryRecords()) }),
  addAttributes: () => ({
    id: { default: '', rendered: false },
    alt: { default: '', rendered: false },
    /** Percent of the text's width, or null for the image's own size. */
    width: { default: null, rendered: false },
    /** The image's own size in pixels, which holds its place while it loads. */
    naturalWidth: { default: null, rendered: false },
    naturalHeight: { default: null, rendered: false },
  }),
  parseHTML: () => [
    {
      tag: 'img[data-picture]',
      priority: 60,
      getAttrs: (el) => ({
        id: el.getAttribute('data-picture'),
        alt: el.getAttribute('alt') ?? '',
        ...imageSize(el),
      }),
    },
  ],
  renderHTML: ({ node, HTMLAttributes }) => {
    const { id, alt, width, naturalWidth, naturalHeight } = node.attrs;
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        'data-picture': id,
        'data-width': width,
        alt,
        width: naturalWidth,
        height: naturalHeight,
      }),
    ];
  },
  renderText: () => '',

  addNodeView() {
    const { images } = this.options;
    return (props) => pictureView(props, { images, alt: props.node.attrs.alt || 'Image' });
  },
});

interface PictureViewOptions {
  images: ImageStore;
  alt: string;
  /** Called when it's clicked, with where it is. */
  onOpen?: (pos: number) => void;
}

/** An empty image in a frame, with an edge to drag. */
export function resizable(tag: 'div' | 'span', { node, getPos, editor }: Pick<Parameters<NodeViewRenderer>[0], 'node' | 'getPos' | 'editor'>) {
  const dom = document.createElement(tag);
  dom.className = 'picture';
  const img = document.createElement('img');
  // The node is what gets dragged, not the file.
  img.draggable = false;
  // Clicking an image that was still selected from before (as the first thing in a note is when it opens) would
  // put the cursor in the text below it. Letting go of it first makes the click select it again.
  img.addEventListener('mousedown', () => {
    const pos = getPos();
    const { state, view } = editor;
    if (pos === undefined || view.hasFocus() || selectedPicture(editor)?.pos !== pos) return;
    view.dispatch(state.tr.setSelection(Selection.near(state.doc.resolve(pos + 1))));
  });
  const handle = document.createElement('span');
  handle.className = 'picture__handle';
  dom.append(img, handle);

  let width: number | null = node.attrs[sizeOf(node)];
  const show = (percent: number | null) => {
    dom.style.width = percent ? `${percent}%` : '';
  };
  show(width);

  // Without this the browser starts dragging the whole picture.
  handle.addEventListener('mousedown', (e) => e.preventDefault());
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const from = { x: e.clientX, width: dom.offsetWidth };
    // What percentages are of: the block it's in, past any link around it.
    let block = dom.parentElement!;
    while (getComputedStyle(block).display === 'inline') block = block.parentElement!;
    // Without the padding: in a note that is the wide margins beside the text.
    const { paddingLeft, paddingRight } = getComputedStyle(block);
    const available = block.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0);
    let next = width;
    const move = (m: PointerEvent) => {
      const percent = ((from.width + m.clientX - from.x) / available) * 100;
      next = Math.round(Math.min(100, Math.max(MIN_WIDTH, percent)));
      show(next);
    };
    const stop = (end: PointerEvent) => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      const pos = getPos();
      if (end.type === 'pointerup' && next !== width && pos !== undefined) resizePicture(editor, pos, next);
      else show(width);
    };
    handle.setPointerCapture(e.pointerId);
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  });

  return {
    dom,
    img,
    handle,
    /** Shows a size that was set elsewhere, as in the toolbar. */
    setWidth(next: number | null) {
      width = next;
      show(width);
    },
  };
}

/** Shows the stored image that a node's `id` names, with an edge to drag. */
export function pictureView(
  { node, getPos, editor }: Parameters<NodeViewRenderer>[0],
  { images, alt, onOpen }: PictureViewOptions,
): ReturnType<NodeViewRenderer> {
  const { dom, img, handle, setWidth } = resizable('div', { node, getPos, editor });
  img.alt = alt;
  if (node.attrs.naturalWidth) img.width = node.attrs.naturalWidth;
  if (node.attrs.naturalHeight) img.height = node.attrs.naturalHeight;
  if (onOpen) {
    img.title = 'Click to edit';
    img.addEventListener('click', () => {
      const pos = getPos();
      if (pos !== undefined && img.src) onOpen(pos);
    });
  }
  let url = '';
  let closed = false;
  void images.get(node.attrs.id).then((blob) => {
    if (closed) return;
    if (blob) {
      url = URL.createObjectURL(blob);
      img.src = url;
      return;
    }
    const missing = document.createElement('p');
    missing.className = 'picture__missing';
    missing.textContent = 'This image isn’t in this browser. Importing a backup that has it brings it back.';
    dom.style.width = '';
    dom.replaceChildren(missing);
  });

  return {
    dom,
    update(next) {
      if (next.type !== node.type || next.attrs.id !== node.attrs.id) return false;
      if (img.isConnected) setWidth(next.attrs.width);
      return true;
    },
    stopEvent: (e) => e.target === handle,
    ignoreMutation: () => true,
    destroy() {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    },
  };
}

/** Puts pictures at `pos`, or below the block there when they can't go inside it, and the cursor under them. */
export function place(editor: Editor, pos: number, pictures: PMNode[]) {
  const { tr, schema } = editor.state;
  const $pos = tr.doc.resolve(Math.min(pos, tr.doc.content.size));
  const content = Fragment.from(pictures);
  const { depth, parent } = $pos;
  const index = depth > 0 ? $pos.index(depth - 1) : 0;
  let at: number | null = null;
  if (parent.type.name === 'paragraph' && !parent.childCount && $pos.node(depth - 1).canReplace(index, index + 1, content)) {
    at = $pos.before();
    tr.replaceWith(at, $pos.after(), content);
  } else if (!parent.isTextblock && parent.canReplace($pos.index(), $pos.index(), content)) {
    at = $pos.pos;
    tr.insert(at, content);
  }
  for (let d = depth; at === null && d > 0; d--) {
    const below = $pos.index(d - 1) + 1;
    if (!$pos.node(d - 1).canReplace(below, below, content)) continue;
    at = $pos.after(d);
    tr.insert(at, content);
  }
  if (at === null) return;
  const end = at + content.size;
  if (tr.doc.nodeAt(end)?.type.name !== 'paragraph') tr.insert(end, schema.nodes.paragraph.create());
  editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, end + 1)).scrollIntoView());
  editor.view.focus();
}

/** Stores image files and puts them in the text. `onProblem` gets a sentence about any that couldn't be added. */
export async function addPictures(
  editor: Editor,
  files: readonly File[],
  pos: number,
  images: ImageStore,
  onProblem: (text: string) => void,
) {
  // Follows the spot while the files are read, as you can go on typing.
  let at = pos;
  const follow = ({ transaction }: { transaction: Transaction }) => {
    at = transaction.mapping.map(at);
  };
  editor.on('transaction', follow);
  const pictures: PMNode[] = [];
  const problems: string[] = [];
  for (const file of files) {
    const prepared = await prepareImage(file);
    if ('error' in prepared) {
      problems.push(`“${file.name}” ${prepared.error}.`);
      continue;
    }
    const id = newId();
    if (!(await images.put(id, prepared.blob))) {
      problems.push(`“${file.name}” couldn’t be saved; the browser’s storage may be full or blocked.`);
      continue;
    }
    // Browsers name every pasted picture "image.png".
    const name = file.name.replace(/\.\w+$/, '');
    pictures.push(
      editor.schema.nodes.picture.create({
        id,
        alt: name === 'image' ? '' : name,
        naturalWidth: prepared.width,
        naturalHeight: prepared.height,
      }),
    );
  }
  editor.off('transaction', follow);
  if (editor.isDestroyed) return;
  if (pictures.length > 0) place(editor, at, pictures);
  onProblem(problems.join(' '));
}

/** The image files in a paste or drop. None when they only picture the text that comes with them, as from a spreadsheet. */
function filesIn(data: DataTransfer | null): File[] {
  const html = data?.getData('text/html');
  if (html && new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim()) return [];
  return [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));
}

/** Takes in pasted and dropped image files. */
export const PictureFiles = Extension.create<{ onFiles: (files: File[], pos: number) => void; onProblem: (text: string) => void }>({
  name: 'pictureFiles',
  addOptions: () => ({ onFiles: () => {}, onProblem: () => {} }),
  addProseMirrorPlugins() {
    const { onFiles, onProblem } = this.options;
    return [
      new Plugin({
        props: {
          handlePaste(view, event) {
            const files = filesIn(event.clipboardData);
            if (files.length > 0) onFiles(files, view.state.selection.to);
            return files.length > 0;
          },
          handleDrop(view, event, _slice, moved) {
            if (moved || view.dragging) return false;
            const files = filesIn(event.dataTransfer);
            if (files.length > 0) {
              const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
              onFiles(files, pos ?? view.state.selection.to);
              return true;
            }
            const types = event.dataTransfer?.types ?? [];
            if (!types.includes('Files') || types.includes('text/html')) return false;
            // The browser would leave the app to open the file.
            event.preventDefault();
            onProblem('Only images can be added to a note.');
            return true;
          },
        },
      }),
    ];
  },
});

/** The selected picture, if one is. */
export function selectedPicture(editor: Editor): { pos: number; width: number | null } | null {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection) || !isPicture(selection.node)) return null;
  return { pos: selection.from, width: selection.node.attrs[sizeOf(selection.node)] };
}
