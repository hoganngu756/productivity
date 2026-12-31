/** How long a window keeps its claim: longer than the others can be behind. In ms. */
const HOLD_MS = 10_000;

/** Calls `act` in only one of the open windows, for what they all notice at the same time. */
export function inFirstWindow(what: string, act: () => void): void {
  if (!navigator.locks) return act();
  void navigator.locks.request(`study-desk ${what}`, { ifAvailable: true }, (lock) => {
    if (!lock) return;
    act();
    return new Promise<void>((done) => setTimeout(done, HOLD_MS));
  });
}
