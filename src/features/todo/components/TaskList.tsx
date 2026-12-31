import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { useDragOrder } from '../../../components/useDragOrder';
import { withMod } from '../../../lib/keys';
import { TODO_SORTS, todoName, type Todo, type TodoSort } from '../logic/todo';
import { useTabbed } from '../hooks/useTabbed';
import { enterFrom, linesAt } from '../logic/caret';
import { TaskLine } from './TaskLine';
import type { TaskProps } from './TaskParts';

interface Props {
  /** In order. */
  todos: Todo[];
  /** Where new ones are typed. */
  field: RefObject<HTMLInputElement>;
  /** The button that goes to the field, when it belongs beside the list. */
  newTask: ReactNode;
  /** The name of the board that new ones go on, where tasks of several boards show. */
  addTo?: string;
  sort: TodoSort;
  onSort: (sort: TodoSort) => void;
  taskProps: (todo: Todo) => TaskProps;
  /** What is typed in the field so far. */
  draft: string;
  onDraft: (draft: string) => void;
  onAdd: (title: string) => void;
  /** One for each line that was pasted. */
  onAddAll: (titles: string[]) => void;
  /** Enter in the text of one. */
  onAddAfter: (todo: Todo, field: HTMLTextAreaElement) => void;
  /** Backspace in an empty one. */
  onErase: (todo: Todo) => void;
  onMove: (from: number, to: number) => void;
}

/** What starts a line in a list from somewhere else: a dash or a bullet, a box to check, or both. */
const BULLET = /^(?:[-*•–]\s+)?(?:\[[ xX]?\]\s+)?/;
const linesOf = (text: string) => text.split(/\r?\n|\r/).map((line) => line.trim().replace(BULLET, '').trim()).filter(Boolean);

/** The same tasks as a plain bulleted list, written like one: Enter starts the next. */
export function TaskList({ todos, field, newTask, addTo, sort, onSort, taskProps, draft, onDraft, onAdd, onAddAll, onAddAfter, onErase, onMove }: Props) {
  const addLabel = addTo ? `Add a task to ${addTo}` : 'Add a task';
  const byHand = sort === 'mine';
  /** There is nothing to sort by without dates. */
  const sortable = !byHand || todos.some((t) => t.due);
  const [moved, setMoved] = useState('');
  const rows = useRef<HTMLUListElement>(null);
  const tabbed = useTabbed();
  /** Up and down go on in the next text, once there is no line left in this one. */
  const onArrow = (e: KeyboardEvent<HTMLTextAreaElement>, i: number) => {
    if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
    const direction = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    const from = e.currentTarget;
    if (!direction || from.selectionStart !== from.selectionEnd) return;
    const { first, last } = linesAt(from, from.selectionStart);
    if (!(direction === 1 ? last : first)) return;
    const to = rows.current!.querySelectorAll('textarea')[i + direction];
    if (!to && direction === -1) return;
    e.preventDefault();
    if (to) enterFrom(from, to, direction);
    else field.current?.focus();
  };
  // Adding one pushes the field down.
  const count = useRef(todos.length);
  useLayoutEffect(() => {
    if (todos.length > count.current && document.activeElement === field.current) field.current?.scrollIntoView?.({ block: 'nearest' });
    count.current = todos.length;
  }, [todos.length, field]);
  const move = (from: number, to: number) => {
    onMove(from, to);
    setMoved(`${todoName(todos[from])} moved to position ${to + 1} of ${todos.length}`);
  };
  /** Keys for the task that has the focus, in its text or not. */
  const onRowKey = (e: KeyboardEvent<HTMLElement>) => {
    const el = e.target as HTMLElement;
    const i = todos.findIndex((t) => t.id === el.closest<HTMLElement>('[data-id]')?.dataset.id);
    if (i < 0 || e.nativeEvent.isComposing || e.shiftKey || el.closest('[role="menu"]')) return;
    if (e.key === 'Enter' && withMod(e) && !e.altKey) {
      e.preventDefault();
      if (!e.repeat && todos[i].title.trim()) taskProps(todos[i]).onToggle();
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.metaKey || e.ctrlKey) return;
    if (!e.altKey && el.matches('.task-check')) {
      e.preventDefault();
      const next = rows.current!.children[i + step];
      next?.querySelector<HTMLElement>('.task-check')?.focus({ preventScroll: true });
      next?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    if (!byHand || !e.altKey) return;
    e.preventDefault();
    if (!todos[i + step]) return;
    move(i, i + step);
    requestAnimationFrame(() => el.closest('li')?.scrollIntoView?.({ block: 'nearest' }));
  };
  const dragProps = useDragOrder({ type: 'application/x-todo', direction: 'vertical', count: todos.length, onMove: move });
  return (
    <div className="task-list">
      {/* An empty list is nothing but the field. */}
      {(sortable || (newTask && todos.length > 0)) && (
        <div className="note-list-bar">
          {sortable && (
            <label>
              <span>Sort by</span>
              <select value={sort} onChange={(e) => onSort(e.target.value as TodoSort)}>
                {Object.entries(TODO_SORTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {newTask}
        </div>
      )}
      {todos.length > 0 && (
        <ul ref={rows} aria-label="Tasks" onKeyDown={onRowKey}>
          {todos.map((todo, i) => {
            // Only the handle is dragged, so that text can still be selected with the mouse.
            const { draggable, onDragStart, onDragEnd, ...rowProps } = dragProps(i);
            return (
              <TaskLine
                key={todo.id}
                {...taskProps(todo)}
                rowProps={byHand ? rowProps : undefined}
                handle={
                  byHand && draggable && (
                    <span
                      className="task-line__handle"
                      draggable
                      title="Drag to reorder"
                      aria-hidden="true"
                      onDragStart={(e) => {
                        const row = e.currentTarget.closest('li')!;
                        e.dataTransfer.setDragImage(row, 12, row.clientHeight / 2);
                        onDragStart(e);
                      }}
                      onDragEnd={onDragEnd}
                    >
                      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
                        <path d="M5 3h2v2H5zM9 3h2v2H9zM5 7h2v2H5zM9 7h2v2H9zM5 11h2v2H5zM9 11h2v2H9z" />
                      </svg>
                    </span>
                  )
                }
                moves={
                  byHand
                    ? [
                        { label: 'Move up', disabled: i === 0, onSelect: () => move(i, i - 1) },
                        { label: 'Move down', disabled: i === todos.length - 1, onSelect: () => move(i, i + 1) },
                      ]
                    : []
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !withMod(e)) {
                    e.preventDefault();
                    if (todo.title.trim()) onAddAfter(todo, e.currentTarget);
                    else field.current?.focus();
                  } else if (e.key === 'Backspace' && !todo.title) {
                    e.preventDefault();
                    onErase(todo);
                  } else onArrow(e, i);
                }}
              />
            );
          })}
        </ul>
      )}
      <form
        className="task-list__add"
        {...tabbed}
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) onAdd(draft.trim());
          onDraft('');
        }}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path d="M10 4v12M4 10h12" />
        </svg>
        <input
          ref={field}
          type="text"
          aria-label={addLabel}
          placeholder={addLabel}
          autoComplete="off"
          enterKeyHint="done"
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text/plain');
            if (linesOf(pasted).length < 2) return;
            e.preventDefault();
            const { selectionStart, selectionEnd } = e.currentTarget;
            onAddAll(linesOf(draft.slice(0, selectionStart ?? draft.length) + pasted + draft.slice(selectionEnd ?? draft.length)));
            onDraft('');
          }}
          onKeyDown={(e) => {
            const last = [...(rows.current?.querySelectorAll('textarea') ?? [])].at(-1);
            if (e.key !== 'ArrowUp' || !last) return;
            e.preventDefault();
            enterFrom(e.currentTarget, last, -1);
          }}
        />
      </form>
      <span className="visually-hidden" role="log">
        {moved}
      </span>
    </div>
  );
}
