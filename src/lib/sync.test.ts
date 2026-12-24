import { describe, expect, it } from 'vitest';
import { applyPatch, createProblem, type Problem } from '../features/leetcode/logic/problem';
import { mergeTabs, sameItems } from './sync';

const make = (title: string) => createProblem({ title, url: '', number: null }, 1000);
const titles = (problems: readonly Problem[]) => problems.map((p) => p.title).sort();

describe('mergeTabs', () => {
  const a = make('A');
  const b = make('B');
  const base = [a, b];

  it('keeps edits made to different problems in each tab', () => {
    const mine = [applyPatch(a, { title: 'A mine' }, 2000), b];
    const theirs = [a, applyPatch(b, { title: 'B theirs' }, 3000)];
    expect(titles(mergeTabs(base, mine, theirs))).toEqual(['A mine', 'B theirs']);
  });

  it('keeps problems added in each tab', () => {
    expect(titles(mergeTabs(base, [make('C'), ...base], [make('D'), ...base]))).toEqual(['A', 'B', 'C', 'D']);
  });

  it('applies deletions from each tab', () => {
    expect(mergeTabs(base, [b], [a])).toEqual([]);
  });

  it('keeps a problem deleted in one tab but edited in the other', () => {
    const edited = applyPatch(a, { title: 'A edited' }, 2000);
    expect(titles(mergeTabs(base, [b], [edited, b]))).toEqual(['A edited', 'B']);
    expect(titles(mergeTabs(base, [edited, b], [b]))).toEqual(['A edited', 'B']);
  });

  it('keeps the newer copy when both tabs edited the same problem', () => {
    const older = applyPatch(a, { title: 'older' }, 2000);
    const newer = applyPatch(a, { title: 'newer' }, 3000);
    expect(titles(mergeTabs([a], [older], [newer]))).toEqual(['newer']);
    expect(titles(mergeTabs([a], [newer], [older]))).toEqual(['newer']);
  });

  it('returns the same list when the other tab changed nothing', () => {
    const mine = [applyPatch(a, { title: 'A mine' }, 2000), b];
    expect(mergeTabs(base, mine, structuredClone(base))).toBe(mine);
  });
});

it('sameItems spots edits, additions and deletions but not order', () => {
  const a = make('A');
  const b = make('B');
  expect(sameItems([a, b], [b, a])).toBe(true);
  expect(sameItems([a, b], [a])).toBe(false);
  expect(sameItems([a], [b])).toBe(false);
  expect(sameItems([a], [applyPatch(a, { title: 'x' }, 2000)])).toBe(false);
});

it('gives every edit a later time, even within the same millisecond', () => {
  const a = make('A');
  expect(applyPatch(a, { title: 'x' }, 1000).updatedAt).toBeGreaterThan(a.updatedAt);
});
