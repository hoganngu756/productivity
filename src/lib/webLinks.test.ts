import { expect, it, vi } from 'vitest';
import { linkNames, webLinks } from './webLinks';

const found = (text: string) => webLinks(text).map(({ from, to, href }) => [text.slice(from, to), href]);

it('finds web addresses in a text', () => {
  expect(found('Read https://a.org/x?y=1#z and www.b.com, then http://c.net.')).toEqual([
    ['https://a.org/x?y=1#z', 'https://a.org/x?y=1#z'],
    ['www.b.com', 'https://www.b.com/'],
    ['http://c.net', 'http://c.net/'],
  ]);
  expect(found('(see https://a.org/b)')).toEqual([['https://a.org/b', 'https://a.org/b']]);
  expect(found('https://a.org/Set_(math)!')).toEqual([['https://a.org/Set_(math)', 'https://a.org/Set_(math)']]);
  expect(found('“https://a.org/b”')).toEqual([['https://a.org/b', 'https://a.org/b']]);
});

it('leaves everything else alone', () => {
  expect(found('notes.py, me@www.b.com, javascript:alert(1), file:///etc, https://, www., awww.b.com')).toEqual([]);
});

it.each([
  ['-https://a.org', ['https://a.org']],
  ['1.https://a.org', ['https://a.org']],
  ['https://a.org… and', ['https://a.org']],
  ['https://a.org,https://b.org;www.c.org|http://d.org', ['https://a.org', 'https://b.org', 'www.c.org', 'http://d.org']],
  ['`https://a.org`', ['https://a.org']],
  ['https://a.org/x,y?u=https://b.org', ['https://a.org/x,y?u=https://b.org']],
])('finds the links in %s', (text, all) => {
  expect(found(text).map(([shown]) => shown)).toEqual(all);
});

it('copes with a very long text', () => {
  expect(found(`https://a.org${'!'.repeat(50_000)}`)).toHaveLength(1);
});

it('works in a browser without URL.canParse', () => {
  const { canParse } = URL;
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { canParse: undefined }));
  expect(found('See https://a.org/ and https://[')).toHaveLength(1);
  vi.unstubAllGlobals();
  expect(URL.canParse).toBe(canParse);
});

it('names links by their site, and by more than that if they share it', () => {
  expect(linkNames(['https://www.a.org/x', 'https://b.org/'])).toEqual(['a.org', 'b.org']);
  expect(linkNames(['https://y.com/watch?v=one', 'https://y.com/watch?v=two', 'https://b.org/'])).toEqual(['y.com/…/one', 'y.com/…/two', 'b.org']);
  const long = linkNames(['https://docs.google.com/document/d/1aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/edit', 'https://docs.google.com/document/d/1bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb/edit']);
  expect(long).toEqual(['docs.google.com/…/1aaaaaaa…', 'docs.google.com/…/1bbbbbbb…']);
});
