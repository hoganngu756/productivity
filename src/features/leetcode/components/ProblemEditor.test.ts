import { describe, expect, it } from 'vitest';
import { formatEdited } from './ProblemEditor';

describe('formatEdited', () => {
  const now = Date.UTC(2026, 11, 23, 12);
  it('says how long ago, then falls back to the date', () => {
    expect(formatEdited(now - 20_000, now)).toBe('just now');
    expect(formatEdited(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(formatEdited(now - 3 * 3_600_000, now)).toBe('3 h ago');
    expect(formatEdited(now - 3 * 86_400_000, now)).toMatch(/2026/);
  });
});
