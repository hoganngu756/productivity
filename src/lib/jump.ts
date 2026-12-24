import { useEffect, useRef } from 'react';

/** Something found in a page, to show once that page is open. */
export interface Jump {
  /** A page's key for its text, or for more specific places that key, a slash and what the page calls it. */
  place: string;
  /** Lower case. */
  words: string[];
}

/** How long a page gets to load, in ms. After that a jump would only be a surprise. */
const PATIENCE = 10_000;

let pending: { jump: Jump; until: number } | null = null;
const listeners = new Set<(jump: Jump) => void>();

export function requestJump(jump: Jump) {
  pending = { jump, until: Date.now() + PATIENCE };
  listeners.forEach((listener) => listener(jump));
}

/** Call when it has been shown. */
export function finishJump(jump: Jump) {
  if (pending?.jump === jump) pending = null;
}

/**
 * Calls back with each jump to `place` or something in it, also one asked for before this was on screen. Every part
 * of the page on the way there gets it, so that tabs can open; the one that shows it calls `finishJump`.
 */
export function useJump(place: string | undefined, onJump: (jump: Jump) => void) {
  const latest = useRef(onJump);
  latest.current = onJump;
  useEffect(() => {
    if (!place) return;
    const listener = (jump: Jump) => {
      if (jump.place === place || jump.place.startsWith(`${place}/`)) latest.current(jump);
    };
    if (pending && Date.now() < pending.until) listener(pending.jump);
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }, [place]);
}

/** Calls `show` when `el` is on screen and the page has finished changing. Not at all if that takes too long. */
export function whenShown(el: () => Element | undefined, show: () => void, frames = 60) {
  requestAnimationFrame(() => {
    const now = el();
    if (now?.isConnected && !now.closest('[hidden]')) show();
    else if (frames > 0) whenShown(el, show, frames - 1);
  });
}

/** Calls `clear` when something is clicked or typed. */
export function untilNextAction(clear: () => void) {
  const types = ['pointerdown', 'keydown'];
  const listener = () => {
    types.forEach((type) => window.removeEventListener(type, listener, true));
    clear();
  };
  types.forEach((type) => window.addEventListener(type, listener, true));
}

/** Where `words` are in `text`. */
export function findWords(text: string, words: readonly string[]): { from: number; to: number }[] {
  const lower = text.toLowerCase();
  // Some letters change length in lower case, and then the places don't match.
  if (lower.length !== text.length) return [];
  return words.flatMap((word) => {
    const found = [];
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + word.length)) {
      found.push({ from: at, to: at + word.length });
    }
    return found;
  });
}
