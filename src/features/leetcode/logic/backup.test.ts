import { describe, expect, it } from 'vitest';
import { createBackup, mergeBackup, readBackup } from './backup';
import { createProblem, createSolution, type Problem } from './problem';

const make = (title: string, updatedAt: number, extra: Partial<Problem> = {}): Problem => ({
  ...createProblem({ title, url: '', number: null }, updatedAt),
  id: title,
  ...extra,
});

describe('backup', () => {
  it('restores everything exactly', () => {
    const problems = [
      make('A', 1, {
        notes: 'línea 1\n“two”',
        notesDoc: { type: 'doc', content: [{ type: 'paragraph' }] },
        solutions: [createSolution('Optimal', 'cpp', 'int x;\n\t// hi')] }),
      make('B', 2, { number: 7, status: 'review', tags: ['dp'] }),
    ];
    expect(readBackup(createBackup(problems))).toEqual({ problems, skipped: 0 });
  });

  it('refuses files that are not backups, or come from a newer version', () => {
    for (const bad of ['', 'hello', 'null', '[]', '{"problems": []}']) {
      expect(readBackup(bad), bad).toHaveProperty('error');
    }
    const newer = JSON.stringify({ ...JSON.parse(createBackup([])), version: 3 });
    expect(readBackup(newer)).toEqual({ error: expect.stringContaining('newer version') });
  });

  it('still reads files from before formatted notes, and marks new ones as newer', () => {
    const old = { kind: 'productivity.leetcode', version: 1, problems: [{ id: 'a', title: 'A', notes: 'line 1\nline 2' }] };
    expect(readBackup(JSON.stringify(old))).toMatchObject({ problems: [{ notes: 'line 1\nline 2', notesDoc: null }] });
    expect(JSON.parse(createBackup([])).version).toBe(2);
  });

  it('counts entries it cannot read', () => {
    const file = JSON.stringify({ ...JSON.parse(createBackup([make('A', 1)])), problems: [make('A', 1), { nope: 1 }] });
    expect(readBackup(file)).toMatchObject({ problems: [{ id: 'A' }], skipped: 1 });
  });

  it('merges without removing anything, keeping the newer copy', () => {
    const current = [make('mine', 5), make('stale', 1), make('fresh', 9, { notes: 'keep' })];
    const incoming = [make('stale', 2, { notes: 'newer' }), make('fresh', 3), make('new', 1)];
    const merge = mergeBackup(current, incoming);
    expect(merge).toMatchObject({ added: 1, updated: 1, unchanged: 1 });
    expect(merge.problems.map((p) => [p.id, p.notes])).toEqual([
      ['mine', ''],
      ['stale', 'newer'],
      ['fresh', 'keep'],
      ['new', ''],
    ]);
  });
});
