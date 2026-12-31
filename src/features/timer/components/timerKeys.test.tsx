import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTimerRepository } from '../services/repository';
import { TimerFeature } from './TimerFeature';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function start() {
  const repository = createTimerRepository(createMemoryAdapter());
  const initial = await repository.load();
  const { container } = render(<TimerFeature initial={initial} repository={repository} />);
  return container;
}
const press = (key: string, more: KeyboardEventInit = {}) => fireEvent.keyDown(document.body, { key, ...more });
const clock = () => screen.getByTestId('clock').textContent;
const run = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  act(() => void vi.advanceTimersByTime(60_000));
};

it('resets with R, which ⌘Z takes back', async () => {
  await start();
  run();
  expect(clock()).toBe('24:00');
  press('r');
  expect(clock()).toBe('25:00');
  expect(press('z', { ctrlKey: true })).toBe(false);
  expect(clock()).toBe('24:00');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  // Nothing left.
  expect(press('z', { ctrlKey: true })).toBe(true);
});

it('skips with S', async () => {
  await start();
  press('s');
  expect(clock()).toBe('05:00');
});

it('leaves these keys to the browser with ⌘, and to other views', async () => {
  const container = await start();
  run();
  expect(press('r', { ctrlKey: true })).toBe(true);
  container.hidden = true;
  press('r');
  press('s');
  expect(clock()).toBe('24:00');
});

it('can take back a stop after its message is gone, until you start again', async () => {
  await start();
  run();
  press('r');
  act(() => void vi.advanceTimersByTime(5 * 60_000));
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  // Looking at another phase doesn't lose it either.
  fireEvent.click(screen.getByRole('tab', { name: 'Long break' }));
  expect(clock()).toBe('15:00');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(press('z', { ctrlKey: true })).toBe(false);
  expect(clock()).toBe('24:00');
  expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();

  press('s');
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start' }));
  expect(press('z', { ctrlKey: true })).toBe(true);
  expect(clock()).toBe('05:00');
});
