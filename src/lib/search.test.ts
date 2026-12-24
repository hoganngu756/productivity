import { expect, it } from 'vitest';
import { recent, search, type SearchEntry } from './search';

const entry = (title: string, texts: string[] = [], updatedAt = 1): SearchEntry => ({
  key: title, title, kind: 'Note', href: `#/${title}`, texts: texts.map((text, i) => ({ text, place: `${title}/${i}` })), updatedAt,
});
const titles = (entries: SearchEntry[], query: string) => search(entries, query).map((r) => r.entry.title);

it('needs every word, in the title or the text', () => {
  const entries = [entry('Heaps', ['Pop is O(log n)']), entry('Stacks', ['Pop is O(1)'])];
  expect(titles(entries, ' heaps  LOG ')).toEqual(['Heaps']);
  expect(titles(entries, 'pop')).toHaveLength(2);
  expect(titles(entries, 'queue')).toEqual([]);
  expect(titles(entries, 'o(1)')).toEqual(['Stacks']);
});

it('puts titles before text, and newer before older', () => {
  const entries = [
    entry('Old text', ['two sum'], 1), entry('New text', ['two sum'], 9), entry('My two sum', [], 5),
    entry('1. Two Sum', [], 1), entry('11. Container', [], 9),
  ];
  expect(titles(entries, 'two sum')).toEqual(['1. Two Sum', 'My two sum', 'New text', 'Old text']);
  expect(titles(entries, '1')).toEqual(['1. Two Sum', '11. Container']);
});

it('shows the line that matched, cut around the match', () => {
  const long = `${'before '.repeat(30)}needle${' after'.repeat(40)}`;
  const [found] = search([entry('A', ['first line\nhas a needle\nlast', long])], 'needle');
  expect(found.snippet).toBe('has a needle');
  const [cut] = search([entry('A', [long])], 'needle');
  expect(cut.snippet).toMatch(/^….*needle.*…$/);
  expect(cut.snippet!.length).toBeLessThan(170);
  expect(search([entry('Needle', ['needle'])], 'needle')[0].snippet).toBeNull();
});

it('lists what was edited last', () => {
  expect(recent([entry('A', [], 1), entry('B', [], 3), entry('C', [], 2)]).map((r) => r.entry.title)).toEqual(['B', 'C', 'A']);
});

it('says where to jump to, unless the title says it all', () => {
  const [found] = search([entry('Heaps', ['a needle', 'needle in hay\nlast'])], 'heaps hay needle');
  expect(found.jump).toEqual({ place: 'Heaps/1', words: ['hay', 'needle'] });
  expect(search([entry('Heaps', ['heaps'])], 'heaps')[0].jump).toBeNull();
});
