import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
import { createTimerRepository } from '../services/repository';
import { TimerFeature } from './TimerFeature';

const mini = () => screen.queryByRole('region', { name: 'Small timer' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function setup() {
  const repository = createTimerRepository(createMemoryAdapter());
  const initial = await repository.load();
  const page = (active: boolean) => <TimerFeature initial={initial} repository={repository} active={active} />;
  const { rerender } = render(page(true));
  return { repository, visit: (view: 'timer' | 'other') => rerender(page(view === 'timer')) };
}

/** Lets what was stored be read. */
const settle = () => act(async () => {});

describe('the small timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows in the other views during a session, and not before one', async () => {
    const { visit } = await setup();
    visit('other');
    expect(mini()).toBeNull();
    visit('timer');
    press('Start');
    expect(mini()).toBeNull();
    visit('other');
    act(() => void vi.advanceTimersByTime(61_000));
    expect(mini()!.textContent).toContain('23:59');
    expect(mini()!.textContent).toContain('Focus');
    expect(screen.getByRole('link', { name: /Open timer/ }).getAttribute('href')).toBe('#/timer');
  });

  it('pauses and resumes', async () => {
    const { visit } = await setup();
    press('Start');
    visit('other');
    press('Pause timer');
    act(() => void vi.advanceTimersByTime(60_000));
    expect(mini()!.textContent).toContain('25:00');
    press('Resume timer');
    act(() => void vi.advanceTimersByTime(60_000));
    expect(mini()!.textContent).toContain('24:00');
  });

  it('can be hidden, and brought back in Settings', async () => {
    const { visit, repository } = await setup();
    press('Start');
    visit('other');
    press('Hide small timer');
    expect(mini()).toBeNull();
    expect((await repository.load()).settings.smallTimer).toBe(false);
    visit('timer');
    press('Settings');
    fireEvent.click(screen.getByRole('switch', { name: 'Show a small timer in the other tabs' }));
    visit('other');
    expect(mini()).toBeTruthy();
  });

  it('moves where you drag it, stays in the window, and is there again next time', async () => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
    const { visit } = await setup();
    press('Start');
    visit('other');
    await settle();
    const drag = (dx: number, dy: number) => {
      const el = mini()!;
      const right = 1000 - parseFloat(el.style.getPropertyValue('--right'));
      const bottom = 800 - parseFloat(el.style.getPropertyValue('--bottom'));
      el.getBoundingClientRect = () => ({ right, bottom, width: 200, height: 50 }) as DOMRect;
      fireEvent.pointerDown(el, { button: 0, clientX: 900, clientY: 700 });
      // A quick movement is outside of it at once.
      fireEvent.pointerMove(document.body, { clientX: 900 + dx, clientY: 700 + dy });
      fireEvent.pointerUp(document.body, { clientX: 900 + dx, clientY: 700 + dy });
    };
    const at = () => [mini()!.style.getPropertyValue('--right'), mini()!.style.getPropertyValue('--bottom')];
    expect(at()).toEqual(['16px', '16px']);
    drag(-100, -200);
    expect(at()).toEqual(['116px', '216px']);
    drag(-5000, 5000);
    expect(at()).toEqual(['792px', '8px']);

    visit('timer');
    visit('other');
    await settle();
    expect(at()).toEqual(['792px', '8px']);
  });

  it('leaves the cursor in your note when you press on it', async () => {
    const { visit } = await setup();
    press('Start');
    visit('other');
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Pause timer' }))).toBe(false);
  });

  it('doesn’t open the timer when a drag ends on the time', async () => {
    const { visit } = await setup();
    press('Start');
    visit('other');
    await settle();
    const link = screen.getByRole('link', { name: /Open timer/ });
    fireEvent.pointerDown(link, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(link, { clientX: 60, clientY: 10 });
    fireEvent.pointerUp(link, { clientX: 60, clientY: 10 });
    expect(fireEvent.click(link)).toBe(false);
    // The next, plain click does.
    fireEvent.pointerDown(link, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(link, { clientX: 10, clientY: 10 });
    expect(fireEvent.click(link)).toBe(true);
  });
});
