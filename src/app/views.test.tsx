import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { VIEWS, useView, viewFromHash } from './views';

afterEach(cleanup);

it('reads the view from the first part of the hash', () => {
  expect(viewFromHash('#/leetcode')).toBe('leetcode');
  expect(viewFromHash('#/leetcode/some-id')).toBe('leetcode');
  expect(viewFromHash('#/timer')).toBe('timer');
  expect(viewFromHash('#/nope')).toBe('todo');
  expect(viewFromHash('')).toBe('todo');
  expect(VIEWS[0]).toBe('todo');
});

it('knows the notes view', () => expect(viewFromHash('#/notes/topic/x')).toBe('notes'));

it('links back to where you were in the other view, and to the start of the current one', () => {
  const go = (hash: string) =>
    act(() => {
      window.location.hash = hash;
      window.dispatchEvent(new Event('hashchange'));
    });
  go('#/leetcode/some-id');
  const { result } = renderHook(() => useView());
  expect(result.current.links.leetcode).toBe('#/leetcode');
  go('#/timer');
  expect(result.current.view).toBe('timer');
  expect(result.current.links.leetcode).toBe('#/leetcode/some-id');
});

it('goes back to the to-do list itself, not to the task a search opened', () => {
  window.location.hash = '#/todo/some-id';
  const { result } = renderHook(() => useView());
  expect(result.current.view).toBe('todo');
  act(() => {
    window.location.hash = '#/timer';
    window.dispatchEvent(new Event('hashchange'));
  });
  expect(result.current.links.todo).toBe('#/todo');
});
