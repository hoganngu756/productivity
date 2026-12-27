import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { NOTE, type Spot } from '../logic/todo';
import { TaskCheck, TaskDue, TaskMenu, TaskRepeat, TaskText, taskState, type TaskProps } from './TaskParts';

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

/** The place in the text under the mouse, or its end where there is none. */
function clickedAt(text: HTMLTextAreaElement, x: number, y: number): number {
  if (y > text.getBoundingClientRect().bottom) return text.value.length;
  // Until you write in it, the mouse goes through it to the note.
  text.style.pointerEvents = 'auto';
  const at = document.caretPositionFromPoint?.(x, y);
  text.style.pointerEvents = '';
  return at?.offsetNode === text ? at.offset : text.value.length;
}

interface Props extends TaskProps {
  /** The board, in pixels. Null where notes just follow each other, on phones. */
  size: { width: number; height: number } | null;
  /** Where it is, in pixels. */
  home: Spot;
  onMove: (spot: Spot) => void;
  onRaise: () => void;
}

/** Drag it anywhere, or move it with the arrow keys from its checkbox. Click it to write. */
export function StickyNote({ size, home, onMove, onRaise, ...task }: Props) {
  const { todo } = task;
  const start = useRef<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<Spot | null>(null);

  const reach = size ? Math.max(1, size.width - NOTE.width) : 1;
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
    if (e.button !== 0 || e.ctrlKey || target.closest('button, input, textarea, .menu')) return;
    start.current = onBoard(e);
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
    start.current = null;
    onRaise();
    const text = e.currentTarget.querySelector('textarea')!;
    const at = clickedAt(text, e.clientX, e.clientY);
    text.focus({ preventScroll: true });
    text.setSelectionRange(at, at);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const arrow = ARROWS[e.key];
    if (!arrow || !size || (e.target as HTMLElement).closest('textarea, [role="menu"]')) return;
    e.preventDefault();
    onMove(within({ left: home.left + arrow[0] * STEP, top: home.top + arrow[1] * STEP }));
  };

  const at = drag ?? home;
  const { className, ...state } = taskState(task);
  return (
    <li
      {...state}
      className={`note-card ${className}`}
      data-dragging={drag !== null || undefined}
      style={{ ...(size && { left: at.left, top: at.top, zIndex: todo.z }), '--tilt': `${tilt(todo.id)}deg` } as object}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null;
        setDrag(null);
      }}
      onLostPointerCapture={() => start.current && drop()}
      // Selected text would come loose from the note.
      onDragStart={(e) => e.preventDefault()}
      onKeyDown={onKeyDown}
    >
      <TaskText {...task} />
      <div className="note-card__foot">
        <TaskCheck {...task} />
        <TaskDue {...task} />
        <TaskRepeat {...task} />
        <TaskMenu {...task} />
      </div>
    </li>
  );
}
