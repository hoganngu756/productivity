import { useRef, useState, type PointerEvent } from 'react';

/** Less than this and it was a click. In pixels. */
const SLACK = 4;

/** A page that is only this much larger than the window has nothing more to show. In pixels. */
const LITTLE = 16;

const canScroll = () => {
  const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
  return scrollWidth > clientWidth + LITTLE || scrollHeight > clientHeight + LITTLE;
};

/** Dragging the board by an empty spot, which scrolls the page. Fingers do that by themselves. */
export function useBoardPan() {
  /** Where the mouse was last. */
  const last = useRef<{ x: number; y: number } | null>(null);
  /** Whether the last press was a drag. */
  const dragged = useRef(false);
  const [movable, setMovable] = useState(false);
  const [moving, setMoving] = useState(false);
  const stop = () => {
    last.current = null;
    setMoving(false);
  };
  return {
    dragged,
    props: {
      'data-movable': movable || undefined,
      'data-moving': moving || undefined,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        dragged.current = false;
        // With Control, a Mac opens a menu.
        if (e.target !== e.currentTarget || e.button !== 0 || e.ctrlKey || e.pointerType === 'touch' || e.pointerType === 'pen') return;
        last.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (!last.current) {
          if (e.target === e.currentTarget) setMovable(canScroll());
          return;
        }
        // Released where the page didn't hear of it.
        if (!(e.buttons & 1)) return stop();
        // Since then, and not since the start: the wheel may have scrolled too.
        const [dx, dy] = [e.clientX - last.current.x, e.clientY - last.current.y];
        if (!dragged.current && Math.hypot(dx, dy) <= SLACK) return;
        dragged.current = true;
        last.current = { x: e.clientX, y: e.clientY };
        if (!canScroll()) return;
        setMoving(true);
        window.scrollBy({ left: -dx, top: -dy, behavior: 'instant' });
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
    },
  };
}
