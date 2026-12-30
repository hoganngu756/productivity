import { useEffect, useRef } from 'react';

/** How close to an edge of the window the page starts to scroll, in pixels. */
const EDGE = 48;
/** At the very edge, in pixels per ms. */
const SPEED = 0.9;

/** Null for a direction it shouldn't scroll in. */
interface Mouse {
  x: number | null;
  y: number | null;
}

/** How fast to scroll in one direction, from -1 to 1. `held` is how long the mouse has been near that edge, in ms. */
function pull(at: number | null, from: number | null, size: number, held: number) {
  if (at === null || from === null) return 0;
  const low = size - EDGE;
  // Something picked up near an edge stays there until you move it further that way.
  const past = at < EDGE && at < from ? EDGE - at : at > low && at > from ? at - low : 0;
  // Then it starts slowly, as you may only mean to move it a little. The longer you stay there, the faster it goes.
  const far = Math.min(EDGE, past, Math.abs(at - from) * (1 + held / 1000));
  return Math.sign(at - from) * (far / EDGE) ** 2;
}

/**
 * While something is dragged: scrolls the page when the mouse is near an edge of the window. `again` is called when
 * the page scrolled, by this or by the wheel, to put what is dragged back under the mouse.
 * Returns what to call with the place of the mouse each time it moves.
 */
export function useDragScroll(active: boolean, again: () => void): (at: Mouse) => void {
  const latest = useRef(again);
  latest.current = again;
  const mouse = useRef<{ at: Mouse; from: Mouse } | null>(null);
  useEffect(() => {
    if (!active) return;
    const onScroll = () => latest.current();
    let last = performance.now();
    /** How long it has been going on, and the parts of a pixel that are still to come, for each direction. */
    const state = { x: { held: 0, rest: 0 }, y: { held: 0, rest: 0 } };
    let frame = requestAnimationFrame(function step(now) {
      frame = requestAnimationFrame(step);
      const passed = Math.min(32, Math.max(0, now - last));
      last = now;
      if (!mouse.current) return;
      const { at, from } = mouse.current;
      const by = (axis: 'x' | 'y', size: number) => {
        const its = state[axis];
        const speed = pull(at[axis], from[axis], size, its.held);
        its.held = speed === 0 ? 0 : its.held + passed;
        const exact = speed === 0 ? 0 : its.rest + speed * SPEED * passed;
        its.rest = exact - Math.trunc(exact);
        return Math.trunc(exact);
      };
      const [left, top] = [by('x', window.innerWidth), by('y', window.innerHeight)];
      if (left !== 0 || top !== 0) window.scrollBy({ left, top, behavior: 'instant' });
    });
    window.addEventListener('scroll', onScroll, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll, true);
      mouse.current = null;
    };
  }, [active]);
  return (at) => {
    const from = mouse.current?.from;
    mouse.current = { at, from: { x: from?.x ?? at.x, y: from?.y ?? at.y } };
  };
}
