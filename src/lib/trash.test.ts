import { expect, it } from 'vitest';
import { KEEP_DELETED_MS, daysLeft, dropExpired, isLive, mergeLive } from './trash';

const item = (id: string, updatedAt: number, deletedAt: number | null = null) => ({ id, updatedAt, deletedAt });
const DAY = 24 * 60 * 60 * 1000;

it('keeps what was deleted for 30 days', () => {
  expect(KEEP_DELETED_MS).toBe(30 * DAY);
  const items = [item('live', 1), item('new', 1, 5 * DAY), item('old', 1, 1)];
  expect(dropExpired(items, 31 * DAY).map((i) => i.id)).toEqual(['live', 'new']);
  // The same list, so that nothing is saved for nothing.
  expect(dropExpired(items, DAY)).toBe(items);
  expect(daysLeft(item('a', 1, 0), 0)).toBe(30);
  expect(daysLeft(item('a', 1, 0), 29.5 * DAY)).toBe(1);
});

it('lets a backup bring back something deleted, as a newer edit than the deletion', () => {
  const merged = mergeLive([item('gone', 9, 9), item('other', 9, 9), item('mine', 5)], [item('gone', 2), item('mine', 2)]);
  expect(merged.filter(isLive).map((i) => i.id).sort()).toEqual(['gone', 'mine']);
  expect(merged.find((i) => i.id === 'gone')!.updatedAt).toBeGreaterThan(9);
  expect(merged.find((i) => i.id === 'other')!.deletedAt).toBe(9);
});
