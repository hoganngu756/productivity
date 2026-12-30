import { Component, type ReactNode } from 'react';

/** Opens the app again, in the newest version there is: that may be the one without the mistake. */
async function reload() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.update();
    const worker = registration?.installing;
    if (worker) {
      await new Promise<void>((resolve) => {
        worker.addEventListener('statechange', () => resolve());
        setTimeout(resolve, 15_000);
      });
    }
    registration?.waiting?.postMessage('update');
    if (registration?.waiting) await new Promise((resolve) => setTimeout(resolve, 500));
  } catch {
    // Without internet there is only this version.
  }
  location.reload();
}

export function CrashScreen({ error }: { error: unknown }) {
  return (
    <div className="crash" role="alert">
      <h1>Study Desk couldn’t open</h1>
      <p>Your notes are still in this browser. Reloading often helps. Don’t clear the browser’s data for this site: that would erase them.</p>
      <button type="button" className="button button--primary" onClick={() => void reload()}>
        Reload
      </button>
      <p className="crash__detail">What went wrong: {error instanceof Error ? `${error.name}: ${error.message}` : String(error)}</p>
    </div>
  );
}

/** Without this, a mistake anywhere in the app would leave an empty page. */
export class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean; error: unknown }> {
  state = { failed: false, error: null as unknown };
  static getDerivedStateFromError = (error: unknown) => ({ failed: true, error });
  render() {
    return this.state.failed ? <CrashScreen error={this.state.error} /> : this.props.children;
  }
}
