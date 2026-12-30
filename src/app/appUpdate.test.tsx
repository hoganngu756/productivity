import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppUpdate } from './appUpdate';
import { UpdateBanner } from './UpdateBanner';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

class FakeWorker extends EventTarget {
  state = 'installing';
  postMessage = vi.fn();
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}
class FakeRegistration extends EventTarget {
  waiting: FakeWorker | null = null;
  installing: FakeWorker | null = null;
  update = vi.fn(async () => {});
}

/** `installed`: this isn't the first visit, so a copy of the app already runs the page. */
async function start({ installed = true, waiting = null as FakeWorker | null } = {}) {
  const registration = Object.assign(new FakeRegistration(), { waiting });
  const container = Object.assign(new EventTarget(), {
    controller: installed ? {} : null,
    register: vi.fn(async () => registration),
  });
  const reload = vi.fn();
  const update = createAppUpdate(container as unknown as ServiceWorkerContainer, reload);
  render(<UpdateBanner update={update} />);
  await waitFor(() => expect(container.register).toHaveBeenCalledWith('/sw.js'));
  await Promise.resolve();
  const find = () => {
    const worker = new FakeWorker();
    registration.installing = worker;
    registration.dispatchEvent(new Event('updatefound'));
    return worker;
  };
  return { container, reload, find, registration };
}
const button = () => screen.queryByRole('button', { name: 'Update now' });

describe('updating the installed app', () => {
  it('offers a new version once all of it is there, and reloads into it', async () => {
    const { container, reload, find } = await start();
    const worker = find();
    expect(button()).toBeNull();
    worker.become('installed');
    fireEvent.click(await screen.findByRole('button', { name: 'Update now' }));
    expect(worker.postMessage).toHaveBeenCalledWith('update');
    expect(reload).not.toHaveBeenCalled();
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('offers a version that was already waiting', async () => {
    await start({ waiting: new FakeWorker() });
    expect(await screen.findByRole('button', { name: 'Update now' })).toBeTruthy();
  });

  it('says nothing and doesn’t reload on the first visit', async () => {
    const { container, reload, find } = await start({ installed: false });
    find().become('installed');
    container.dispatchEvent(new Event('controllerchange'));
    expect(button()).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('looks for a new version when you come back to an app that stayed open, but not every time', async () => {
    const { registration } = await start();
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 60_000 });
    fireEvent.focus(window);
    expect(registration.update).not.toHaveBeenCalled();
    vi.setSystemTime(Date.now() + 10 * 60_000);
    fireEvent.focus(window);
    fireEvent.focus(window);
    expect(registration.update).toHaveBeenCalledOnce();
  });

  it('looks now and then while it is in view, and survives being offline', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const { registration } = await start();
    registration.update.mockRejectedValue(new Error('offline'));
    vi.advanceTimersByTime(61 * 60_000);
    expect(registration.update).toHaveBeenCalled();
    await Promise.resolve();
  });

  it('does without where the browser can’t keep the app', () => {
    render(<UpdateBanner update={createAppUpdate(undefined, vi.fn())} />);
    expect(button()).toBeNull();
  });
});
