import { useState, type FocusEvent, type MouseEvent } from 'react';
import { useNoteDrag, type NoteProps } from '../hooks/useNoteDrag';
import { hasPicture, isPinnedFile, widthLimits } from '../logic/todo';
import { NoteFiles, Pin, PinnedFile, ResizeHandle } from './Attachments';
import { TaskCheck, TaskDue, TaskMenu, TaskRepeat, TaskText, taskState, type TaskProps } from './TaskParts';

/** The place in the text under the mouse, or its end where there is none. */
function clickedAt(text: HTMLTextAreaElement, x: number, y: number): number {
  if (y > text.getBoundingClientRect().bottom) return text.value.length;
  // Until you write in it, the mouse goes through it to the note.
  text.style.pointerEvents = 'auto';
  const at = document.caretPositionFromPoint?.(x, y);
  text.style.pointerEvents = '';
  return at?.offsetNode === text ? at.offset : text.value.length;
}

/** Drag it anywhere, or move it with the arrow keys from its checkbox. Click it to write. */
export function StickyNote({ size, zoom, width, home, onMove, onRaise, onResize, onFollow, onDraw, onDrawn, aimed, onPoint, lit, ...task }: TaskProps & NoteProps) {
  const { id, z } = task.todo;
  /** While its corner is dragged. */
  const [sizing, setSizing] = useState<number | null>(null);
  /** From when you start writing on it until you're done with the note. Then it's as large as on a board that isn't zoomed out. */
  const [writing, setWriting] = useState(false);
  const large = writing && zoom < 1;
  const drag = useNoteDrag({
    id,
    z,
    size,
    zoom,
    width: sizing ?? width,
    home,
    onMove,
    onFollow,
    onClick: (e, pressed) => {
      onRaise();
      if (pressed.closest('.note-cover__open')) {
        const { files } = task.todo;
        return task.onOpenFile(files.find((file) => file.picture) ?? files[0]);
      }
      const text = e.currentTarget.querySelector('textarea')!;
      const at = clickedAt(text, e.clientX, e.clientY);
      text.focus({ preventScroll: true });
      text.setSelectionRange(at, at);
    },
  });
  const { className, ...taskProps } = taskState(task);
  const state = {
    ...taskProps,
    'data-sizing': sizing !== null || undefined,
    'data-aimed': aimed || undefined,
    'data-lit': lit || undefined,
    'data-writing': large || undefined,
    onMouseEnter: () => onPoint(true),
    onMouseLeave: () => onPoint(false),
    // Keeps you writing while you drag it, or it would shrink away from the mouse.
    onMouseDown: (e: MouseEvent) => large && !(e.target as Element).closest('a, button, input, textarea, .menu, [role="slider"]') && e.preventDefault(),
    onFocus: (e: FocusEvent) => e.target instanceof HTMLTextAreaElement && setWriting(true),
    onBlur: (e: FocusEvent) => !e.currentTarget.contains(e.relatedTarget) && setWriting(false),
  };
  const connected = task.connected ?? [];
  const pin = (
    <Pin
      holds={task.todo.files.length > 0 || connected.length > 0}
      string={size && task.onConnect ? { onDraw, onEnd: onDrawn, onAsk: task.onConnect } : null}
    />
  );
  const connections = connected.length > 0 && <span className="visually-hidden">Connected to {connected.join(', ')}</span>;
  const onSizing = (to: number | null) => {
    setSizing(to);
    onFollow(to === null ? null : { left: Math.min(home.left, size!.width - to), top: home.top, width: to });
  };
  // On a phone, notes are as wide as their column.
  const resize = size && hasPicture(task.todo) && (
    <ResizeHandle todo={task.todo} zoom={large ? 1 : zoom} width={sizing ?? width} {...widthLimits(task.todo, size.width)} onSizing={onSizing} onResize={onResize} />
  );
  if (isPinnedFile(task.todo)) {
    return (
      <li {...state} {...drag} className={`note-card note-card--file ${className}`}>
        {pin}
        <PinnedFile {...task} />
        {connections}
        {resize}
      </li>
    );
  }
  return (
    <li {...state} {...drag} className={`note-card ${className}`}>
      {pin}
      <NoteFiles {...task} resize={resize} />
      <TaskText {...task} />
      <div className="note-card__foot">
        <TaskCheck {...task} />
        <TaskDue {...task} />
        <TaskRepeat {...task} />
        <TaskMenu {...task} />
      </div>
      {connections}
    </li>
  );
}
