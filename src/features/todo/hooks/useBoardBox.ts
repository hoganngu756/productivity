import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import { useDragScroll } from '../../../lib/useDragScroll';
import { useEscape } from '../../../lib/useEscape';

/** Less than this and it was a click. In pixels. */
const SLACK = 4;

/** In pixels of the board. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Options {
  board: RefObject<HTMLElement | null>;
  zoom: number;
  onStart: () => void;
  onChange: (box: Box) => void;
  /** Escape. */
  onCancel: () => void;
}

/** Dragging a box over the board from an empty spot, to select what it touches. */
export function useBoardBox({ board, zoom, onStart, onChange, onCancel }: Options) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const mouse = useRef({ clientX: 0, clientY: 0 });
  /** Whether the last press was for a box. */
  const used = useRef(false);
  const [box, setBox] = useState<Box | null>(null);
  /** On the board, which may scroll under the mouse. */
  const at = () => {
    const { left, top } = board.current!.getBoundingClientRect();
    return { x: (mouse.current.clientX - left) / zoom, y: (mouse.current.clientY - top) / zoom };
  };
  const stop = () => {
    start.current = null;
    setBox(null);
  };
  const follow = () => {
    if (!start.current) return;
    const [from, to] = [start.current, at()];
    const [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
    if (!box && Math.hypot(width, height) * zoom <= SLACK) return;
    const next = { left: Math.min(from.x, to.x), top: Math.min(from.y, to.y), width, height };
    setBox(next);
    onChange(next);
  };
  const track = useDragScroll(box !== null, follow);
  useEscape(box !== null, () => {
    stop();
    onCancel();
  });
  return {
    box,
    used,
    /** Whether this press is for a box. */
    onPointerDown(e: PointerEvent<HTMLElement>): boolean {
      used.current = e.shiftKey && e.target === e.currentTarget && e.button === 0 && !e.ctrlKey && e.pointerType !== 'touch';
      if (!used.current) return false;
      mouse.current = { clientX: e.clientX, clientY: e.clientY };
      start.current = at();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onStart();
      return true;
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (!start.current) return;
      // Released where the page didn't hear of it.
      if (!(e.buttons & 1)) return stop();
      mouse.current = { clientX: e.clientX, clientY: e.clientY };
      track({ x: e.clientX, y: e.clientY });
      follow();
    },
    stop,
  };
}
