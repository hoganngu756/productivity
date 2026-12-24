import { expect, it, vi } from 'vitest';
import { createPageStore, linksIn, searchPages, type Page } from './pages';
import type { RichDoc } from './richDoc';

const page = (kind: Page['kind'], id: string, title: string, links: string[] = []): Page => ({ kind, id, title, links });
const link = (kind: string, id: string) => ({ type: 'pageLink', attrs: { kind, id, label: 'x' } });

it('finds the pages a document links to, however deep, each once', () => {
  const doc = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [link('note', 'a'), link('note', 'a')] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [link('problem', 'b')] }] }] },
      null,
      { type: 'pageLink' },
    ],
  } as RichDoc;
  expect(linksIn(doc)).toEqual(['note:a', 'problem:b']);
  expect(linksIn(null)).toEqual([]);
});

it('searches titles, best matches first, without the page you are on or untitled ones', () => {
  const pages = [
    page('note', '1', 'My window notes'),
    page('note', '2', 'Window functions'),
    page('note', '3', ' '),
    page('problem', '4', '76. Minimum Window Substring'),
    page('note', '5', 'Heaps'),
  ];
  const ids = (query: string, self?: string) => searchPages(pages, query, self).map((p) => p.id);
  expect(ids('window')).toEqual(['2', '1', '4']);
  expect(ids('window min')).toEqual(['4']);
  expect(ids('window', 'note:2')).toEqual(['1', '4']);
  expect(ids('')).toEqual(['1', '2', '4', '5']);
  expect(ids('zzz')).toEqual([]);
});

it('tells listeners only about real changes', () => {
  const store = createPageStore([page('problem', 'p', 'Two Sum')]);
  const listener = vi.fn();
  const stop = store.subscribe(listener);
  store.set('note', [page('note', 'n', 'Hash maps', ['problem:p'])]);
  store.set('note', [page('note', 'n', 'Hash maps', ['problem:p'])]);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(store.find('note:n')?.title).toBe('Hash maps');
  expect(store.all()).toHaveLength(2);
  stop();
  store.set('note', []);
  expect(listener).toHaveBeenCalledTimes(1);
});
