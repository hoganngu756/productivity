import { useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { useDragScroll } from '../../../lib/useDragScroll';
import { isMac } from '../../../lib/keys';
import { useEscape } from '../../../lib/useEscape';
import type { Spot, Todo } from '../logic/todo';

/** Less than this and it was a click. In pixels. */
const SLACK = 4;
export const STEP = 24;
export const ARROWS: Partial<Record<string, [x: number, y: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Between -2 and 2 degrees, always the same for a note. */
const tilt = (id: string) => ([...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7) % 41) / 10 - 2;

export interface NoteProps {
  /** The board, in pixels. Null where notes just follow each other, on phones. */
  size: { width: number } | null;
  /** Where it can go: also past the right edge and the bottom, which makes the board larger. */
  room: Room;
  /** How large the board is shown: 0.5 is half as large. Everything here is in pixels of the board itself. */
  zoom: number;
  /** Its own width, in pixels. */
  width: number;
  /** Where it is, in pixels. */
  home: Spot;
  /** `byKey` when it's one step of possibly many. */
  onMove: (spot: Spot, byKey?: boolean) => void;
  onRaise: () => void;
  /** Null in it is for the usual size. */
  onResize: (size: Partial<Pick<Todo, 'width' | 'height'>>, byKey?: boolean) => void;
  /** Where it is while it's dragged or resized. Null when that is over. */
  onFollow: (at: { left: number; top: number; width: number } | null) => void;
  /** Draws a string from it to the mouse. */
  onDraw: (at: { clientX: number; clientY: number }) => void;
  /** Connects it to what the mouse is over. Null when it was broken off. */
  onDrawn: (at: { clientX: number; clientY: number } | null) => void;
  /** A string that is being drawn would go to it. */
  aimed: boolean;
  /** The mouse came over it, or left it. */
  onPoint: (on: boolean) => void;
  /** It is connected to the note you point at. */
  lit: boolean;
  /** It's one of those that are selected, which all move along. */
  picked: boolean;
  /** Selects it along with the others, or lets go of it. Left out where notes can't be moved. */
  onPick?: (on: boolean) => void;
  /** Pressed without Shift. */
  onPress: () => void;
  /** The arrow keys are for the selected notes. */
  keysTaken: boolean;
  /** Tab goes from low to high. */
  order: number;
}
interface Options extends Omit<NoteProps, 'onRaise' | 'onResize' | 'onDraw' | 'onDrawn' | 'aimed' | 'onPoint' | 'lit' | 'order'> {
  id: string;
  z: number;
  /** Pressed and let go in the same place, on `pressed`. */
  onClick: (e: PointerEvent<HTMLElement>, pressed: Element) => void;
}

interface Mouse {
  board: HTMLElement;
  clientX: number;
  clientY: number;
}

/** How far a note can go, in pixels of the board. */
export interface Room {
  left: [min: number, max: number];
  top: [min: number, max: number];
}

/** What a note on the board needs to be dragged anywhere, or moved with the arrow keys from something in it. */
export function useNoteDrag({ id, z, size, room, zoom, width, home, onMove, onFollow, onClick, picked, onPick, onPress, keysTaken }: Options) {
  const start = useRef<{ x: number; y: number; pressed: Element; /** Pressed with Shift: whether it was selected before. */ was: boolean | null } | null>(null);
  const [drag, showDrag] = useState<Spot | null>(null);
  const setDrag = (spot: Spot | null) => {
    showDrag(spot);
    onFollow(spot && { ...spot, width });
  };

  const within = ({ left, top }: Spot): Spot => ({
    left: Math.min(room.left[1], Math.max(room.left[0], left)),
    top: Math.min(room.top[1], Math.max(room.top[0], top)),
  });

  /** Where the mouse is on the board, which may scroll under it. */
  const onBoard = ({ board, clientX, clientY }: Mouse) => {
    const { left, top } = board.getBoundingClientRect();
    return { x: (clientX - left) / zoom, y: (clientY - top) / zoom };
  };
  const mouseOf = (e: PointerEvent<HTMLElement>): Mouse => ({ board: e.currentTarget.parentElement!, clientX: e.clientX, clientY: e.clientY });
  const mouse = useRef<Mouse | null>(null);
  const follow = () => {
    if (!start.current || !mouse.current) return;
    const at = onBoard(mouse.current);
    const [dx, dy] = [at.x - start.current.x, at.y - start.current.y];
    if (drag || Math.hypot(dx, dy) * zoom > SLACK) setDrag(within({ left: home.left + dx, top: home.top + dy }));
  };
  const track = useDragScroll(drag !== null, follow);
  const cancel = () => {
    start.current = null;
    setDrag(null);
  };
  useEscape(drag !== null, cancel);
  const drop = () => {
    start.current = null;
    if (drag) onMove(drag);
    setDrag(null);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    // A text you're writing in takes the mouse for itself.
    // With Control, a Mac opens a menu. Elsewhere, that opens links.
    const control = target.closest('a, button, input, textarea, .menu');
    // The picture on a note takes up most of it, so it's also there to drag it by. So can a link.
    if (e.button !== 0 || (e.ctrlKey && (isMac || !control?.matches('.task-link'))) || (control && !control.matches('.note-cover__open, .task-link'))) return;
    const picks = e.shiftKey && onPick !== undefined;
    start.current = { ...onBoard(mouseOf(e)), pressed: target, was: picks ? picked : null };
    // Right away, as you may drag it along with the others.
    if (picks) onPick(true);
    else onPress();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    // Released where the page didn't hear of it. Without this, the note would go on following the mouse.
    if (!(e.buttons & 1)) return drop();
    if (!size) return;
    mouse.current = mouseOf(e);
    track({ x: e.clientX, y: e.clientY });
    follow();
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    if (drag) return drop();
    const { pressed, was } = start.current;
    start.current = null;
    if (was !== null) return was ? onPick?.(false) : undefined;
    onClick(e, pressed);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const arrow = ARROWS[e.key];
    // With another key, they are for the browser, such as to go back.
    if (!arrow || !size || keysTaken || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('textarea, [role="menu"]')) return;
    e.preventDefault();
    const to = within({ left: home.left + arrow[0] * STEP, top: home.top + arrow[1] * STEP });
    if (to.left !== home.left || to.top !== home.top) onMove(to, true);
    const note = e.currentTarget as HTMLElement;
    requestAnimationFrame(() => note.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }));
  };

  const at = drag ?? home;
  return {
    'data-dragging': drag !== null || undefined,
    style: { ...(size && { left: at.left, top: at.top, width, zIndex: z }), '--tilt': `${tilt(id)}deg` } as object,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: cancel,
    onLostPointerCapture: () => {
      if (start.current) drop();
    },
    // Selected text would come loose from the note.
    onDragStart: (e: DragEvent) => e.preventDefault(),
    onKeyDown,
  };
}
