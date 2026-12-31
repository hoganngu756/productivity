import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTimerRepository } from '../services/repository';
import { TimerFeature } from './TimerFeature';

const MIN = 60_000;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function start(settings = {}) {
  const storage = createMemoryAdapter();
  await storage.set('timer.settings', settings);
  const repository = createTimerRepository(storage);
  const initial = await repository.load();
  const page = (active: boolean) => <TimerFeature active={active} initial={initial} repository={repository} />;
  const { rerender } = render(page(true));
  return (active: boolean) => rerender(page(active));
}
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const press = (name: string, role = 'button') => fireEvent.click(screen.getByRole(role, { name }));
const says = () => document.querySelector('.timer__prompt')!.textContent;

it('says when it is paused', async () => {
  await start();
  press('Start');
  advance(MIN);
  expect(says()).toBe('Time to focus.');
  press('Pause');
  expect(says()).toBe('Paused');
  expect(screen.getByTestId('clock').hasAttribute('data-paused')).toBe(true);
  press('Resume');
  expect(says()).toBe('Time to focus.');
  expect(screen.getByTestId('clock').hasAttribute('data-paused')).toBe(false);
});

it('says what you finished, until you go on', async () => {
  const show = await start({ longBreakInterval: 2 });
  press('Start');
  // Also when that happened in another view.
  show(false);
  advance(25 * MIN + 500);
  show(true);
  expect(says()).toBe('Focus session done. Time for a short break.');
  press('Start');
  expect(says()).toBe('Take a short break.');
  advance(5 * MIN + 500);
  expect(says()).toBe('Break over. Time to focus.');
  press('Start');
  advance(25 * MIN + 500);
  expect(says()).toBe('Focus session done. Time for a long break.');
  press('Focus', 'tab');
  expect(says()).toBe('Time to focus.');
});

it('says so for a minute when the next one started by itself', async () => {
  await start({ autoStartNext: true });
  press('Start');
  advance(25 * MIN + 500);
  expect(says()).toBe('Focus session done. Time for a short break.');
  advance(MIN);
  expect(says()).toBe('Take a short break.');
});
