import { shift } from '@floating-ui/dom';
import { Node, mergeAttributes, type Editor } from '@tiptap/core';
import { NodeSelection, PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';
import { PAGE_LABELS, createPageStore, isPageKind, pageHref, pageKey, searchPages, type Page, type PageStore } from '../../lib/pages';
import { popupMenu } from './popupMenu';

interface PageLinkAttrs {
  kind: Page['kind'];
  id: string;
  /** The title when the link was made, for search and for when the page is gone. */
  label: string;
}

/** Goes to a page of this app, from its top. */
export function openPage(page: Pick<Page, 'kind' | 'id'>) {
  window.location.hash = pageHref(page);
}

interface Options {
  pages: PageStore;
  /** The page being written, which it makes no sense to link to. */
  self?: string;
}

/** A link to a note or problem, showing its current title. Typing @ offers them. */
export const PageLink = Node.create<Options>({
  name: 'pageLink',
  // Its menu takes Enter and Tab before a list does.
  priority: 1000,
  group: 'inline',
  inline: true,
  atom: true,

  addOptions: () => ({ pages: createPageStore() }),

  // Written out by renderHTML below.
  addAttributes: () => ({
    kind: { default: 'note', rendered: false },
    id: { default: '', rendered: false },
    label: { default: '', rendered: false },
  }),

  // Ahead of ordinary links.
  parseHTML: () => [
    {
      tag: 'a[data-page]',
      priority: 100,
      getAttrs: (el) => {
        const [kind, ...id] = (el.getAttribute('data-page') ?? '').split(':');
        return isPageKind(kind) && { kind, id: id.join(':'), label: el.textContent };
      },
    },
  ],
  renderHTML({ node, HTMLAttributes }) {
    const attrs = node.attrs as PageLinkAttrs;
    return ['a', mergeAttributes(HTMLAttributes, { 'data-page': pageKey(attrs), href: pageHref(attrs) }), attrs.label];
  },
  renderText: ({ node }) => (node.attrs as PageLinkAttrs).label,

  addNodeView() {
    const { pages } = this.options;
    return ({ node }) => {
      const attrs = node.attrs as PageLinkAttrs;
      const dom = document.createElement('a');
      dom.className = 'page-link';
      dom.dataset.page = pageKey(attrs);
      dom.href = pageHref(attrs);
      const show = () => {
        const page = pages.find(pageKey(attrs));
        const title = page ? page.title.trim() || 'Untitled' : attrs.label;
        if (dom.textContent !== title) dom.textContent = title;
        dom.toggleAttribute('data-missing', !page);
        dom.title = page ? PAGE_LABELS[page.kind] : `This ${PAGE_LABELS[attrs.kind].toLowerCase()} no longer exists`;
      };
      show();
      return { dom, destroy: pages.subscribe(show), ignoreMutation: () => true };
    };
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection } = this.editor.state;
        if (!(selection instanceof NodeSelection) || selection.node.type !== this.type) return false;
        openPage(selection.node.attrs as PageLinkAttrs);
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    const { pages, self } = this.options;
    return [
      Suggestion<Page, Page>({
        pluginKey: new PluginKey('pageLink'),
        editor: this.editor,
        allowSpaces: true,
        // Stays on screen when the cursor is near the right edge.
        floatingUi: { middleware: [shift({ padding: 8 })] },
        items: ({ query }) => searchPages(pages.all(), query, self),
        // Not in code or section headings, which hold only text.
        allow: ({ state, range }) => !!state.doc.resolve(range.from).parent.type.contentMatch.matchType(this.type),
        command: ({ editor, range, props: page }) => {
          const attrs: PageLinkAttrs = { kind: page.kind, id: page.id, label: page.title };
          editor
            .chain()
            .focus()
            .insertContentAt(range, [
              { type: this.name, attrs },
              { type: 'text', text: ' ' },
            ])
            .run();
        },
        render: () =>
          popupMenu<Page>(this.editor.view.dom, 'Link to a note or problem', ({ title, kind }) => ({
            title,
            detail: PAGE_LABELS[kind],
          })),
      }),
    ];
  },
});

/** Types the @ that opens the list, which needs a space or nothing before it. */
export function startPageLink(editor: Editor) {
  const { $from } = editor.state.selection;
  const before = $from.parent.textBetween(0, $from.parentOffset, '', 'x');
  editor
    .chain()
    .focus()
    .insertContent(!before || before.endsWith(' ') ? '@' : ' @')
    .run();
}
