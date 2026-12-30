import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CrashGuard } from './CrashScreen';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('says what went wrong instead of showing nothing', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => {
    throw new Error('links is not iterable');
  };
  render(<CrashGuard><Broken /></CrashGuard>);
  expect(screen.getByRole('alert').textContent).toContain('Your notes are still in this browser');
  expect(screen.getByText(/links is not iterable/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
});
