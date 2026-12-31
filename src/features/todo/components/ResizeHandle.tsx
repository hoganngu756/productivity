import { useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import { useDragScroll } from '../../../lib/useDragScroll';
import { useEscape } from '../../../lib/useEscape';

/** In pixels of the board. The height is null for what only has a width to change, such as a picture. */
export interface Size {
  width: number;
  height: number | null;
}
interface Limits {
  min: number;
  max: number;
}

const KEY_STEP = 24;
/** Moving up or down less than this leaves the height alone. */
const SLACK = 4;

/** The corner of a note or a picture on the board: drag it, or use the arrow keys. A double click gives it its usual size. */
export function ResizeHandle({ handle, name, zoom, size, widths, heights, onSizing, onResize }: {
  handle: Ref<HTMLSpanElement>;
  /** Of what it resizes. */
  name: string;
  /** How large the board is shown. */
  zoom: number;
  size: Size;
  widths: Limits;
  heights: Limits;
  /** While it's dragged. Null when that is over. */
  onSizing: (size: Size | null) => void;
  /** Null for the usual size. `byKey` when it's one step of possibly many. */
  onResize: (size: Size | null, byKey?: boolean) => void;
}) {
  const start = useRef<{ x: number; y: number; size: Size; high: number; next: Size } | null>(null);
  const mouse = useRef({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const within = (to: number, { min, max }: Limits) => Math.round(Math.min(max, Math.max(min, to)));
  const same = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
  /** With a lot of text, a note is higher than it has to be. */
  const highOf = (el: HTMLElement) => Math.max(size.height ?? 0, el.closest('li')?.offsetHeight ?? 0);

  const stop = (keep: boolean) => {
    const from = start.current;
    if (!from) return;
    start.current = null;
    setDragging(false);
    if (keep && !same(from.next, from.size)) onResize(from.next);
    onSizing(null);
  };
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    // The note would be dragged along.
    e.stopPropagation();
    if (e.button !== 0 || e.ctrlKey) return;
    start.current = { x: e.clientX + window.scrollX, y: e.clientY + window.scrollY, size, high: highOf(e.currentTarget), next: size };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  /** Puts the corner under the mouse. The page may have scrolled under that. */
  const follow = () => {
    const from = start.current;
    if (!from) return;
    const [dx, dy] = [mouse.current.x + window.scrollX - from.x, mouse.current.y + window.scrollY - from.y];
    const { height } = from.size;
    from.next = {
      width: within(from.size.width + dx / zoom, widths),
      height: height === null || Math.abs(dy) < SLACK ? height : within(from.high + dy / zoom, heights),
    };
    onSizing(from.next);
    // Until it's as large or as small as it can be.
    const { width: wide, height: high } = from.next;
    track({
      x: wide > widths.min && wide < widths.max ? mouse.current.x : null,
      y: high !== null && high > heights.min && high < heights.max ? mouse.current.y : null,
    });
  };
  const track = useDragScroll(dragging, follow);
  useEscape(dragging, () => stop(false));
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    // Released where the page didn't hear of it.
    if (!(e.buttons & 1)) return stop(true);
    mouse.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
    follow();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      return e.currentTarget.closest('li')?.querySelector<HTMLElement>('.menu > button')?.focus();
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const { width, height } = size;
    const wide = (to: number): Size => ({ width: within(to, widths), height });
    const high = (by: number): Size => (height === null ? wide(width - by) : { width, height: within(highOf(e.currentTarget) + by, heights) });
    const steps: Partial<Record<string, () => Size>> = {
      ArrowRight: () => wide(width + KEY_STEP),
      ArrowLeft: () => wide(width - KEY_STEP),
      ArrowUp: () => high(-KEY_STEP),
      ArrowDown: () => high(KEY_STEP),
      Home: () => ({ width: widths.min, height: height && heights.min }),
      End: () => ({ width: widths.max, height: height && heights.max }),
    };
    const to = steps[e.key]?.();
    if (!to) return;
    e.preventDefault();
    e.stopPropagation();
    if (!same(to, size)) onResize(to, true);
  };
  return (
    <span
      ref={handle}
      className="note-resize"
      role="slider"
      // You get to it from the menu. Otherwise, it would be one more stop on every note.
      tabIndex={-1}
      aria-label={`Size of ${name}`}
      aria-valuemin={widths.min}
      aria-valuemax={widths.max}
      aria-valuenow={size.width}
      aria-valuetext={`${size.width} pixels wide${size.height === null ? '' : `, ${size.height} high`}`}
      title="Drag to resize. Double-click for the usual size."
      // Keeps the focus where it is, such as in a note you're writing.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => stop(true)}
      onLostPointerCapture={() => stop(true)}
      onPointerCancel={() => stop(false)}
      onDoubleClick={() => onResize(null)}
      onKeyDown={onKeyDown}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m4 4 8 8M4 8V4h4M12 8v4H8" />
      </svg>
    </span>
  );
}
