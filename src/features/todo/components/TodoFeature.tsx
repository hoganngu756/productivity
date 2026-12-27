import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { DeletedList } from '../../../components/DeletedList';
import { Menu } from '../../../components/Menu';
import { Notice } from '../../../components/Notice';
import { SaveAlert } from '../../../components/SaveAlert';
import { Segmented } from '../../../components/Segmented';
import { useBackup } from '../../../components/useBackup';
import { dayStamp } from '../../../lib/backup';
import { whenShown } from '../../../lib/jump';
import { useNotice } from '../../../lib/useNotice';
import { useNow } from '../../../lib/useNow';
import { useScreens } from '../../../lib/useScreens';
import { useFound } from '../hooks/useFound';
import { useHeld } from '../hooks/useHeld';
import { DELETED_HREF, useOnDeleted } from '../hooks/useOnDeleted';
import type { NotePlace, TodosState } from '../hooks/useTodos';
import { byDate, doneTodos, openTodos, todoName, type Color, type Todo, type TodoSort } from '../logic/todo';
import { Board, type BoardHandle } from './Board';
import { TaskLine } from './TaskLine';
import { TaskList } from './TaskList';
import type { TaskProps } from './TaskParts';

export type TodoView = 'board' | 'list';
export interface TodoViewStore {
  initial: TodoView;
  save: (view: TodoView) => void;
  /** How wide the board was when its notes were last put in their places. */
  width?: number | null;
  saveWidth?: (width: number) => void;
  /** Of the list. */
  sort?: TodoSort;
  saveSort?: (sort: TodoSort) => void;
  /** The color picked last. */
  color?: Color | null;
  saveColor?: (color: Color) => void;
}
const VIEWS = [
  { value: 'board', label: 'Board' },
  { value: 'list', label: 'List' },
] as const;

const TIDIED = 'Tidied up.';
const REFITTED = 'The board now keeps this layout.';
const finishedText = (todo: Todo) => `Finished “${todoName(todo)}”.`;

/** The tasks, as sticky notes on a board or as a list. */
export function TodoFeature({ data, view: stored }: { data: TodosState; view: TodoViewStore }) {
  const { todos, deleted, actions, saveFailed, retrySave } = data;
  const [view, setView] = useState(stored.initial);
  const [sort, setSort] = useState<TodoSort>(stored.sort ?? 'mine');
  const [picked, setPicked] = useState(stored.color ?? null);
  const addField = useRef<HTMLInputElement>(null);
  const [arranged, setArranged] = useState(stored.width ?? null);
  const [showDone, setShowDone] = useState(false);
  const onDeleted = useOnDeleted();
  const screen = onDeleted ? 'deleted' : null;
  const root = useScreens(screen);
  const [notice, setNotice] = useNotice(screen);
  const board = useRef<BoardHandle | null>(null);
  const today = dayStamp(Math.max(useNow(), Date.now()));
  const found = useFound();
  const { exportBackup, importBackup, autoBackup, input } = useBackup((text) => setNotice(text, screen));

  const rowOf = (id: string) =>
    [...(root.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])].find((el) => el.dataset.id === id);
  /** `gone` are about to go: gives the focus, if one of them has it, to the next one. */
  const focusAfter = (gone: readonly string[]) => {
    const row = document.activeElement?.closest<HTMLElement>('[data-id]');
    if (!row || !root.current?.contains(row) || !gone.includes(row.dataset.id!)) return;
    const rows = [...row.parentElement!.children] as HTMLElement[];
    const stays = (el: HTMLElement) => !gone.includes(el.dataset.id!);
    const at = rows.indexOf(row);
    const next = rows.slice(at).find(stays) ?? rows.slice(0, at).reverse().find(stays);
    (next?.querySelector<HTMLElement>('.task-check') ?? root.current.querySelector('h1'))?.focus({ preventScroll: true });
  };
  const held = useHeld((ids) => focusAfter(ids.filter((id) => todos.find((t) => t.id === id)?.doneAt != null)));
  const open = openTodos(todos, held.ids);
  const listed = sort === 'date' ? byDate(open) : open;
  const done = doneTodos(todos).filter((t) => !held.ids.includes(t.id));

  /** The task to write in once it's on the page. */
  const writeIn = useRef<string | null>(null);
  useLayoutEffect(() => {
    const text = writeIn.current && rowOf(writeIn.current)?.querySelector('textarea');
    if (!text) return;
    writeIn.current = null;
    text.focus({ preventScroll: true });
    text.setSelectionRange(text.value.length, text.value.length);
    text.closest('li')!.scrollIntoView?.({ block: 'nearest' });
  });

  const foundDone = done.some((t) => t.id === found);
  useEffect(() => {
    if (foundDone) setShowDone(true);
  }, [foundDone]);
  useEffect(() => {
    if (found === null) return;
    const row = () => root.current?.querySelector('.found-block') ?? undefined;
    whenShown(row, () => row()?.scrollIntoView?.({ block: 'center' }));
  }, [found]);

  const remove = (gone: Todo[], what: string) => {
    const ids = gone.map((t) => t.id);
    focusAfter(ids);
    actions.remove(ids);
    setNotice(`Deleted ${what}.`, null, () => actions.restore(ids));
  };
  /** For when the button that was pressed is gone. */
  const focusHeading = () => root.current?.querySelector('h1')?.focus({ preventScroll: true });
  /** For new tasks: the color you picked last, or else that of the newest. */
  const color = picked ?? [...open].sort((a, b) => b.createdAt - a.createdAt)[0]?.color ?? 'yellow';
  const addNote = (at: Pick<Todo, 'x' | 'y'>) => {
    writeIn.current = actions.add({ ...at, color }).id;
  };

  const arrange = (width: number) => {
    if (width === arranged) return;
    setArranged(width);
    stored.saveWidth?.(width);
  };
  /** Moves notes on the board, with a way back to how they were. */
  const relayout = (text: string, places: NotePlace[], width?: number) => {
    const before = open.map(({ id, x, y }) => ({ id, x, y }));
    actions.place(places);
    if (width) arrange(width);
    setNotice(text, null, () => {
      actions.place(before);
      if (arranged === null) return;
      setArranged(arranged);
      stored.saveWidth?.(arranged);
    });
  };

  const taskProps = (todo: Todo): TaskProps => ({
    todo,
    today,
    found: todo.id === found,
    leaving: held.leaving && held.ids.includes(todo.id) && todo.doneAt !== null,
    onChange: (patch) => {
      actions.update(todo.id, patch);
      if (!patch.color) return;
      setPicked(patch.color);
      stored.saveColor?.(patch.color);
    },
    onToggle: () => {
      const finished = todo.doneAt === null;
      if (finished) held.hold(todo.id);
      actions.update(todo.id, { doneAt: finished ? Date.now() : null });
      if (finished) setNotice(finishedText(todo), null, () => actions.update(todo.id, { doneAt: null }));
      else if (notice?.text === finishedText(todo)) setNotice('');
    },
    onDelete: () => remove([todo], `“${todoName(todo)}”`),
    onEmpty: () => actions.remove([todo.id]),
  });

  return (
    <div ref={root} className="page todos" data-view={onDeleted ? 'deleted' : view}>
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}
      {onDeleted && <BackLink href="#/todo">To-do</BackLink>}
      {!onDeleted && (
        <header className="page-head">
          <h1 tabIndex={-1}>To-do</h1>
          <div className="page-head__actions todos__actions">
            <Segmented
              label="Show as"
              options={VIEWS}
              value={view}
              onChange={(next) => {
                setView(next);
                // Undoing it would move notes you don't see.
                if (notice?.text === TIDIED || notice?.text === REFITTED) setNotice('');
                stored.save(next);
              }}
            />
            {view === 'board' && (
              <>
                <button
                  type="button"
                  className="button todos__tidy"
                  disabled={open.length === 0}
                  onClick={() => relayout(TIDIED, board.current!.tidied())}
                >
                  Tidy up
                </button>
                <button type="button" className="button button--primary" onClick={() => addNote(board.current!.free())}>
                  New note
                </button>
              </>
            )}
            {view === 'list' && (
              <button type="button" className="button button--primary" onClick={() => addField.current?.focus()}>
                New task
              </button>
            )}
            <Menu
              label="To-do options"
              items={[
                { label: 'Export backup', onSelect: exportBackup },
                { label: 'Import backup', onSelect: importBackup },
                { label: 'Automatic backups', onSelect: autoBackup },
                { label: 'Recently deleted', onSelect: () => (window.location.hash = DELETED_HREF) },
              ]}
            />
            {input}
          </div>
        </header>
      )}

      <Notice notice={notice} onClose={() => setNotice('')} />

      {onDeleted ? (
        <DeletedList
          what="Tasks"
          rows={deleted.map((todo) => ({
            item: todo,
            name: todoName(todo),
            detail: todo.doneAt === null ? 'Task' : 'Finished task',
            // The name is all of it.
            text: '',
            restore: () => {
              actions.restore([todo.id]);
              setNotice(`Restored “${todoName(todo)}”.`, screen);
              focusHeading();
            },
          }))}
          onEmpty={() => {
            actions.emptyDeleted();
            focusHeading();
          }}
        />
      ) : view === 'board' ? (
        <div className="board-frame">
          <Board
            todos={open}
            taskProps={taskProps}
            handle={board}
            arranged={arranged}
            onArrange={arrange}
            onRefit={(places, width) => relayout(REFITTED, places, width)}
            onAdd={addNote}
            onPlace={actions.place}
            onRaise={(id, at) => {
              const top = Math.max(0, ...open.map((t) => t.z));
              const todo = open.find((t) => t.id === id)!;
              const covered = todo.z < top || open.some((t) => t.id !== id && t.z === top);
              if (at || covered) actions.update(id, { ...at, ...(covered && { z: top + 1 }) });
            }}
          />
          {open.length === 0 && <p className="board__empty">Double-click anywhere to stick a note here.</p>}
        </div>
      ) : (
        <TaskList
          todos={listed}
          field={addField}
          sort={sort}
          onSort={(next) => {
            setSort(next);
            stored.saveSort?.(next);
          }}
          taskProps={taskProps}
          onAdd={(title) => actions.add({ title, color })}
          onAddAfter={(todo) => {
            writeIn.current = actions.addAfter(todo.id).id;
          }}
          onErase={(todo) => {
            const i = listed.indexOf(todo);
            writeIn.current = (listed[i - 1] ?? listed[i + 1])?.id ?? null;
            actions.remove([todo.id]);
          }}
          onMove={actions.move}
        />
      )}

      {!onDeleted && done.length > 0 && (
        <details className="todos__done" open={showDone} onToggle={(e) => setShowDone(e.currentTarget.open)}>
          <summary>
            Done <span>{done.length}</span>
          </summary>
          <ul aria-label="Done">
            {done.map((todo) => (
              <TaskLine key={todo.id} {...taskProps(todo)} />
            ))}
          </ul>
          <button
            type="button"
            className="link-button"
            onClick={() => remove(done, done.length === 1 ? '1 finished task' : `${done.length} finished tasks`)}
          >
            Clear all
          </button>
        </details>
      )}
    </div>
  );
}
