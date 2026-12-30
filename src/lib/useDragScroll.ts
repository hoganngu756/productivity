import { useEffect, useRef } from 'react';

/** How close to the top or bottom of the window the page starts to scroll, in pixels. */
const EDGE = 48;
/** At the very edge, in pixels per ms. */
const SPEED = 0.9;

/**
 * While something is dragged: scrolls the page when the mouse is near the top or bottom of the window. `again` is
 * called when the page scrolled, by this or by the wheel, to put what is dragged back under the mouse.
 * Returns what to call with the height of the mouse each time it moves.
 */
export function useDragScroll(active: boolean, again: () => void): (y: number) => void {
  const latest = useRef(again);
  latest.current = again;
  const mouse = useRef<{ y: number; from: number } | null>(null);
  useEffect(() => {
    if (!active) return;
    const onScroll = () => latest.current();
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      frame = requestAnimationFrame(step);
      const passed = Math.min(32, Math.max(0, now - last));
      last = now;
      if (!mouse.current) return;
      const { y, from } = mouse.current;
      const low = window.innerHeight - EDGE;
      // Something picked up near an edge stays there until you move it further that way.
      const past = y < EDGE && y < from ? y - EDGE : y > low && y > from ? y - low : 0;
      const top = Math.round(Math.max(-1, Math.min(1, past / EDGE)) * SPEED * passed);
      if (top !== 0) window.scrollBy({ top, behavior: 'instant' });
    });
    window.addEventListener('scroll', onScroll, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll, true);
      mouse.current = null;
    };
  }, [active]);
  return (y) => {
    mouse.current = { y, from: mouse.current?.from ?? y };
  };
}
