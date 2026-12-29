import { useNoteDrag, type NoteProps } from '../hooks/useNoteDrag';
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
export function StickyNote({ size, home, onMove, onRaise, ...task }: TaskProps & NoteProps) {
  const { id, z } = task.todo;
  const drag = useNoteDrag({
    id,
    z,
    size,
    home,
    onMove,
    onClick: (e) => {
      onRaise();
      const text = e.currentTarget.querySelector('textarea')!;
      const at = clickedAt(text, e.clientX, e.clientY);
      text.focus({ preventScroll: true });
      text.setSelectionRange(at, at);
    },
  });
  const { className, ...state } = taskState(task);
  return (
    <li {...state} {...drag} className={`note-card ${className}`}>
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
