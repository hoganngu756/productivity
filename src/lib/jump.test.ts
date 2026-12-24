import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { finishJump, requestJump, useJump } from './jump';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('reaches a page that is open, or one that opens a little later, once', () => {
  const open = vi.fn();
  renderHook(() => useJump('note:a', open));
  const jump = { place: 'note:a', words: ['x'] };
  requestJump(jump);
  expect(open).toHaveBeenCalledWith(jump);

  const inside = { place: 'problem:p/s/code', words: ['x'] };
  requestJump(inside);
  expect(open).toHaveBeenCalledTimes(1);
  const late = vi.fn();
  renderHook(() => useJump('problem:p', late));
  expect(late).toHaveBeenCalledWith(inside);
  finishJump(inside);
  const later = vi.fn();
  renderHook(() => useJump('problem:p', later));
  expect(later).not.toHaveBeenCalled();
});

it('is forgotten when its page never shows up', () => {
  vi.useFakeTimers();
  requestJump({ place: 'note:b', words: ['x'] });
  vi.advanceTimersByTime(60_000);
  const open = vi.fn();
  renderHook(() => useJump('note:b', open));
  expect(open).not.toHaveBeenCalled();
});
