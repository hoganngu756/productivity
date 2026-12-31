import { expect, it } from 'vitest';
import { connect, disconnect, linkedTo, linksOn } from './links';
import { EVERY_DAY } from '../../../lib/repeat';
import { createTodo, finishTodo, reopenTodo, sanitizeTodos, type Todo } from './todo';

const note = (id: string, more: Partial<Todo> = {}) => createTodo({ id, title: id, ...more }, [], 1);
const three = [note('a'), note('b'), note('c')];

it('connects two notes once, whichever you start from', () => {
  const once = connect(three, 'a', 'b');
  expect(linksOn(once)).toEqual([['a', 'b']]);
  expect(once[0].updatedAt).toBeGreaterThan(1);
  expect(connect(once, 'b', 'a')).toBe(once);
  expect(connect(three, 'a', 'a')).toBe(three);
  expect(connect(three, 'a', 'gone')).toBe(three);
  expect(linkedTo(connect(once, 'c', 'a'), 'a')).toEqual(['b', 'c']);
});

it('disconnects them from either side', () => {
  const once = connect(three, 'a', 'b');
  expect(linksOn(disconnect(once, 'a', 'b'))).toEqual([]);
  expect(linksOn(disconnect(once, 'b', 'a'))).toEqual([]);
});

it('leaves out strings to notes that aren’t there, and strings that two tabs both added', () => {
  const both = [note('a', { links: ['b', 'gone'] }), note('b', { links: ['a'] })];
  expect(linksOn(both)).toEqual([['a', 'b']]);
  expect(linksOn(disconnect(both, 'a', 'b'))).toEqual([]);
});

it('hands the strings of a repeating task to the next one, and back', () => {
  const repeating = [note('a', { due: '2026-12-30', repeat: EVERY_DAY, links: ['b'] }), note('b'), note('c', { links: ['a'] })];
  const done = finishTodo(repeating, 'a', '2026-12-30');
  const next = done.find((t) => t.id === 'a')!.nextId!;
  expect(next).toBeTruthy();
  expect(linkedTo(done.filter((t) => t.id !== 'a'), next).sort()).toEqual(['b', 'c']);
  // Also one that was added since.
  const more = connect([...done, note('d')], next, 'd');
  expect(linkedTo(reopenTodo(more, 'a'), 'a').sort()).toEqual(['b', 'c', 'd']);
});

it('reads only strings that make sense', () => {
  expect(sanitizeTodos([{ id: 'a', links: ['b', 'b', 'a', 5, null] }, { id: 'b', links: 'a' }, { id: 'c' }]).map((t) => t.links)).toEqual([['b'], [], []]);
});
