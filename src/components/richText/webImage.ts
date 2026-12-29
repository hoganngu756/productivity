import Image from '@tiptap/extension-image';
import { resizable } from './picture';

/** An image on another website, as in pasted text. Only its address is kept. Drag its edge to change its size. */
export const WebImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      /** Percent of the text's width, or null for the size its page gave it. */
      percent: {
        default: null,
        parseHTML: (el) => Number(el.getAttribute('data-width')) || null,
        renderHTML: ({ percent }) => (percent ? { 'data-width': percent } : {}),
      },
    };
  },

  addNodeView() {
    return (props) => {
      const { node } = props;
      const { dom, img, handle, setWidth } = resizable('span', props);
      dom.classList.add('picture--inline');
      for (const name of ['alt', 'title', 'width', 'height', 'src']) {
        if (node.attrs[name] !== null) img.setAttribute(name, node.attrs[name]);
      }
      return {
        dom,
        update(next) {
          const { percent } = next.attrs;
          // Anything else that changed needs a new image.
          if (next.type !== node.type || !next.hasMarkup(node.type, { ...node.attrs, percent }, next.marks)) return false;
          setWidth(percent);
          return true;
        },
        stopEvent: (e) => e.target === handle,
        ignoreMutation: () => true,
      };
    };
  },
}).configure({ inline: true, allowBase64: false });
