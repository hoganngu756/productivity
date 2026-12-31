import { expect, it } from 'vitest';
import { cutMarks, editMarks, kindsAt, sanitizeMarks, segments, toggleMark, type TextMark } from './marks';

const bold = (from: number, to: number): TextMark => ({ kind: 'bold', from, to });

it('turns formatting on, joins it, and turns part of it off', () => {
  expect(toggleMark([], 'bold', 0, 3)).toEqual([bold(0, 3)]);
  expect(toggleMark([bold(0, 3)], 'bold', 2, 6)).toEqual([bold(0, 6)]);
  expect(toggleMark([bold(0, 6)], 'bold', 2, 4)).toEqual([bold(0, 2), bold(4, 6)]);
  expect(toggleMark([bold(0, 6)], 'italic', 2, 4)).toEqual([bold(0, 6), { kind: 'italic', from: 2, to: 4 }]);
});

it('splits text where the formatting changes', () => {
  expect(segments('Buy milk now', [bold(4, 8), { kind: 'italic', from: 6, to: 12 }])).toEqual([
    { text: 'Buy ', kinds: [] },
    { text: 'mi', kinds: ['bold'] },
    { text: 'lk', kinds: ['bold', 'italic'] },
    { text: ' now', kinds: ['italic'] },
  ]);
  expect(segments('', [])).toEqual([]);
});

it.each([
  ['typing before it', 'a milk', 'ab milk', 2, [bold(2, 6)], [bold(3, 7)]],
  ['typing at its end', 'milk', 'milky', 5, [bold(0, 4)], [bold(0, 5)]],
  ['typing right before it', 'a b', 'a xb', 3, [bold(2, 3)], [bold(3, 4)]],
  ['typing inside it', 'aaa', 'aaaa', 2, [bold(0, 3)], [bold(0, 4)]],
  ['deleting some of it', 'a milk', 'a mk', 3, [bold(2, 6)], [bold(2, 4)]],
  ['deleting all of it', 'a milk', 'a ', 2, [bold(2, 6)], []],
  ['replacing it', 'a milk b', 'a tea b', 5, [bold(2, 6)], [bold(2, 5)]],
  ['deleting the same letter from the front', 'aab', 'ab', 0, [bold(0, 1)], []],
])('keeps formatting on its words when %s', (_, before, after, caret, marks, result) => {
  expect(editMarks(marks as TextMark[], before, after, caret)).toEqual(result);
});

it('uses what was chosen for the text typed next', () => {
  expect(editMarks([], 'a ', 'a b', 3, ['bold'])).toEqual([bold(2, 3)]);
  expect(editMarks([bold(0, 1)], 'a', 'ab', 2, [])).toEqual([bold(0, 1)]);
  expect(kindsAt([bold(0, 2)], 2)).toEqual(['bold']);
  expect(kindsAt([bold(0, 2)], 0)).toEqual([]);
});

it('drops what doesn’t fit the text', () => {
  expect(sanitizeMarks([bold(0, 99), bold(5, 6), { kind: 'big', from: 0, to: 1 }, null, { kind: 'italic', from: 'x', to: 2 }], 4)).toEqual([bold(0, 4)]);
  expect(sanitizeMarks(undefined, 4)).toEqual([]);
});

it('keeps the formatting of a part of the text', () => {
  expect(cutMarks([bold(0, 3), bold(5, 9)], 2, 7)).toEqual([bold(0, 1), bold(3, 5)]);
});
