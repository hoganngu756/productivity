import { expect, it } from 'vitest';
import { NEETCODE_250, fillFromNeetCode, knownProblem } from './neetcode';
import { PATTERNS } from './pattern';
import { createProblem, findExisting, parseProblemInput, type Problem } from './problem';

const problem = (overrides: Partial<Problem>): Problem => ({
  ...createProblem({ title: 'X', url: '', number: null }, 0),
  ...overrides,
});
const add = (text: string) => createProblem(parseProblemInput(text)!, 0);

it('has 250 different problems over all 18 patterns', () => {
  expect(NEETCODE_250).toHaveLength(250);
  for (const key of ['number', 'slug', 'title'] as const) expect(new Set(NEETCODE_250.map((p) => p[key])).size).toBe(250);
  expect(new Set(NEETCODE_250.map((p) => p.pattern))).toEqual(new Set(PATTERNS));
});

it('knows a problem by its link, then its number, then its title', () => {
  const lru = knownProblem({ title: '', url: 'https://leetcode.com/problems/lru-cache/description/', number: null });
  expect(lru).toMatchObject({ number: 146, title: 'LRU Cache', difficulty: 'medium', pattern: 'linked-list' });
  expect(knownProblem({ title: 'My name for it', url: '', number: 146 })).toBe(lru);
  expect(knownProblem({ title: 'lru  cache', url: '', number: null })).toBe(lru);
  // The link says it is another problem.
  expect(knownProblem({ title: 'LRU Cache', url: 'https://leetcode.com/problems/something-else/', number: 146 })).toBeUndefined();
  expect(knownProblem({ title: 'Two', url: '', number: null })).toBeUndefined();
  expect(knownProblem({ title: '', url: '', number: null })).toBeUndefined();
});

it('fills in a problem you add, however you name it', () => {
  const bst = {
    number: 230,
    title: 'Kth Smallest Element in a BST',
    url: 'https://leetcode.com/problems/kth-smallest-element-in-a-bst/',
    difficulty: 'medium',
    pattern: 'trees',
  };
  expect(add('https://leetcode.com/problems/kth-smallest-element-in-a-bst/')).toMatchObject(bst);
  expect(add('Kth Smallest Element in a BST')).toMatchObject(bst);
  // Your own wording stays.
  expect(add('230. kth smallest')).toMatchObject({ ...bst, title: 'kth smallest' });
  expect(add('Something else')).toMatchObject({ number: null, url: '', difficulty: 'medium', pattern: null });
});

it('recognizes a problem you have under a title only', () => {
  const mine = problem({ id: 'a', title: 'Two Sum' });
  expect(findExisting([mine], parseProblemInput('https://leetcode.com/problems/two-sum/')!)).toBe(mine);
  expect(findExisting([problem({ title: 'Mine' })], parseProblemInput('Mine')!)).toBeUndefined();
});

it('fills in only what is missing on a problem you have', () => {
  expect(fillFromNeetCode(problem({ title: 'Two Sum' }))).toEqual({
    number: 1,
    url: 'https://leetcode.com/problems/two-sum/',
    // New problems start as medium, so that says nothing.
    difficulty: 'easy',
    pattern: 'arrays-hashing',
  });
  const chosen = problem({ title: 'two sum', number: 1, url: 'https://example.com', difficulty: 'hard', pattern: 'graphs' });
  expect(fillFromNeetCode(chosen)).toBeNull();
  expect(fillFromNeetCode(problem({ title: 'Something else' }))).toBeNull();
});
