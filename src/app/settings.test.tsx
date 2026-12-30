import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createEventStore } from '../features/events';
import { createLeetCodeRepository } from '../features/leetcode';
import { createNotesRepository } from '../features/notes';
import { createTimerRepository } from '../features/timer';
import { playClick } from '../features/timer/services/chime';
import { createTodoStore } from '../features/todo';
import { createImageStore, createMemoryRecords } from '../lib/images';
import { memoryRecords } from '../lib/records';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { App } from './App';

vi.mock('../features/timer/services/chime', () => ({ playClick: vi.fn(), playChime: vi.fn(), primeAudio: vi.fn() }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

async function start(view: 'todo' | 'timer') {
  history.replaceState(null, '', `#/${view}`);
  const storage = createMemoryAdapter();
  const timer = createTimerRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  const notes = createNotesRepository(storage);
  render(
    <App
      initialTheme="light"
      timer={{ initial: await timer.load(), repository: timer }}
      leetcode={{ initial: await leetcode.load(), repository: leetcode }}
      notes={{ initial: await notes.load(), repository: notes }}
      todos={{ initial: [], store: createTodoStore(storage) }}
      events={{ initial: [], store: createEventStore(storage) }}
      images={createImageStore(createMemoryRecords())}
      backupFolder={memoryRecords()}
    />,
  );
  await act(() => new Promise((r) => setTimeout(r, 20)));
  return timer;
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const settings = () => within(screen.getByRole('dialog', { name: 'Settings' }));
const section = () => settings().getByRole('tab', { selected: true }).textContent;
const go = (name: string) => fireEvent.click(settings().getByRole('tab', { name }));

it('has one window for all settings, in sections', async () => {
  await start('todo');
  press('App settings');
  expect(settings().getAllByRole('tab').map((t) => t.textContent)).toEqual(['General', 'Timer', 'Calendar', 'Backup']);
  expect(section()).toBe('General');
  expect(settings().getByRole('tabpanel', { name: 'General' })).toBeTruthy();
  expect(settings().queryByRole('spinbutton', { name: 'Focus' })).toBeNull();
  go('Backup');
  expect(settings().getByRole('button', { name: 'Export backup' })).toBeTruthy();
  expect(settings().queryByRole('radio', { name: 'Dark' })).toBeNull();
});

it('changes the timer from another view', async () => {
  const timer = await start('todo');
  press('App settings');
  go('Timer');
  fireEvent.change(settings().getByRole('spinbutton', { name: 'Focus' }), { target: { value: '40' } });
  expect((await timer.load()).settings.durations.focus).toBe(40);
  press('Close settings');
  expect(screen.getByTestId('clock').textContent).toBe('40:00');
});

it('opens at the timer from the timer, and at the start from the gear', async () => {
  await start('timer');
  press('Timer settings');
  expect(section()).toBe('Timer');
  press('Close settings');
  press('App settings');
  expect(section()).toBe('General');
});

it('has the click sound with what is for the whole app', async () => {
  await start('todo');
  press('App settings');
  go('Timer');
  expect(settings().queryByRole('switch', { name: 'Click sound on buttons' })).toBeNull();
  go('General');
  fireEvent.click(settings().getByRole('switch', { name: 'Click sound on buttons' }));
  vi.mocked(playClick).mockClear();
  press('Close settings');
  expect(playClick).not.toHaveBeenCalled();
});

it('goes through the sections with the arrow keys', async () => {
  await start('todo');
  press('App settings');
  const key = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name });
  act(() => settings().getByRole('tab', { name: 'General' }).focus());
  key('ArrowDown');
  expect(section()).toBe('Timer');
  expect(document.activeElement!.textContent).toBe('Timer');
  key('ArrowUp');
  key('ArrowUp');
  expect(section()).toBe('Backup');
  key('Home');
  expect(section()).toBe('General');
});

it('keeps what you were typing when you look at another section', async () => {
  await start('todo');
  press('App settings');
  go('Calendar');
  press('Connect a calendar');
  const address = () => settings().getByLabelText('Paste it here:') as HTMLInputElement;
  fireEvent.change(address(), { target: { value: 'https://calendar' } });
  go('General');
  go('Calendar');
  expect(address().value).toBe('https://calendar');
});
