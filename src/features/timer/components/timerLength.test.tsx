import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTimerRepository } from '../services/repository';
import { TimerFeature } from './TimerFeature';

const MIN = 60_000;
beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 10, 18, 12) }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function start(focusToday = 0) {
  const storage = createMemoryAdapter();
  const sessions = Array.from({ length: focusToday }, (_, i) => ({ phase: 'focus', completedAt: Date.now() - (i + 1) * 30 * MIN, durationMs: MIN }));
  await storage.set('timer.sessions', sessions);
  const repository = createTimerRepository(storage);
  render(<TimerFeature initial={await repository.load()} repository={repository} />);
  return async () => (await repository.load()).settings.durations;
}
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const press = (name: string, role = 'button') => fireEvent.click(screen.getByRole(role, { name }));
const clock = () => screen.getByTestId('clock').textContent;
const field = () => screen.queryByRole<HTMLInputElement>('textbox');
const open = (name: string) => press(`Change the length of ${name}, now 25 minutes`.replace('25', name === 'Focus' ? '25' : '5'));
const type = (value: string) => fireEvent.change(field()!, { target: { value } });
const enter = () => fireEvent.submit(field()!.form!);

it('changes the length when you click the time', async () => {
  const saved = await start();
  open('Focus');
  expect(document.activeElement).toBe(field());
  expect(field()!.value).toBe('25');
  type('50');
  enter();
  expect(field()).toBeNull();
  expect(clock()).toBe('50:00');
  expect((await saved()).focus).toBe(50);
  expect(document.activeElement).toBe(screen.getByTestId('clock').querySelector('button'));
  // Only of the phase you're in, and also when you just go on.
  press('Short break', 'tab');
  open('Short break');
  type('10');
  fireEvent.blur(field()!);
  expect(clock()).toBe('10:00');
  expect(await saved()).toEqual({ focus: 50, shortBreak: 10, longBreak: 15 });
});

it('says what is allowed, and forgets it with Escape or when you leave', async () => {
  const saved = await start();
  open('Focus');
  type('200');
  enter();
  expect(screen.getByText('Use a whole number from 1 to 180.')).toBeTruthy();
  fireEvent.keyDown(field()!, { key: 'Escape' });
  expect(clock()).toBe('25:00');
  open('Focus');
  type('');
  fireEvent.blur(field()!);
  expect(clock()).toBe('25:00');
  expect((await saved()).focus).toBe(25);
});

it('only does so while the timer is stopped', async () => {
  await start();
  press('Start');
  expect(screen.getByTestId('clock').querySelector('button')).toBeNull();
  press('Pause');
  expect(screen.getByTestId('clock').querySelector('button')).toBeNull();
  press('Reset');
  expect(screen.getByTestId('clock').querySelector('button')).toBeTruthy();
});

it('says what the dots count to', async () => {
  await start(3);
  expect(screen.getByText('3 of 4 until a long break')).toBeTruthy();
  press('Start');
  advance(25 * MIN + 500);
  expect(screen.getByText('4 of 4 done')).toBeTruthy();
});

it('names Reset and Skip, and has nothing to reset before you start', async () => {
  await start();
  const reset = screen.getByRole('button', { name: 'Reset' });
  expect(reset.textContent).toBe('Reset');
  expect(screen.getByRole('button', { name: 'Skip' }).textContent).toBe('Skip');
  expect(reset.getAttribute('aria-disabled')).toBe('true');
  press('Start');
  expect(reset.getAttribute('aria-disabled')).toBeNull();
});
