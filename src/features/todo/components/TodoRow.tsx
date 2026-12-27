import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';
import { Menu, type MenuItem } from '../../../components/Menu';
import { dueLabel, isDay, type Todo } from '../logic/todo';

interface Props {
  todo: Todo;
  /** As "2026-12-31". */
  today: string;
  /** The one a search opened. */
  found: boolean;
  onChange: (patch: Partial<Pick<Todo, 'title' | 'due'>>) => void;
  onToggle: () => void;
  onDelete: () => void;
  /** Placed before Delete. */
  moves?: MenuItem[];
  rowProps?: HTMLAttributes<HTMLLIElement>;
  handle?: ReactNode;
}

/** One task. Its text and date are changed where they are shown. */
export function TodoRow({ todo, today, found, onChange, onToggle, onDelete, moves = [], rowProps, handle }: Props) {
  const { title, due } = todo;
  const done = todo.doneAt !== null;
  const name = title.trim() || 'Untitled';
  /** The text as it was before you started changing it. */
  const before = useRef(title);
  const date = useRef<HTMLInputElement>(null);
  const label = due && dueLabel(due, today);

  // Not controlled by React, which would undo a date that is only half typed.
  useEffect(() => {
    if (date.current && date.current.value !== (due ?? '')) date.current.value = due ?? '';
  }, [due]);

  return (
    <li {...rowProps} className={found ? 'todo found-block' : 'todo'} data-done={done || undefined}>
      {handle}
      <input type="checkbox" aria-label={name} checked={done} onChange={onToggle} />
      {/* A hidden copy of the text gives the field its height. */}
      <div className="todo__title" data-value={title}>
        <textarea
          rows={1}
          aria-label="Task"
          value={title}
          onFocus={() => (before.current = title)}
          onChange={(e) => onChange({ title: e.target.value.replace(/\s*\n\s*/g, ' ') })}
          onBlur={() => {
            if (!title.trim() && before.current.trim()) onChange({ title: before.current });
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return;
            e.preventDefault();
            if (e.key === 'Escape' && title !== before.current) onChange({ title: before.current });
            e.currentTarget.blur();
          }}
        />
      </div>
      <label className="todo__due" data-set={due !== null || undefined} data-overdue={(label && label.overdue && !done) || undefined}>
        {label ? (
          <span aria-hidden="true">{label.text}</span>
        ) : (
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M2.5 4.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1zM2.5 6.5h11M5.5 2v3M10.5 2v3" />
          </svg>
        )}
        <input
          ref={date}
          type="date"
          aria-label={`Due date for ${name}`}
          title="Due date"
          defaultValue={due ?? ''}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              // It can still be typed.
            }
          }}
          onChange={(e) => {
            const { value } = e.target;
            if (!value) onChange({ due: null });
            // While a year is typed, it starts as 0002.
            else if (isDay(value)) onChange({ due: value });
          }}
        />
      </label>
      <Menu
        label={`${name} options`}
        items={[
          ...(due ? [{ label: 'Remove due date', onSelect: () => onChange({ due: null }) }] : []),
          ...moves,
          { label: 'Delete', danger: true, onSelect: onDelete },
        ]}
      />
    </li>
  );
}
