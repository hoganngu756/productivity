import { useEffect, useRef, useState } from 'react';
import { Menu } from '../../../components/Menu';
import { SaveAlert } from '../../../components/SaveAlert';
import { useBackup } from '../../../components/useBackup';
import { useDragOrder } from '../../../components/useDragOrder';
import { dayStamp } from '../../../lib/backup';
import { whenShown } from '../../../lib/jump';
import { decodeId } from '../../../lib/useAddress';
import { useNow } from '../../../lib/useNow';
import type { TodosState } from '../hooks/useTodos';
import { doneTodos, openTodos, type Todo } from '../logic/todo';
import { TodoRow } from './TodoRow';

const ADDRESS = '#/todo/';

/** The task a search opened, from the address, until you do something. */
function useFound() {
  const [found, setFound] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const { hash } = window.location;
      setFound(hash.startsWith(ADDRESS) ? decodeId(hash.slice(ADDRESS.length)) : null);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  useEffect(() => {
    if (found === null) return;
    const clear = () => setFound(null);
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((type) => window.addEventListener(type, clear));
    return () => events.forEach((type) => window.removeEventListener(type, clear));
  }, [found]);
  return found;
}

export function TodoFeature({ data }: { data: TodosState }) {
  const { todos, actions, saveFailed, retrySave } = data;
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<{ text: string; undo?: readonly string[] } | null>(null);
  const [moved, setMoved] = useState('');
  const [showDone, setShowDone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const today = dayStamp(Math.max(useNow(), Date.now()));
  const found = useFound();
  const { exportBackup, importBackup, autoBackup, input } = useBackup((result) => setNotice(result ? { text: result } : null));

  const open = openTodos(todos);
  const done = doneTodos(todos);

  const foundDone = done.some((t) => t.id === found);
  useEffect(() => {
    if (foundDone) setShowDone(true);
  }, [foundDone]);
  useEffect(() => {
    if (found === null) return;
    const row = () => root.current?.querySelector('.found-block') ?? undefined;
    whenShown(row, () => row()?.scrollIntoView?.({ block: 'center' }));
  }, [found]);

  const move = (from: number, to: number) => {
    actions.move(from, to);
    setMoved(`${open[from].title} moved to position ${to + 1} of ${open.length}`);
  };
  const dragProps = useDragOrder({ type: 'application/x-todo', direction: 'vertical', count: open.length, onMove: move });

  /** The row that had the focus is about to go: gives it to the one after it. */
  const focusAfter = (list: Todo[], i: number) => {
    const next = list[i + 1] ?? list[i - 1];
    const rows = [...(root.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])];
    const box = next && rows.find((el) => el.dataset.id === next.id)?.querySelector<HTMLElement>("input[type='checkbox']");
    (box || field.current)?.focus({ preventScroll: true });
  };
  const remove = (gone: Todo[], what: string) => {
    actions.remove(gone.map((t) => t.id));
    setNotice({ text: `Deleted ${what}.`, undo: gone.map((t) => t.id) });
  };

  const row = (list: Todo[], todo: Todo, i: number) => ({
    todo,
    today,
    found: todo.id === found,
    onChange: (patch: Partial<Pick<Todo, 'title' | 'due'>>) => actions.update(todo.id, patch),
    onToggle: () => {
      focusAfter(list, i);
      actions.update(todo.id, { doneAt: todo.doneAt === null ? Date.now() : null });
    },
    onDelete: () => {
      focusAfter(list, i);
      remove([todo], `“${todo.title.trim() || 'Untitled'}”`);
    },
  });

  return (
    <div ref={root} className="page todos" data-width="reading">
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}
      <header className="page-head">
        <h1 tabIndex={-1}>To-do</h1>
        <div className="page-head__actions">
          <Menu
            label="To-do options"
            items={[
              {
                label: 'Clear completed',
                disabled: done.length === 0,
                onSelect: () => remove(done, done.length === 1 ? '1 completed task' : `${done.length} completed tasks`),
              },
              { label: 'Export backup', onSelect: exportBackup },
              { label: 'Import backup', onSelect: importBackup },
              { label: 'Automatic backups', onSelect: autoBackup },
            ]}
          />
          {input}
        </div>
      </header>

      <form
        className="todos__add"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) actions.add(text.trim());
          setText('');
          field.current?.focus();
        }}
      >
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
        <button type="submit" className="button button--primary">
          Add
        </button>
      </form>

      <div className="page__notice todos__notice" role="status">
        {notice && (
          <>
            <span>{notice.text}</span>
            {notice.undo && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  actions.restore(notice.undo!);
                  setNotice(null);
                  field.current?.focus();
                }}
              >
                Undo
              </button>
            )}
            <button type="button" className="link-button" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </>
        )}
      </div>

      {open.length > 0 ? (
        <ul className="todos__list" aria-label="Tasks">
          {open.map((todo, i) => {
            // Only the handle is dragged, so that text can still be selected with the mouse.
            const { draggable, onDragStart, onDragEnd, ...rowProps } = dragProps(i);
            return (
              <TodoRow
                key={todo.id}
                {...row(open, todo, i)}
                rowProps={{ ...rowProps, 'data-id': todo.id } as object}
                handle={
                  draggable && (
                    <span
                      className="todo__handle"
                      draggable
                      title="Drag to reorder"
                      aria-hidden="true"
                      onDragStart={(e) => {
                        const item = e.currentTarget.closest('li')!;
                        e.dataTransfer.setDragImage(item, 12, item.clientHeight / 2);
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
                  { label: 'Move down', disabled: i === open.length - 1, onSelect: () => move(i, i + 1) },
                ]}
              />
            );
          })}
        </ul>
      ) : (
        <div className="page__empty">
          <h2>{done.length > 0 ? 'All done' : 'Nothing to do'}</h2>
          <p>Tasks you add show up here.</p>
        </div>
      )}
      <span className="visually-hidden" role="log">
        {moved}
      </span>

      {done.length > 0 && (
        <details className="todos__done" open={showDone} onToggle={(e) => setShowDone(e.currentTarget.open)}>
          <summary>Completed ({done.length})</summary>
          <ul className="todos__list" aria-label="Completed tasks">
            {done.map((todo, i) => (
              <TodoRow key={todo.id} {...row(done, todo, i)} rowProps={{ 'data-id': todo.id } as object} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
