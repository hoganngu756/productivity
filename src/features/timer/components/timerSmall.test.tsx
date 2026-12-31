import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import * as chimes from '../services/chime';
import { createTimerRepository } from '../services/repository';
import { TimerFeature } from './TimerFeature';

const MIN = 60_000;
beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 10, 18, 23, 50) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'locks');
});

async function start(stored: Record<string, unknown> = {}) {
  const storage = createMemoryAdapter();
  for (const [key, value] of Object.entries(stored)) await storage.set(`timer.${key}`, value);
  const repository = createTimerRepository(storage);
  const initial = await repository.load();
  const page = (active: boolean) => <TimerFeature active={active} initial={initial} repository={repository} />;
  const { rerender } = render(page(true));
  return (active: boolean) => rerender(page(active));
}
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const tab = (name: string) => screen.getByRole('tab', { name });
const OVER = 'Your focus session is over. Next is a short break.';

it('starts counting again at midnight, also while nothing runs', async () => {
  await start({ sessions: [1, 2].map((n) => ({ phase: 'focus', completedAt: Date.now() - n * 30 * MIN, durationMs: MIN })) });
  expect(screen.getByRole('img', { name: '2 of 4 focus sessions before a long break' })).toBeTruthy();
  advance(11 * MIN);
  expect(screen.getByText(/^0 focus sessions today/)).toBeTruthy();
  expect(screen.getByRole('img', { name: '0 of 4 focus sessions before a long break' })).toBeTruthy();
});

it('tells screen readers that a session is over, until you go on', async () => {
  const show = await start();
  press('Start');
  advance(25 * MIN + 500);
  expect(screen.getByText(OVER).getAttribute('aria-live')).toBe('polite');
  press('Start');
  expect(screen.queryByText(OVER)).toBeNull();
  // The other views say it themselves.
  show(false);
  advance(5 * MIN + 500);
  expect(screen.queryByText(/is over/)).toBeNull();
});

it('goes along the phases with the arrow keys, and switches with Enter or Space', async () => {
  await start();
  press('Start');
  tab('Focus').focus();
  const key = (name: string, code = name) => fireEvent.keyDown(document.activeElement!, { key: name, code });
  key('ArrowRight');
  expect(document.activeElement).toBe(tab('Short break'));
  // Only looking: the session goes on.
  expect(tab('Focus').getAttribute('aria-selected')).toBe('true');
  expect(key(' ', 'Space')).toBe(true);
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  key('ArrowLeft');
  key('ArrowLeft');
  expect(document.activeElement).toBe(tab('Long break'));
  key('Home');
  expect(document.activeElement).toBe(tab('Focus'));
  key('End');
  expect(document.activeElement).toBe(tab('Long break'));
  expect(['Focus', 'Short break', 'Long break'].map((name) => tab(name).tabIndex)).toEqual([0, -1, -1]);
});

it('leaves the chime to the window that was first', async () => {
  const chime = vi.spyOn(chimes, 'playChime').mockImplementation(() => {});
  const asked: string[] = [];
  let free = true;
  const request = (name: string, _: unknown, act: (lock: object | null) => unknown) => {
    asked.push(name);
    return Promise.resolve(act(free ? {} : null));
  };
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  await start();
  press('Start');
  advance(25 * MIN + 500);
  expect(chime).toHaveBeenCalledTimes(1);
  free = false;
  press('Start');
  advance(5 * MIN + 500);
  expect(chime).toHaveBeenCalledTimes(1);
  expect(new Set(asked).size).toBe(2);
});
