import { describe, expect, it } from 'vitest';
import {
  countSolved,
  createProblem,
  EMPTY_FILTER,
  filterProblems,
  findExisting,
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
  ];
  const find = (text: string) => findExisting(list, parseProblemInput(text)!)?.id;

  it('matches on link or number, not on title alone', () => {
    expect(find('https://leetcode.com/problems/3sum/')).toBe('b');
    expect(find('1. Two Sum')).toBe('a');
    expect(find('Two Sum')).toBeUndefined();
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
    expect(result[0]).toMatchObject({ id: 'a', difficulty: 'medium', status: 'todo', tags: [], notes: '', language: 'python', updatedAt: 5 });
    expect(sanitizeProblems('garbage')).toEqual([]);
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

  it('filters by difficulty and status', () => {
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, difficulty: 'hard' }))).toEqual(['3']);
    expect(ids(filterProblems(list, { ...EMPTY_FILTER, status: 'solved' }))).toEqual(['1']);
  });

  it('sorts by number, with unnumbered problems last by title', () => {
    const withNumbers = [
      problem({ id: 'b', title: 'B', number: null }),
      problem({ id: '42', title: 'Trap', number: 42 }),
      problem({ id: 'a', title: 'A', number: null }),
      problem({ id: '1', title: 'Two Sum', number: 1 }),
    ];
    expect(ids(sortProblems(withNumbers, 'number'))).toEqual(['1', '42', 'a', 'b']);
  });

  it('sorts by last edit, newest first, or by the edit times it is given', () => {
    expect(ids(sortProblems(list, 'recent'))).toEqual(['2', '3', '1']);
    const earlier = new Map([['1', 9], ['2', 3], ['3', 2]]);
    expect(ids(sortProblems(list, 'recent', earlier))).toEqual(['1', '2', '3']);
  });

  it('counts solved problems by difficulty', () => {
    expect(countSolved(list)).toEqual({ easy: 1, medium: 0, hard: 0, total: 1 });
  });
});
