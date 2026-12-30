import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { playClick } from '../services/chime';
import { createTimerRepository } from '../services/repository';
import { SettingsPanel } from './SettingsPanel';
import { TimerFeature } from './TimerFeature';

vi.mock('../services/chime', () => ({ playClick: vi.fn(), playChime: vi.fn(), primeAudio: vi.fn() }));

async function setup(settings = {}) {
  const storage = createMemoryAdapter();
  await storage.set('timer.settings', settings);
  const repository = createTimerRepository(storage);
  render(<TimerFeature initial={await repository.load()} repository={repository} settingsWindow={(timer) => <SettingsPanel {...timer} />} />);
}

describe('button sounds', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(playClick).mockClear();
  });

  it('clicks on every button, switch, and Space press', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Long break' }));
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    fireEvent.click(screen.getByRole('button', { name: 'Timer settings' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Auto-start the next session' }));
    expect(playClick).toHaveBeenCalledTimes(6);
  });

  it('stays quiet when turned off', async () => {
    await setup({ buttonSounds: false });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(playClick).not.toHaveBeenCalled();
  });
});
