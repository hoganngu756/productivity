import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { memoryRecords } from '../lib/records';
import { createAutoBackup, type FolderRecord } from './autoBackup';
import { fakeFolder } from '../test/fakeFolder';

const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60_000;
let changed = 0;
let stop = () => {};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 1, 12) });
  changed = Date.now();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

function setup(folder = fakeFolder('Backups'), records = memoryRecords<FolderRecord>()) {
  const write = vi.fn(async () => `saved at ${Date.now()}`);
  const pick = vi.fn(async () => folder.handle);
  const auto = createAutoBackup({ records, write, pick, lastChange: () => changed });
  const start = async () => {
    stop = auto.start();
    await vi.advanceTimersByTimeAsync(0);
  };
  return { auto, folder, records, write, pick, start };
}
const TODAY = 'productivity-auto-backup-2026-12-01.json';

it('saves as soon as a folder is chosen, and then a while after each change', async () => {
  const { auto, folder, write, start } = setup();
  await start();
  expect(auto.state().status).toBe('off');
  await auto.choose();
  expect(auto.state()).toMatchObject({ status: 'on', folder: 'Backups', savedAt: Date.now() });
  expect([...folder.files.keys()]).toEqual([TODAY]);
  await vi.advanceTimersByTimeAsync(30 * MINUTE);
  expect(write).toHaveBeenCalledTimes(1);
  changed = Date.now();
  await vi.advanceTimersByTimeAsync(2 * MINUTE);
  expect(write).toHaveBeenCalledTimes(2);
  // Not every minute while you go on writing.
  changed = Date.now();
  await vi.advanceTimersByTimeAsync(2 * MINUTE);
  expect(write).toHaveBeenCalledTimes(2);
  // But right away when you leave.
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  await vi.advanceTimersByTimeAsync(0);
  expect(write).toHaveBeenCalledTimes(3);
  vi.restoreAllMocks();
  expect(folder.files.size).toBe(1);
});

it('keeps one file for each of the last 7 days, and never touches files it did not make', async () => {
  const folder = fakeFolder('Backups', { [TODAY]: 'from another browser', 'mine.txt': 'x' });
  const { auto, start } = setup(folder);
  await start();
  await auto.choose();
  expect(folder.files.get(TODAY)).toBe('from another browser');
  expect(folder.files.has(TODAY.replace('.json', '-2.json'))).toBe(true);
  for (let i = 0; i < 9; i += 1) {
    await vi.advanceTimersByTimeAsync(DAY);
    changed = Date.now();
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
  }
  expect(folder.files.get(TODAY)).toBe('from another browser');
  expect(folder.files.get('mine.txt')).toBe('x');
  expect(folder.files.size).toBe(2 + 7);
  expect(folder.files.has(TODAY.replace('.json', '-2.json'))).toBe(false);
});

it('goes on after a reload, once the browser allows it again', async () => {
  const first = setup();
  await first.start();
  await first.auto.choose();
  stop();
  changed = Date.now() + 1;
  first.folder.permission = 'prompt';
  const { auto, write, start } = setup(first.folder, first.records);
  await start();
  expect(auto.state()).toMatchObject({ status: 'paused', folder: 'Backups' });
  expect(write).not.toHaveBeenCalled();
  await auto.resume();
  expect(auto.state().status).toBe('on');
  expect(write).toHaveBeenCalledTimes(1);
});

it('says when it fails, and recovers', async () => {
  const { auto, folder, start } = setup();
  await start();
  await auto.choose();
  folder.broken = true;
  await auto.save();
  expect(auto.state().status).toBe('failed');
  folder.broken = false;
  await auto.save();
  expect(auto.state().status).toBe('on');
});

it('does nothing when no folder is picked, and stops when turned off', async () => {
  const { auto, folder, pick, write, start } = setup();
  await start();
  pick.mockRejectedValueOnce(new DOMException('', 'AbortError'));
  await auto.choose();
  expect(auto.state().status).toBe('off');
  await auto.choose();
  await auto.turnOff();
  changed = Date.now() + 1;
  await vi.advanceTimersByTimeAsync(20 * MINUTE);
  expect(auto.state().status).toBe('off');
  expect(write).toHaveBeenCalledTimes(1);
  expect(folder.files.size).toBe(1);
});

it('knows when the browser can’t do it', () => {
  const auto = createAutoBackup({ records: memoryRecords(), write: async () => '', lastChange: () => 0 });
  expect(auto.state().status).toBe('unsupported');
});
