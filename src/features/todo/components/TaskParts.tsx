import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Attachment } from '../../../lib/attachments';
import { Menu, type MenuItem } from '../../../components/Menu';
import { useTabbed } from '../hooks/useTabbed';
import { withMod } from '../../../lib/keys';
import { linkNames, openLink, webLinks } from '../../../lib/webLinks';
import type { TodoPatch } from '../hooks/useTodos';
import { editMarks, kindsAt, segments, toggleMark, type MarkKind } from '../logic/marks';
import { repeatLabel } from '../../../lib/repeat';
import { COLORS, addDays, dueLabel, isBlank, isDay, todoName, type Todo } from '../logic/todo';

/** What a note and a line of the list have in common. */
export interface TaskProps {
  todo: Todo;
  /** As "2026-12-31". */
  today: string;
  /** The one a search opened. */
  found: boolean;
  /** Finished, and about to go. */
  leaving: boolean;
  onChange: (patch: TodoPatch) => void;
  onToggle: () => void;
  /** Asks how often it should repeat. */
  onRepeat: () => void;
  /** The name of its board, where tasks of several boards show. */
  board?: string;
  /** While it is new: the boards it can go on instead. */
  boardChoice?: MenuItem[];
  /** Asks which board to move it to, when there is another. */
  onMoveTo?: () => void;
  /** On the board, when there is another note: asks which to connect it to. */
  onConnect?: () => void;
  /** On the board, except on a phone: goes to its corner, to resize it with the arrow keys. */
  onSize?: () => void;
  /** The names of the notes on the board that a string goes to. */
  connected?: string[];
  onDelete: () => void;
  /** Files are being dragged over it. */
  filesOver: boolean;
  /** Asks for files. */
  onAttach: () => void;
  onOpenFile: (file: Attachment) => void;
  onRemoveFile: (file: Attachment) => void;
  onSaveFile: (file: Attachment) => void;
  /** Puts a file that hangs on the board by itself on a note. */
  onMakeNote: () => void;
  /** All of them, in a window. */
  onShowFiles: () => void;
}

export const taskState = ({ todo, found, leaving, filesOver }: TaskProps) => ({
  'data-id': todo.id,
  'data-color': todo.color,
  'data-done': todo.doneAt !== null || undefined,
  'data-leaving': leaving || undefined,
  'data-files-over': filesOver || undefined,
  className: found ? 'found-block' : '',
});

export const TaskCheck = ({ todo, onToggle, describedBy }: TaskProps & { describedBy?: string }) => (
  <input type="checkbox" className="task-check" aria-label={todoName(todo)} aria-describedby={describedBy} checked={todo.doneAt !== null} onChange={onToggle} />
);

/** Opens the calendar, unless the task is finished. */
export function TaskDue({ todo, today }: TaskProps) {
  const { due, doneAt } = todo;
  if (!due) return null;
  const overdue = doneAt === null && due < today;
  const label = dueLabel(due, today, overdue);
  if (doneAt !== null) return <span className="task-due">{label}</span>;
  return (
    <button
      type="button"
      className="task-due"
      data-overdue={overdue || undefined}
      data-today={due === today || undefined}
      aria-label={`${label}, change date of ${todoName(todo)}`}
      title="Change date"
      onClick={(e) => e.currentTarget.closest('[data-id]')!.querySelector<HTMLInputElement>('.task-date')!.showPicker?.()}
    >
      {label}
    </button>
  );
}

/** Marks a task that comes back. */
export function TaskRepeat({ todo: { repeat, doneAt } }: TaskProps) {
  if (!repeat || doneAt !== null) return null;
  const label = `Repeats ${repeatLabel(repeat)}`;
  return (
    <span className="task-repeat" role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7.5V7a2.5 2.5 0 0 1 2.5-2.5H13M11 2.5l2 2-2 2M13 8.5V9a2.5 2.5 0 0 1-2.5 2.5H3M5 13.5l-2-2 2-2" />
      </svg>
    </span>
  );
}

const KEYS: Partial<Record<string, MarkKind>> = { b: 'bold', i: 'italic', u: 'underline' };

/** What has the focus while a task is selected: its checkbox, or the picture that a file is on the board. */
export const checkOf = (row: Element | null | undefined) =>
  row?.querySelector<HTMLElement>('.task-check') ?? row?.querySelector<HTMLElement>('.note-cover__open') ?? null;

/** The text, changed where it is shown. ⌘B, ⌘I and ⌘U (Ctrl elsewhere) format it. */
export function TaskText({ todo, onChange, onKeyDown }: TaskProps & { onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void }) {
  const { title, marks } = todo;
  /** The text as it was before you started changing it. */
  const before = useRef({ title, marks });
  /** Formatting picked without a selection, for what is typed next at this place. */
  const chosen = useRef<{ at: number; kinds: MarkKind[] } | null>(null);
  const { onBlur, ...tabbed } = useTabbed();
  const links = webLinks(title);
  let end = 0;
  const pieces = segments(title, marks, links.flatMap(({ from, to }) => [from, to])).map((piece) => {
    end += piece.text.length;
    return { ...piece, link: links.find(({ from, to }) => from < end && end <= to) };
  });
  const format = (kind: MarkKind, { selectionStart: from, selectionEnd: to }: HTMLTextAreaElement) => {
    if (from !== to) return onChange({ marks: toggleMark(marks, kind, from, to) });
    const kinds = chosen.current?.at === from ? chosen.current.kinds : kindsAt(marks, from);
    chosen.current = { at: from, kinds: kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind] };
  };
  return (
    <div className="task-text" data-formatted={marks.length + links.length > 0 || undefined} {...tabbed}>
      {/* A copy of the text gives the field its height, and shows the formatting, which a field can't. */}
      <div className="task-text__copy" aria-hidden="true">
        {pieces.map(({ text, kinds, link }, i) => {
          const look = kinds.map((kind) => `task-${kind}`).join(' ');
          return link ? (
            // With the keyboard, it's in the menu. After a click, the keys are for the page again, and not for the note.
            <a key={i} className={`task-link ${look}`} href={link.href} title={link.href} target="_blank" rel="noreferrer" tabIndex={-1} draggable={false} onFocus={(e) => e.currentTarget.blur()}>
              {text}
            </a>
          ) : (
            <span key={i} className={look || undefined}>
              {text}
            </span>
          );
        })}{' '}
      </div>
      <textarea
        rows={1}
        aria-label="Task"
        value={title}
        onFocus={() => (before.current = { title, marks })}
        onChange={(e) => {
          const { value, selectionEnd } = e.target;
          const kinds = chosen.current && title.length - chosen.current.at === value.length - selectionEnd ? chosen.current.kinds : undefined;
          chosen.current = null;
          onChange({ title: value, marks: editMarks(marks, title, value, selectionEnd, kinds) });
        }}
        onBlur={() => {
          onBlur();
          chosen.current = null;
          // One that never had any goes once you leave the task: see TodoFeature.
          if (!title.trim() && before.current.title.trim()) onChange(before.current);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          const kind = KEYS[e.key.toLowerCase()];
          if (kind && withMod(e) && !e.shiftKey && !e.altKey) {
            // The browser has other uses for some of them.
            e.preventDefault();
            format(kind, e.currentTarget);
          } else if (e.key === 'Escape') {
            // It stays selected, for the next key. One without anything in it goes.
            const next = isBlank(todo) && !before.current.title.trim() ? null : checkOf(e.currentTarget.closest('[data-id]'));
            if (next) next.focus({ preventScroll: true });
            else e.currentTarget.blur();
          }
          else onKeyDown?.(e);
        }}
      />
    </div>
  );
}

/** How many links of a task its menu has. */
const LINKS = 3;

export function TaskMenu({ todo, today, onChange, onRepeat, onAttach, onConnect, onSize, onMoveTo, onDelete, moves = [], floating }: TaskProps & { moves?: MenuItem[]; floating?: boolean }) {
  const name = todoName(todo);
  const { due } = todo;
  const links = [...new Set(webLinks(todo.title).map(({ href }) => href))].slice(0, LINKS);
  const names = linkNames(links);
  const date = useRef<HTMLInputElement>(null);
  // Not controlled by React, which would undo a date that is only half typed.
  useEffect(() => {
    if (date.current && date.current.value !== (due ?? '')) date.current.value = due ?? '';
  }, [due]);

  const day = (label: string, value: string | null) => ({ label, onSelect: () => onChange({ due: value }) });
  return (
    <div className="task-menu">
      <Menu
        label={`${name} options`}
        floating={floating}
        top={(close) => (
          <div className="swatches">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                role="menuitemradio"
                aria-checked={todo.color === color}
                aria-label={color[0].toUpperCase() + color.slice(1)}
                tabIndex={-1}
                data-color={color}
                onClick={() => {
                  close();
                  onChange({ color });
                }}
              />
            ))}
          </div>
        )}
        items={[
          ...links.map((href, i) => ({ label: `Open ${names[i]}`, onSelect: () => openLink(href) })),
          day('Today', today),
          day('Tomorrow', addDays(today, 1)),
          { label: 'Pick a date', onSelect: () => date.current?.showPicker?.() },
          ...(due ? [day('Remove date', null)] : []),
          ...(todo.doneAt === null ? [{ label: 'Repeat', onSelect: onRepeat }] : []),
          { label: 'Attach file', onSelect: onAttach },
          ...(onConnect ? [{ label: 'Connect', onSelect: onConnect }] : []),
          ...(onSize ? [{ label: 'Resize', onSelect: onSize }] : []),
          ...(onMoveTo ? [{ label: 'Move to board', onSelect: onMoveTo }] : []),
          ...moves,
          { label: 'Delete', danger: true, onSelect: onDelete },
        ]}
      />
      <input
        ref={date}
        className="task-date"
        type="date"
        tabIndex={-1}
        aria-label={`Date for ${name}`}
        defaultValue={due ?? ''}
        onChange={(e) => {
          const { value } = e.target;
          if (!value) onChange({ due: null });
          // While a year is typed, it starts as 0002.
          else if (isDay(value)) onChange({ due: value });
        }}
      />
    </div>
  );
}
