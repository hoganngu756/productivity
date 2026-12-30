/**
 * Makes changing the address work like changing pages: a page you go to starts at its top, and one you go back to
 * is where you left it. The browser can't do this itself, as a note's text is still loading when it tries.
 */

const KEY = 'scroll-positions';
/** How long to wait for a page to get long enough, in ms. */
const PATIENCE = 3000;

let returningTo: string | null = null;

/** Call before going to `href` when that means going back, e.g. from a note to its list. */
export function returnTo(href: string) {
  returningTo = href;
}

function stored(): [string, number][] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]') as [string, number][];
  } catch {
    return [];
  }
}

/** Runs for as long as the app does. Returns a way to stop it. */
export function startScrollMemory() {
  /** By address. */
  const positions = new Map(stored());
  let shown = '';
  /** Where the page still has to get to. Until then, how far it's scrolled says nothing about where you are. */
  let target: number | null = null;
  let deadline = 0;
  let frame = 0;

  const settle = () => {
    if (target === null) return;
    // How far to the side is up to the page itself.
    window.scrollTo(window.scrollX, target);
    if (Math.abs(window.scrollY - target) <= 1 || performance.now() > deadline) target = null;
    else frame = requestAnimationFrame(settle);
  };

  const arrive = () => {
    shown = window.location.hash;
    // Only an address you've been at before, with Back, Forward or a reload, has the mark.
    const isReturn = history.state?.visited === true || returningTo === shown;
    returningTo = null;
    history.replaceState({ ...history.state, visited: true }, '');
    target = isReturn ? (positions.get(shown) ?? 0) : 0;
    deadline = performance.now() + PATIENCE;
    cancelAnimationFrame(frame);
    // By the next frame the new page has replaced the old one.
    frame = requestAnimationFrame(settle);
  };

  const onScroll = () => {
    if (target === null && window.location.hash === shown) positions.set(shown, window.scrollY);
  };
  const giveUp = () => {
    target = null;
  };
  const save = () => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify([...positions]));
    } catch {
      // Only costs the place after a reload.
    }
  };

  const listeners: [string, () => void][] = [
    ['hashchange', arrive],
    ['scroll', onScroll],
    ['pagehide', save],
    ...['wheel', 'touchmove', 'keydown', 'pointerdown'].map((type): [string, () => void] => [type, giveUp]),
  ];
  for (const [type, listener] of listeners) window.addEventListener(type, listener, { passive: true });
  history.scrollRestoration = 'manual';
  arrive();

  return () => {
    for (const [type, listener] of listeners) window.removeEventListener(type, listener);
    cancelAnimationFrame(frame);
  };
}
