import { expect, it } from 'vitest';
import { groupByPattern, patternFromTags } from './pattern';
import { createProblem, filterProblems, sanitizeProblems, EMPTY_FILTER, type Problem } from './problem';

const problem = (id: string, more: Partial<Problem> = {}): Problem => ({
  ...createProblem({ title: id, url: '', number: null }, 1), id, ...more,
});

it('recognizes a pattern in the tags, however it is written', () => {
  expect(patternFromTags(['two pointers'])).toBe('two-pointers');
  expect(patternFromTags(['two-pointer'])).toBe('two-pointers');
  expect(patternFromTags(['hashmap'])).toBe('arrays-hashing');
  expect(patternFromTags(['priority queue'])).toBe('heap');
  expect(patternFromTags(['binary search tree'])).toBe('trees');
  expect(patternFromTags(['2-d dp'])).toBe('dp-2d');
  // Almost every problem has an array in it.
  expect(patternFromTags(['array', 'sliding window'])).toBe('sliding-window');
  // Could be either kind.
  expect(patternFromTags(['dp'])).toBeNull();
  expect(patternFromTags(['google'])).toBeNull();
});

it('fills in the pattern of problems from before, but leaves one you took away', () => {
  const saved = { id: 'a', title: 'A', tags: ['stack'] };
  expect(sanitizeProblems([saved])[0].pattern).toBe('stack');
  expect(sanitizeProblems([{ ...saved, pattern: null }])[0].pattern).toBeNull();
  expect(sanitizeProblems([{ ...saved, pattern: 'nonsense' }])[0].pattern).toBeNull();
});

it('groups in the order of NeetCode, keeping the order inside, with the rest last', () => {
  const list = [problem('x'), problem('g', { pattern: 'graphs' }), problem('b', { pattern: 'arrays-hashing' }), problem('a', { pattern: 'arrays-hashing' })];
  expect(groupByPattern(list).map((g) => [g.label, g.problems.map((p) => p.id)])).toEqual([
    ['Arrays & Hashing', ['b', 'a']],
    ['Graphs', ['g']],
    ['No pattern', ['x']],
  ]);
});

it('finds problems by their pattern', () => {
  const list = [problem('x'), problem('g', { pattern: 'graphs' })];
  expect(filterProblems(list, { ...EMPTY_FILTER, query: 'graph' }).map((p) => p.id)).toEqual(['g']);
});
