import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalStorageAdapter } from '../../../lib/storage';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import * as chimes from '../services/chime';
import { createTimerRepository } from '../services/repository';
import { SettingsPanel } from './SettingsPanel';
import { TimerFeature } from './TimerFeature';

const DIGIT = /\d/;

async function setup(stored: Record<string, unknown> = {}) {
  const storage = createMemoryAdapter();
  for (const [key, value] of Object.entries(stored)) await storage.set(`timer.${key}`, value);
  const repository = createTimerRepository(storage);
  const initial = await repository.load();
  render(<TimerFeature initial={initial} repository={repository} settingsWindow={(timer) => <SettingsPanel {...timer} />} />);
  return { repository };
}

function advance(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('TimerFeature: browser tab title', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.title = '';
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('never puts a digit in document.title while hiding is on, through a full focus session and break', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));

    const titles = new Set<string>();
    // 25 min focus + 5 min break, checked every half second.
    for (let elapsed = 0; elapsed <= 31 * 60_000; elapsed += 500) {
      advance(500);
      expect(document.title).not.toMatch(DIGIT);
      titles.add(document.title);
      if (screen.queryByRole('button', { name: 'Start' })) {
        fireEvent.click(screen.getByRole('button', { name: 'Start' }));
      }
    }
    expect(titles).toEqual(new Set(['Focus', 'Short break']));
  });

  it('shows MM:SS when hiding is off, and the settings preview mirrors the real title', async () => {
    await setup();
    const preview = screen.getByTestId('tab-preview-title');
    const hideSwitch = screen.getByRole('switch', { name: 'Hide the countdown in the tab' });

    expect((hideSwitch as HTMLInputElement).checked).toBe(true);
    expect(document.title).toBe('Focus');
    expect(preview.textContent).toBe(document.title);

    fireEvent.click(hideSwitch);
    expect(document.title).toBe('25:00 · Focus');
    expect(preview.textContent).toBe(document.title);

    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    advance(61_000);
    expect(document.title).toBe('23:59 · Focus');
    expect(preview.textContent).toBe(document.title);

    fireEvent.click(hideSwitch);
    expect(document.title).toBe('Focus');
    advance(10_000);
    expect(document.title).toBe('Focus');
    expect(preview.textContent).toBe('Focus');
  });

  it('says which lengths are allowed, and that the old one was kept', async () => {
    await setup();
    const field = screen.getByRole('spinbutton', { name: 'Focus' }) as HTMLInputElement;
    const error = () => document.getElementById(field.getAttribute('aria-describedby') ?? '')?.textContent;
    fireEvent.change(field, { target: { value: '' } });
    expect(error()).toBeFalsy();
    fireEvent.change(field, { target: { value: '500' } });
    expect(error()).toBe('Use a whole number from 1 to 180.');
    fireEvent.blur(field);
    expect(field.value).toBe('25');
    expect(error()).toBe('Kept 25. Use a whole number from 1 to 180.');
    fireEvent.change(field, { target: { value: '30' } });
    expect(error()).toBeFalsy();
  });

  it('keeps the length you had while you type one that is too long', async () => {
    const { repository } = await setup();
    const field = screen.getByRole('spinbutton', { name: 'Focus' }) as HTMLInputElement;
    fireEvent.focus(field);
    for (const value of ['2', '20', '200']) fireEvent.change(field, { target: { value } });
    expect(field.value).toBe('200');
    expect((await repository.load()).settings.durations.focus).toBe(25);
    fireEvent.blur(field);
    expect(field.value).toBe('25');
    expect(screen.getByText('Kept 25. Use a whole number from 1 to 180.')).toBeTruthy();
    expect(screen.getByTestId('clock').textContent).toBe('25:00');
    // One that you did choose is the one to keep from then on.
    fireEvent.focus(field);
    for (const value of ['4', '45']) fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
    fireEvent.focus(field);
    for (const value of ['4', '']) fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
    expect(field.value).toBe('45');
  });

  it('Space starts and pauses the timer', async () => {
    await setup();
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    advance(5_000);
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(screen.getByTestId('clock').textContent).toBe('24:55');
  });
});

describe('TimerFeature: stopping and counting', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 10, 12));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  const clock = () => screen.getByTestId('clock').textContent;
  const press = (name: string, role = 'button') => fireEvent.click(screen.getByRole(role, { name }));
  const undo = () => screen.queryByRole('button', { name: 'Undo' });
  const dots = () => document.querySelectorAll('.timer__dot[data-filled="true"]').length;
  const hour = 3_600_000;
  const session = (hoursAgo: number) => ({ phase: 'focus', completedAt: Date.now() - hoursAgo * hour, durationMs: 1 });

  it.each([
    ['Reset', 'button'],
    ['Skip', 'button'],
    ['Long break', 'tab'],
  ])('carries on after %s is undone', async (name, role) => {
    await setup();
    press('Start');
    advance(60_000);
    press(name, role);
    expect(screen.getByRole('status').textContent).toBe('Stopped your focus session.');
    // The time until you undo it doesn't count.
    advance(5_000);
    press('Undo');
    expect(clock()).toBe('24:00');
    advance(1_000);
    expect(clock()).toBe('23:59');
    expect(undo()).toBeNull();
  });

  it('undoes to a pause, and offers nothing when nothing was lost', async () => {
    await setup();
    press('Skip');
    press('Focus', 'tab');
    expect(undo()).toBeNull();
    press('Start');
    advance(60_000);
    press('Pause');
    // Already there.
    press('Focus', 'tab');
    expect(clock()).toBe('24:00');
    press('Reset');
    press('Undo');
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(clock()).toBe('24:00');
    press('Reset');
    press('Start');
    expect(undo()).toBeNull();
  });

  it('leaves Space to the button you went to with the keyboard', async () => {
    await setup();
    const space = () => fireEvent.keyDown(document.activeElement!, { code: 'Space', key: ' ' });
    const skip = screen.getByRole('button', { name: 'Skip' });
    fireEvent.pointerDown(skip);
    act(() => skip.focus());
    // False when the browser is kept from pressing the button.
    expect(space()).toBe(false);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    fireEvent.keyDown(skip, { key: 'Tab' });
    act(() => screen.getByRole('button', { name: 'Timer settings' }).focus());
    expect(space()).toBe(true);
    expect(fireEvent.keyUp(document.activeElement!, { code: 'Space', key: ' ' })).toBe(true);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('leaves Space alone while a window is open', async () => {
    await setup();
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.setAttribute('open', '');
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    dialog.remove();
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
  });

  it('counts a session on the day it ended, not when the app was opened again', async () => {
    const endsAt = Date.now() - 20 * hour;
    const { repository } = await setup({ state: { phase: 'focus', status: 'running', endsAt, remainingMs: 1, completedFocus: 0 } });
    expect(screen.getByText(/^0 focus sessions today/)).toBeTruthy();
    expect((await repository.load()).sessions[0].completedAt).toBe(endsAt);
  });

  it('waits for you, quietly, when a session ended while you were away', async () => {
    const chime = vi.spyOn(chimes, 'playChime');
    const settings = { autoStartNext: true };
    const ended = (ago: number) => ({ settings, state: { phase: 'focus', status: 'running', endsAt: Date.now() - ago, remainingMs: 1, completedFocus: 0 } });
    await setup(ended(20 * hour));
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
    expect(screen.getByText('Focus session done. Time for a short break.')).toBeTruthy();
    expect(chime).not.toHaveBeenCalled();
    cleanup();
    await setup(ended(60_000));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(chime).toHaveBeenCalledTimes(1);
    chime.mockRestore();
  });

  it('shows as many dots as sessions today, and gives a long break after enough of those', async () => {
    const state = { phase: 'focus', status: 'idle', endsAt: null, remainingMs: 1, completedFocus: 3 };
    await setup({ state, sessions: [session(30), session(29), session(28)] });
    expect(dots()).toBe(0);
    press('Start');
    advance(25 * 60_000 + 500);
    expect(dots()).toBe(1);
    expect(screen.getByText('Focus session done. Time for a short break.')).toBeTruthy();
    cleanup();

    await setup({ state: { ...state, completedFocus: 0 }, sessions: [session(3), session(2), session(1)] });
    expect(dots()).toBe(3);
    press('Long break', 'tab');
    expect(dots()).toBe(3);
    press('Focus', 'tab');
    press('Start');
    advance(25 * 60_000 + 500);
    expect(screen.getByText('Focus session done. Time for a long break.')).toBeTruthy();
    expect(dots()).toBe(4);
  });
});

describe('TimerFeature: settings and other windows', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('says that a new length waits for the next session, while you are in one', async () => {
    await setup();
    const hint = () => screen.queryByText('Changes apply after the session you’re in.');
    expect(hint()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(hint()).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(hint()).toBeNull();
  });

  it('puts the lengths first', async () => {
    await setup();
    expect(document.querySelector('legend')!.textContent).toBe('Durations (minutes)');
  });

  it('follows what another window does', async () => {
    const repository = createTimerRepository(createLocalStorageAdapter());
    const onEnd = vi.fn();
    render(<TimerFeature initial={await repository.load()} repository={repository} onEnd={onEnd} />);
    const other = createTimerRepository(createLocalStorageAdapter());
    /** Browsers tell only the other windows. */
    const tell = (key: string | null) =>
      act(async () => {
        window.dispatchEvent(new StorageEvent('storage', { key: key && `productivity:timer.${key}` }));
        await new Promise((r) => setTimeout(r, 5));
      });
    const { settings, state } = await other.load();
    const endsAt = Date.now() + 60_000;
    await other.saveState({ ...state, status: 'running', endsAt });
    await tell('state');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(onEnd).not.toHaveBeenCalled();

    await other.saveState({ ...state, status: 'paused', endsAt: null, remainingMs: 59_000 });
    await tell('state');
    expect(screen.getByTestId('clock').textContent).toBe('00:59');

    // It noticed a moment earlier that the session was over.
    await other.saveState({ ...state, status: 'running', endsAt: Date.now() + 300 });
    await tell('state');
    await other.saveState({ ...state, phase: 'shortBreak', status: 'idle', endsAt: null, remainingMs: 300_000 });
    await other.saveSessions([{ phase: 'focus', completedAt: Date.now(), durationMs: 1 }]);
    await tell('state');
    await tell('sessions');
    expect(onEnd).toHaveBeenCalledWith({ phase: 'focus', next: 'shortBreak', started: false });
    expect(screen.getByText(/^1 focus session today/)).toBeTruthy();

    await other.saveSettings({ ...settings, durations: { ...settings.durations, shortBreak: 7 } });
    await other.saveState({ ...state, phase: 'shortBreak', status: 'idle', endsAt: null, remainingMs: 420_000 });
    await tell('settings');
    await tell('state');
    expect(screen.getByTestId('clock').textContent).toBe('07:00');

    // Everything cleared: keep going with what is here.
    localStorage.clear();
    await tell(null);
    expect(screen.getByTestId('clock').textContent).toBe('07:00');
  });
});
