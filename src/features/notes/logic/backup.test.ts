import { expect, it } from 'vitest';
import { createBackup as createLeetCodeBackup } from '../../leetcode/logic/backup';
import { createBackup, readBackup } from './backup';
import { STARTER_TOPICS, createNote } from './note';

it('reads back what it wrote', () => {
  const notes = [{ ...createNote('leetcode', 5), title: 'Heaps', body: 'Hi', doc: { type: 'doc' as const, content: [] } }];
  expect(readBackup(createBackup(STARTER_TOPICS, notes))).toEqual({ topics: STARTER_TOPICS, notes, skipped: 0 });
});

it('refuses other files, a LeetCode backup included', () => {
  for (const text of ['nope', '{}', createLeetCodeBackup([])]) {
    expect(readBackup(text)).toEqual({ error: 'That file isn’t a notes backup.' });
  }
});

it('reads backups from before notes were formatted', () => {
  const old = { kind: 'productivity.notes', version: 1, topics: [], notes: [{ id: 'n', topicId: 'a', title: 'N', body: '# Hi' }] };
  expect(readBackup(JSON.stringify(old))).toMatchObject({ notes: [{ body: '# Hi', doc: null }], skipped: 0 });
});
