import { expect, it } from 'vitest';
import { formatEdited } from './edited';

it('says how long ago, then falls back to the date', () => {
  const now = new Date(2026, 11, 23, 12).getTime();
  expect(formatEdited(now - 20_000, now)).toBe('just now');
  expect(formatEdited(now - 5 * 60_000, now)).toBe('5 min ago');
  expect(formatEdited(now - 3 * 3_600_000, now)).toBe('3 h ago');
  // The year only when it isn't this one.
  expect(formatEdited(now - 3 * 86_400_000, now)).not.toMatch(/2026/);
  expect(formatEdited(now - 400 * 86_400_000, now)).toMatch(/2025/);
});
