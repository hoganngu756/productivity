import { describe, expect, it } from 'vitest';
import {
  countSolved,
  createProblem,
  createSolution,
  EMPTY_FILTER,
  filterProblems,
  findExisting,
  formatComplexity,
  moveSolution,
  nextSolutionName,
  normalizeUrl,
  parseProblemInput,
  parseTags,
  sanitizeProblems,
  sortProblems,
  titleFromSlug,
  type Problem,
} from './problem';

function problem(overrides: Partial<Problem>): Problem {
  return { ...createProblem({ title: 'X', url: '', number: null }, 0), ...overrides };
}

describe('parseProblemInput', () => {
  it('reads the slug from any LeetCode problem URL and normalizes the link', () => {
    expect(parseProblemInput('https://leetcode.com/problems/two-sum/description/?envType=study')).toEqual({
      title: 'Two Sum',
      url: 'https://leetcode.com/problems/two-sum/',
      // As NeetCode has it.
      number: 1,
    });
    expect(parseProblemInput('leetcode.com/problems/the-skyline-problem')).toEqual({
      title: 'The Skyline Problem',
      url: 'https://leetcode.com/problems/the-skyline-problem/',
      number: null,
    });
  });

  it('reads "1. Two Sum" as number and title', () => {
    expect(parseProblemInput(' 1. Two Sum ')).toEqual({ title: 'Two Sum', url: '', number: 1 });
  });

  it('takes anything else as a title, and nothing as nothing', () => {
    expect(parseProblemInput('LRU Cache')).toEqual({ title: 'LRU Cache', url: '', number: null });
    expect(parseProblemInput('   ')).toBeNull();
  });
});

describe('titleFromSlug', () => {
  it('keeps small words lowercase and Roman numerals uppercase', () => {
    expect(titleFromSlug('best-time-to-buy-and-sell-stock-ii')).toBe('Best Time to Buy and Sell Stock II');
    expect(titleFromSlug('the-skyline-problem')).toBe('The Skyline Problem');
  });
});

describe('normalizeUrl', () => {
  it('keeps web addresses and adds a missing https://', () => {
    expect(normalizeUrl(' https://leetcode.com/problems/two-sum/ ')).toBe('https://leetcode.com/problems/two-sum/');
    expect(normalizeUrl('leetcode.com/problems/two-sum')).toBe('https://leetcode.com/problems/two-sum');
    expect(normalizeUrl('  ')).toBe('');
  });

  it('rejects anything that is not a web address', () => {
    for (const bad of ['not a link', 'two-sum', 'javascript:alert(1)', 'javascript://a.com/%0aalert(1)', 'mailto:a@b.com']) {
      expect(normalizeUrl(bad), bad).toBeNull();
    }
  });
});

describe('findExisting', () => {
  const list = [
    problem({ id: 'a', title: 'Two Sum', number: 1 }),
    problem({ id: 'b', title: '3Sum', url: 'https://leetcode.com/problems/3sum/description/' }),
    problem({ id: 'c', title: 'Interview question' }),
  ];
  const find = (text: string) => findExisting(list, parseProblemInput(text)!)?.id;

  it('matches on link or number, and on title only when NeetCode has it', () => {
    expect(find('https://leetcode.com/problems/3sum/')).toBe('b');
    expect(find('1. Two Sum')).toBe('a');
    expect(find('Two Sum')).toBe('a');
    expect(find('Interview question')).toBeUndefined();
    expect(find('https://leetcode.com/problems/3sum-closest/')).toBeUndefined();
  });
});

describe('parseTags', () => {
  it('lowercases, trims and dedupes', () => {
    expect(parseTags('Two Pointers, DP ,, dp, ')).toEqual(['two pointers', 'dp']);
  });
});

describe('sanitizeProblems', () => {
  it('drops malformed entries and fills missing fields', () => {
    const result = sanitizeProblems([null, { title: 'no id' }, { id: 'a', title: 'A', difficulty: 'insane', createdAt: 5 }]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 'a', difficulty: 'medium', status: 'todo', tags: [], notes: '', updatedAt: 5 });
    expect(result[0].solutions).toMatchObject([{ name: 'Brute force', code: '', language: 'python' }]);
    expect(sanitizeProblems('garbage')).toEqual([]);
  });

  it('keeps formatted notes, and plain notes from before them', () => {
    const notesDoc = { type: 'doc', content: [{ type: 'paragraph' }] };
    const raw = [{ id: 'a', title: 'A', notes: 'Hi', notesDoc }, { id: 'b', title: 'B', notes: '# x', notesDoc: 'bad' }];
    expect(sanitizeProblems(raw)).toMatchObject([{ notes: 'Hi', notesDoc }, { notes: '# x', notesDoc: null }]);
  });
});

describe('solutions', () => {
  it('turns a solution saved in the old format into the first tab, code untouched', () => {
    const code = 'class A {\n\tint f() { return 1; }\n}\n';
    const [p] = sanitizeProblems([{ id: 'a', title: 'A', solution: code, language: 'java' }]);
    expect(p.solutions).toMatchObject([{ name: 'Solution', code, language: 'java' }]);
    // Saving and loading the converted problem changes nothing.
    expect(sanitizeProblems(JSON.parse(JSON.stringify([p])))).toEqual([p]);
  });

  it('never drops code because other fields are damaged', () => {
    const [p] = sanitizeProblems([{ id: 'a', title: 'A', solutions: [null, { code: 'x = 1', language: 'cobol' }] }]);
    expect(p.solutions).toMatchObject([{ name: '', code: 'x = 1', language: 'python' }]);
    expect(p.solutions[0].id).toBeTruthy();
  });

  it('suggests brute force, better, optimal, then numbers', () => {
    const names = ['Solution'];
    const next = () => nextSolutionName(names.map((name) => createSolution(name, 'python')));
    for (let i = 0; i < 5; i++) names.push(next());
    expect(names).toEqual(['Solution', 'Brute force', 'Better', 'Optimal', 'Solution 5', 'Solution 6']);
  });

  it('moves a solution without touching the others or the original list', () => {
    const list = ['a', 'b', 'c'].map((name) => createSolution(name, 'python'));
    const order = (from: number, to: number) => moveSolution(list, from, to).map((s) => s.name).join('');
    expect([order(0, 2), order(2, 0), order(1, 2), order(1, 1)]).toEqual(['bca', 'cab', 'acb', 'abc']);
    expect(list.map((s) => s.name).join('')).toBe('abc');
  });

  it('finds problems by approach', () => {
    const p = problem({ solutions: [{ ...createSolution('Optimal', 'python'), approach: 'Monotonic stack' }] });
    expect(filterProblems([p], { ...EMPTY_FILTER, query: 'monotonic' })).toHaveLength(1);
  });
});

describe('filterProblems', () => {
  const list = [
    problem({ id: '1', title: 'Two Sum', number: 1, difficulty: 'easy', status: 'solved', updatedAt: 1 }),
    problem({ id: '2', title: 'LRU Cache', difficulty: 'medium', tags: ['design'], updatedAt: 3 }),
    problem({ id: '3', title: 'Trapping Rain Water', difficulty: 'hard', notes: 'monotonic stack', updatedAt: 2 }),
  ];
  const ids = (ps: Problem[]) => ps.map((p) => p.id);

  it('keeps everything with an empty filter', () => {
    expect(ids(filterProblems(list, EMPTY_FILTER))).toEqual(['1', '2', '3']);
  });

  it('searches title, exact number, tags and notes', () => {
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: 'sum' }))).toEqual(['1']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: '1' }))).toEqual(['1']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: 'design' }))).toEqual(['2']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: 'stack' }))).toEqual(['3']);
  });

  it('finds every word, in any order and place', () => {
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: 'water stack rain' }))).toEqual(['3']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: '1. two sum' }))).toEqual(['1']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, query: 'cache stack' }))).toEqual([]);
  });

  it('filters by difficulty and status', () => {
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, difficulty: 'hard' }))).toEqual(['3']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, status: 'solved' }))).toEqual(['1']);
  });

  it('sorts by number, with unnumbered problems last in both directions', () => {
    const withNumbers = [
      problem({ id: 'b', title: 'B', number: null }),
      problem({ id: '42', title: 'Trap', number: 42 }),
      problem({ id: 'a', title: 'A', number: null }),
      problem({ id: '1', title: 'Two Sum', number: 1 }),
    ];
    expect(ids(sortProblems(withNumbers, { column: 'number', descending: false }))).toEqual(['1', '42', 'a', 'b']);
    expect(ids(sortProblems(withNumbers, { column: 'number', descending: true }))).toEqual(['42', '1', 'a', 'b']);
  });

  it('sorts by difficulty and status in their own order, not alphabetically', () => {
    const mixed = [
      problem({ id: 'h', number: 1, difficulty: 'hard', status: 'solved' }),
      problem({ id: 'e2', number: 3, difficulty: 'easy', status: 'review' }),
      problem({ id: 'm', number: 4, difficulty: 'medium', status: 'todo' }),
      problem({ id: 'e1', number: 2, difficulty: 'easy', status: 'attempted' }),
    ];
    expect(ids(sortProblems(mixed, { column: 'difficulty', descending: false }))).toEqual(['e1', 'e2', 'm', 'h']);
    expect(ids(sortProblems(mixed, { column: 'status', descending: false }))).toEqual(['m', 'e1', 'h', 'e2']);
  });

  it('sorts by title and by last edit', () => {
    const byEdit = ids(sortProblems(list, { column: 'edited', descending: true }));
    expect(byEdit).toEqual(['2', '3', '1']);
    expect(ids(sortProblems(list, { column: 'edited', descending: false }))).toEqual([...byEdit].reverse());
    const titled = [problem({ id: 'z', title: 'zeta' }), problem({ id: 'a', title: 'Alpha' })];
    expect(ids(sortProblems(titled, { column: 'title', descending: false }))).toEqual(['a', 'z']);
  });

  it('counts solved problems by difficulty', () => {
    expect(countSolved(list)).toEqual({ easy: 1, medium: 0, hard: 0, total: 1 });
  });
});

it('writes complexity with real exponents', () => {
  expect(formatComplexity(' O(n^2) ')).toBe('O(n²)');
  expect(formatComplexity('O(2^n * n^10)')).toBe('O(2ⁿ * n¹⁰)');
  expect(formatComplexity('O(n**3)')).toBe('O(n³)');
  // No superscript for these: left as typed.
  expect(formatComplexity('O(n^(k+1))')).toBe('O(n^(k+1))');
  expect(formatComplexity('O(n^log)')).toBe('O(n^log)');
});
