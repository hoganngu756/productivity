import { useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import type { Spot } from '../logic/todo';

/** Less than this and it was a click. In pixels. */
const SLACK = 4;
const STEP = 24;
const ARROWS: Partial<Record<string, [x: number, y: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Between -2 and 2 degrees, always the same for a note. */
const tilt = (id: string) => ([...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7) % 41) / 10 - 2;

export interface NoteProps {
  /** The board, in pixels. Null where notes just follow each other, on phones. */
  size: { width: number; height: number } | null;
  /** Its own width, in pixels. */
  width: number;
  /** Where it is, in pixels. */
  home: Spot;
  onMove: (spot: Spot) => void;
  onRaise: () => void;
  /** Null for the usual size. */
  onResize: (width: number | null) => void;
}
interface Options extends Omit<NoteProps, 'onRaise' | 'onResize'> {
  id: string;
  z: number;
  /** Pressed and let go in the same place, on `pressed`. */
  onClick: (e: PointerEvent<HTMLElement>, pressed: Element) => void;
}

/** What a note on the board needs to be dragged anywhere, or moved with the arrow keys from something in it. */
export function useNoteDrag({ id, z, size, width, home, onMove, onClick }: Options) {
  const start = useRef<{ x: number; y: number; pressed: Element } | null>(null);
  const [drag, setDrag] = useState<Spot | null>(null);

  const reach = size ? Math.max(0, size.width - width) : 0;
  const within = ({ left, top }: Spot): Spot => ({
    left: Math.min(reach, Math.max(0, left)),
    top: Math.min(Math.max(0, size!.height - 60), Math.max(0, top)),
  });

  /** Where the mouse is on the board, which may scroll under it. */
  const onBoard = (e: PointerEvent<HTMLElement>) => {
    const { left, top } = e.currentTarget.parentElement!.getBoundingClientRect();
    return { x: e.clientX - left, y: e.clientY - top };
  };
  const drop = () => {
    start.current = null;
    if (drag) onMove(drag);
    setDrag(null);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // A text you're writing in takes the mouse for itself.
    // With Control, a Mac opens a menu.
    const control = target.closest('a, button, input, textarea, .menu');
    // The picture on a note takes up most of it, so it's also there to drag it by.
    if (e.button !== 0 || e.ctrlKey || (control && !control.matches('.note-cover__open'))) return;
    start.current = { ...onBoard(e), pressed: target };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    // Released where the page didn't hear of it. Without this, the note would go on following the mouse.
    if (!(e.buttons & 1)) return drop();
    if (!size) return;
    const at = onBoard(e);
    const [dx, dy] = [at.x - start.current.x, at.y - start.current.y];
    if (drag || Math.hypot(dx, dy) > SLACK) setDrag(within({ left: home.left + dx, top: home.top + dy }));
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    if (drag) return drop();
    const { pressed } = start.current;
    start.current = null;
    onClick(e, pressed);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const arrow = ARROWS[e.key];
    if (!arrow || !size || (e.target as HTMLElement).closest('textarea, [role="menu"]')) return;
    e.preventDefault();
    onMove(within({ left: home.left + arrow[0] * STEP, top: home.top + arrow[1] * STEP }));
  };

  const at = drag ?? home;
  return {
    'data-dragging': drag !== null || undefined,
    style: { ...(size && { left: Math.min(reach, at.left), top: at.top, width, zIndex: z }), '--tilt': `${tilt(id)}deg` } as object,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: () => {
      start.current = null;
      setDrag(null);
    },
    onLostPointerCapture: () => {
      if (start.current) drop();
    },
    // Selected text would come loose from the note.
    onDragStart: (e: DragEvent) => e.preventDefault(),
    onKeyDown,
  };
}
