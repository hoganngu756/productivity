import { expect, it } from 'vitest';
import { createTodo, doneTodos, dueLabel, moveTodo, openTodos, sanitizeTodos } from './todo';

const at = (id: string, position: number, more = {}) => ({ ...createTodo(id, []), id, position, ...more });

it('puts a new task on top', () => {
  const first = createTodo('First', []);
  const second = createTodo('Second', [first]);
  expect(openTodos([first, second]).map((t) => t.title)).toEqual(['Second', 'First']);
});

it('moves a task without touching the others', () => {
  const list = [at('a', 0), at('b', 1), at('c', 2)];
  const moved = moveTodo(list, 0, 1);
  expect(openTodos(moved).map((t) => t.id)).toEqual(['b', 'a', 'c']);
  expect(moved.filter((t) => list.includes(t))).toHaveLength(2);
});

it('leaves finished and deleted tasks where they are when moving', () => {
  const list = [at('a', 0), at('done', 0.5, { doneAt: 5 }), at('gone', 0.6, { deletedAt: 5 }), at('b', 1)];
  const moved = moveTodo(list, 1, 0);
  expect(openTodos(moved).map((t) => t.id)).toEqual(['b', 'a']);
  expect(moved).toHaveLength(4);
});

it('lists finished tasks, the last one first', () => {
  expect(doneTodos([at('a', 0, { doneAt: 1 }), at('b', 1), at('c', 2, { doneAt: 9 })]).map((t) => t.id)).toEqual(['c', 'a']);
});

it('names the days around today, also across months', () => {
  expect(dueLabel('2026-12-31', '2026-12-31')).toEqual({ text: 'Today', overdue: false });
  expect(dueLabel('2027-01-01', '2026-12-31')).toEqual({ text: 'Tomorrow', overdue: false });
  expect(dueLabel('2026-12-30', '2026-12-31')).toEqual({ text: 'Yesterday', overdue: true });
  expect(dueLabel('2026-12-01', '2026-12-31').overdue).toBe(true);
  expect(dueLabel('2028-03-04', '2026-12-31').text).toContain('2028');
});

it('keeps what it can of damaged data', () => {
  expect(sanitizeTodos([null, { title: 'no id' }, { id: 'x', title: 4, due: 'soon', doneAt: 'yes' }])).toEqual([
    { id: 'x', title: '', due: null, doneAt: null, position: 0, deletedAt: null, createdAt: 0, updatedAt: 0 },
  ]);
  expect(sanitizeTodos([{ id: 'x', due: '2026-02-31' }])[0].due).toBeNull();
  expect(sanitizeTodos('nope')).toEqual([]);
});
