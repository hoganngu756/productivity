import { expect, it } from 'vitest';
import { STARTER_TOPICS, createNote, createTopic, filterNotes, moveTopic, notePages, noteTitle, sanitizeNotes, sanitizeTopics, sortTopics, type Note } from './note';
import { isBlank } from './template';

const note = (patch: Partial<Note>): Note => ({ ...createNote('leetcode', 1000), ...patch });
const titles = (notes: Note[]) => notes.map((n) => n.title);

it('starts with four topics whose ids never change', () => {
  expect(STARTER_TOPICS.map((t) => [t.id, t.name])).toEqual([
    ['leetcode', 'LeetCode'],
    ['data-structures', 'Data structures'],
    ['ai-assisted-coding', 'AI-assisted coding'],
    ['system-design', 'System design'],
  ]);
  expect(sortTopics([...STARTER_TOPICS].reverse())).toEqual(STARTER_TOPICS);
});

it('finds notes by title and text within a topic, newest edit first', () => {
  const notes = [
    note({ title: 'Sliding window', body: 'Contiguous', editedAt: 1 }),
    note({ title: 'Heaps', body: 'Not a WINDOW', editedAt: 3 }),
    note({ title: 'Caching', topicId: 'system-design', body: 'window', editedAt: 2 }),
  ];
  expect(titles(filterNotes(notes, null, ''))).toEqual(['Heaps', 'Caching', 'Sliding window']);
  expect(titles(filterNotes(notes, 'leetcode', ' window '))).toEqual(['Heaps', 'Sliding window']);
  expect(titles(filterNotes(notes, null, 'contig'))).toEqual(['Sliding window']);
  // Like the search for everything: any order, title and text together.
  expect(titles(filterNotes(notes, null, 'window sliding contig'))).toEqual(['Sliding window']);
  expect(titles(filterNotes(notes, null, 'window queue'))).toEqual([]);
});

it('takes the last change for the last edit in notes from before the two were told apart', () => {
  expect(sanitizeNotes([{ id: 'a', createdAt: 1, updatedAt: 5 }])[0].editedAt).toBe(5);
  expect(sanitizeNotes([{ id: 'a', createdAt: 1, updatedAt: 5, editedAt: 3 }])[0]).toMatchObject({ editedAt: 3, updatedAt: 5 });
});

it('sorts by title when asked, still with pinned notes first', () => {
  const notes = [note({ title: 'Week 10' }), note({ title: 'arrays' }), note({ title: 'Week 2' }), note({ title: 'Zebra', pinned: true }), note({ body: 'Binary' })];
  expect(filterNotes(notes, null, '', 'title').map(noteTitle)).toEqual(['Zebra', 'arrays', 'Binary', 'Week 2', 'Week 10']);
});

it('names a note without a title after its first line', () => {
  expect(noteTitle(note({ body: '\n  Binary search needs order \nMore' }))).toBe('Binary search needs order');
  // From before the rich text editor.
  expect(noteTitle(note({ body: '## Heaps\n- top k' }))).toBe('Heaps');
  expect(noteTitle(note({ body: 'word '.repeat(40) }))).toBe(`${'word '.repeat(16).trim()}…`);
  expect(notePages([note({ id: 'a', body: 'First' }), note({ id: 'b' })]).map((p) => p.title)).toEqual(['First', '']);
});

it('calls a note without a title or text Untitled', () => {
  expect(noteTitle(note({ title: ' ' }))).toBe('Untitled');
});

it('drops damaged entries from storage and fills in missing fields', () => {
  expect(sanitizeTopics([{ id: 'a', name: 'A' }, { id: 1 }, null])).toEqual([{ id: 'a', name: 'A', position: 0, deletedAt: null, createdAt: 0, updatedAt: 0 }]);
  expect(sanitizeNotes([{ id: 'n', title: 'N' }, 'x', { title: 'no id' }])).toEqual([
    { id: 'n', topicId: '', title: 'N', pinned: false, body: '', doc: null, deletedAt: null, createdAt: 0, editedAt: 0, updatedAt: 0 },
  ]);
  expect(sanitizeNotes('nope')).toEqual([]);
});

it('moves a topic by editing only that one', () => {
  const names = (topics: typeof STARTER_TOPICS) => sortTopics(topics).map((t) => t.id);
  const moved = moveTopic(STARTER_TOPICS, 3, 1);
  expect(names(moved)).toEqual(['leetcode', 'system-design', 'data-structures', 'ai-assisted-coding']);
  expect(moved.filter((t) => t.updatedAt > 0).map((t) => t.id)).toEqual(['system-design']);
  expect(names(moveTopic(STARTER_TOPICS, 0, 3)).at(-1)).toBe('leetcode');
  expect(names(moveTopic(STARTER_TOPICS, 3, 0))[0]).toBe('system-design');
  // A new topic goes last, wherever the others were moved.
  expect(names([...moved, createTopic('New', moved)]).slice(0, 4)).toEqual(names(moved));
});

it('keeps moving topics however often, and when positions are tied', () => {
  let topics = STARTER_TOPICS;
  for (let i = 0; i < 200; i++) {
    const last = sortTopics(topics)[3].id;
    topics = moveTopic(topics, 3, 1);
    expect(sortTopics(topics)[1].id).toBe(last);
  }
  const tied = STARTER_TOPICS.map((t) => ({ ...t, position: 5 }));
  const [first, second, third] = sortTopics(tied).map((t) => t.id);
  expect(sortTopics(moveTopic(tied, 2, 1)).map((t) => t.id).slice(0, 3)).toEqual([first, third, second]);
});

it('keeps the order of topics saved before they could be moved', () => {
  const old = [{ id: 'b', name: 'B', createdAt: 9 }, { id: 'a', name: 'A', createdAt: 3 }];
  expect(sortTopics(sanitizeTopics(old)).map((t) => t.id)).toEqual(['a', 'b']);
});

it('knows an empty note from one holding only a table or line', () => {
  const doc = (...content: unknown[]) => ({ type: 'doc' as const, content });
  expect(isBlank(note({}))).toBe(true);
  expect(isBlank(note({ doc: doc({ type: 'paragraph' }) }))).toBe(true);
  expect(isBlank(note({ doc: doc({ type: 'horizontalRule' }) }))).toBe(false);
});
