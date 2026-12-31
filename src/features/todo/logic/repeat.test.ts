import { expect, it } from 'vitest';
import { firstOn, nextAfter, repeatLabel, sanitizeRepeat } from '../../../lib/repeat';
import { createTodo, finishTodo, reopenTodo, sanitizeTodos, type Todo } from './todo';

const DAILY = { days: [0, 1, 2, 3, 4, 5, 6] };
const WORK = { days: [1, 2, 3, 4, 5] };
// A Saturday.
const TODAY = '2026-12-26';
const task = (more: Partial<Todo>): Todo => ({ ...createTodo({ title: 'Run' }, []), id: 'a', updatedAt: 1, ...more });

it('finds the next day', () => {
  expect(nextAfter(DAILY, TODAY)).toBe('2026-12-27');
  expect(nextAfter(WORK, '2026-12-25')).toBe('2026-12-28');
  expect(nextAfter({ days: [6] }, TODAY)).toBe('2027-01-02');
  expect(firstOn({ days: [6] }, TODAY)).toBe(TODAY);
});

it('keeps to the end of the month in short ones', () => {
  const last = { date: 31 };
  expect(nextAfter(last, '2027-01-31')).toBe('2027-02-28');
  expect(nextAfter(last, '2027-02-28')).toBe('2027-03-31');
  expect(nextAfter({ date: 5 }, TODAY)).toBe('2027-01-05');
  expect(firstOn({ date: 28 }, TODAY)).toBe('2026-12-28');
});

it('says how often', () => {
  expect([DAILY, WORK, { days: [0, 1] }, { date: 1 }, { date: 12 }, { date: 22 }].map(repeatLabel)).toEqual([
    'every day', 'every weekday', 'every Mon and Sun', 'every month on the 1st', 'every month on the 12th', 'every month on the 22nd',
  ]);
});

it('comes back once finished, on the next day from today', () => {
  const todos = finishTodo([task({ repeat: DAILY, due: '2026-12-20', color: 'pink', x: 0.5, y: 40 })], 'a', TODAY, 99);
  expect(todos).toHaveLength(2);
  const [done, next] = todos;
  expect([done.doneAt, done.nextId]).toEqual([99, next.id]);
  expect(next).toMatchObject({ title: 'Run', due: '2026-12-27', doneAt: null, nextId: null, repeat: DAILY, color: 'pink', x: 0.5, y: 40 });
  // Finished early, it skips the day that was meant.
  expect(finishTodo([task({ repeat: { days: [1] }, due: '2026-12-28' })], 'a', TODAY)[1].due).toBe('2027-01-04');
  expect(finishTodo([task({})], 'a', TODAY)).toHaveLength(1);
});

it('takes the next one back when the task is not finished after all', () => {
  const finished = finishTodo([task({ repeat: DAILY, due: TODAY })], 'a', TODAY);
  const back = reopenTodo(finished, 'a');
  expect(back).toHaveLength(1);
  expect(back[0]).toMatchObject({ doneAt: null, nextId: null, repeat: DAILY });
  // Once that one is finished too, only the newest goes on repeating.
  const twice = finishTodo(finished, finished[1].id, '2026-12-27');
  const old = reopenTodo(twice, 'a');
  expect(old).toHaveLength(3);
  expect(old.find((t) => t.id === 'a')).toMatchObject({ doneAt: null, repeat: null });
});

it('reads what is stored, and drops what is no repeat', () => {
  expect(sanitizeRepeat({ days: [3, 1, 1, 9, 'x'] })).toEqual({ days: [1, 3] });
  expect(sanitizeRepeat({ date: 31 })).toEqual({ date: 31 });
  for (const bad of [null, 'daily', { days: [] }, { date: 0 }, { date: 32 }]) expect(sanitizeRepeat(bad)).toBeNull();
  const [old] = sanitizeTodos([{ id: 'a', title: 'Old' }]);
  expect([old.repeat, old.nextId]).toEqual([null, null]);
  // Nothing to count from.
  expect(sanitizeTodos([{ id: 'a', repeat: DAILY }])[0].repeat).toBeNull();
});
