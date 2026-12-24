import type { RichDoc } from './richDoc';

/** Pages that text can link to, whichever feature they belong to. */
export type PageKind = 'note' | 'problem';
export const PAGE_LABELS: Record<PageKind, string> = { note: 'Note', problem: 'Problem' };
const ROUTES: Record<PageKind, string> = { note: '#/notes', problem: '#/leetcode' };
export const isPageKind = (v: unknown): v is PageKind => typeof v === 'string' && Object.hasOwn(ROUTES, v);

export interface Page {
  kind: PageKind;
  id: string;
  title: string;
  /** Keys of the pages it links to. */
  links: string[];
}

/** Names a page across features. */
export const pageKey = ({ kind, id }: Pick<Page, 'kind' | 'id'>) => `${kind}:${id}`;
export const pageHref = ({ kind, id }: Pick<Page, 'kind' | 'id'>) => `${ROUTES[kind]}/${encodeURIComponent(id)}`;

/** Edits make a new document, so each one is only read once. */
const known = new WeakMap<RichDoc, string[]>();

/** Keys of the pages a document links to. */
export function linksIn(doc: RichDoc | null): string[] {
  if (!doc) return [];
  const seen = known.get(doc);
  if (seen) return seen;
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return;
    const { type, attrs, content } = value as { type?: unknown; attrs?: { kind?: unknown; id?: unknown }; content?: unknown };
    if (type === 'pageLink' && isPageKind(attrs?.kind) && typeof attrs.id === 'string') {
      found.add(pageKey({ kind: attrs.kind, id: attrs.id }));
    }
    if (Array.isArray(content)) content.forEach(visit);
  };
  visit(doc);
  const links = [...found];
  known.set(doc, links);
  return links;
}

const MAX_RESULTS = 8;

/** Pages with every word of `query` in the title, those starting with it first. Leaves out the page `self`. */
export function searchPages(pages: readonly Page[], query: string, self?: string): Page[] {
  const q = query.trim().toLowerCase();
  const words = q.split(/\s+/);
  const late = (page: Page) => Number(!page.title.toLowerCase().startsWith(q));
  return pages
    .filter((p) => p.title.trim() && pageKey(p) !== self)
    .filter((p) => words.every((word) => p.title.toLowerCase().includes(word)))
    .sort((a, b) => late(a) - late(b))
    .slice(0, MAX_RESULTS);
}

/** Every page there is, kept up to date by the features that own them. */
export interface PageStore {
  all(): Page[];
  find(key: string): Page | undefined;
  /** Replaces all pages of one kind. */
  set(kind: PageKind, pages: Page[]): void;
  /** Returns a function that stops it. */
  subscribe(listener: () => void): () => void;
}

export function createPageStore(initial: Page[] = []): PageStore {
  let pages = initial;
  const listeners = new Set<() => void>();
  return {
    all: () => pages,
    find: (key) => pages.find((p) => pageKey(p) === key),
    set(kind, next) {
      // Typing in a note changes neither titles nor links, most of the time.
      if (JSON.stringify(pages.filter((p) => p.kind === kind)) === JSON.stringify(next)) return;
      pages = [...pages.filter((p) => p.kind !== kind), ...next];
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
