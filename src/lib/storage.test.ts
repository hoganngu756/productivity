import { afterEach, expect, it, vi } from 'vitest';
import { createLocalStorageAdapter } from './storage';

afterEach(() => vi.restoreAllMocks());

it('reports whether a value was stored', async () => {
  const storage = createLocalStorageAdapter('test:');
  expect(await storage.set('a', 1)).toBe(true);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  expect(await storage.set('a', 2)).toBe(false);
  expect(await storage.get('a')).toBe(1);
});

it('tells subscribers when another tab changes their key', () => {
  const storage = createLocalStorageAdapter('test:');
  const listener = vi.fn();
  const stop = storage.subscribe('a', listener);
  const change = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key }));

  change('test:b');
  expect(listener).not.toHaveBeenCalled();
  change('test:a');
  // null: everything was cleared.
  change(null);
  expect(listener).toHaveBeenCalledTimes(2);
  stop();
  change('test:a');
  expect(listener).toHaveBeenCalledTimes(2);
});
