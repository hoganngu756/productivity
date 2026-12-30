import { useNoteDrag, type NoteProps } from '../hooks/useNoteDrag';
import { isPinnedFile } from '../logic/todo';
import { NoteFiles, Pin, PinnedFile } from './Attachments';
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
  const { className, ...state } = taskState(task);
  if (isPinnedFile(task.todo)) {
    return (
      <li {...state} {...drag} className={`note-card note-card--file ${className}`}>
        <Pin />
        <PinnedFile {...task} />
      </li>
    );
  }
  return (
    <li {...state} {...drag} className={`note-card ${className}`}>
      {task.todo.files.length > 0 && <Pin />}
      <NoteFiles {...task} />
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
