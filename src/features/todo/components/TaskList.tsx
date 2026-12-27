import { useRef, useState } from 'react';
import { useDragOrder } from '../../../components/useDragOrder';
import { todoName, type Todo } from '../logic/todo';
import { TaskLine } from './TaskLine';
import type { TaskProps } from './TaskParts';

interface Props {
  /** In order. */
  todos: Todo[];
  taskProps: (todo: Todo) => TaskProps;
  onAdd: (title: string) => void;
  onAddAfter: (todo: Todo) => void;
  /** Backspace in an empty one. */
  onErase: (todo: Todo) => void;
  onMove: (from: number, to: number) => void;
}

/** The same tasks as a plain bulleted list, written like one: Enter starts the next. */
export function TaskList({ todos, taskProps, onAdd, onAddAfter, onErase, onMove }: Props) {
  const [text, setText] = useState('');
  const [moved, setMoved] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const move = (from: number, to: number) => {
    onMove(from, to);
    setMoved(`${todoName(todos[from])} moved to position ${to + 1} of ${todos.length}`);
  };
  const dragProps = useDragOrder({ type: 'application/x-todo', direction: 'vertical', count: todos.length, onMove: move });
  return (
    <div className="task-list">
      {todos.length > 0 && (
        <ul aria-label="Tasks">
          {todos.map((todo, i) => {
            // Only the handle is dragged, so that text can still be selected with the mouse.
            const { draggable, onDragStart, onDragEnd, ...rowProps } = dragProps(i);
            return (
              <TaskLine
                key={todo.id}
                {...taskProps(todo)}
                rowProps={rowProps}
                handle={
                  draggable && (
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
                moves={[
                  { label: 'Move up', disabled: i === 0, onSelect: () => move(i, i - 1) },
                  { label: 'Move down', disabled: i === todos.length - 1, onSelect: () => move(i, i + 1) },
                ]}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (todo.title.trim()) onAddAfter(todo);
                    else field.current?.focus();
                  } else if (e.key === 'Backspace' && !todo.title) {
                    e.preventDefault();
                    onErase(todo);
                  }
                }}
              />
            );
          })}
        </ul>
      )}
      <form
        className="task-list__add"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onAdd(text.trim());
          setText('');
        }}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          <path d="M10 4v12M4 10h12" />
        </svg>
        <input
          ref={field}
          type="text"
          aria-label="Add a task"
          placeholder="Add a task"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </form>
      <span className="visually-hidden" role="log">
        {moved}
      </span>
    </div>
  );
}
