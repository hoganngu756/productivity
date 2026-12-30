import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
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
import { EventRow, EventWindow, eventName, upcoming, useOpenEvent, type CalendarEvent, type EventFields, type EventsState } from '../../events';
import { GoogleEventWindow } from '../../googleCalendar';
import { useAttachments } from '../hooks/useAttachments';
import { useFound } from '../hooks/useFound';
import { useHeld } from '../hooks/useHeld';
import { DELETED_HREF, useOnDeleted } from '../hooks/useOnDeleted';
import { useMedia } from '../../../lib/useMedia';
import type { NotePlace, TodosState } from '../hooks/useTodos';
import { firstOn, repeatLabel, type Repeat } from '../logic/repeat';
import { byDate, dayName, doneTodos, dueLabel, isBlank, openTodos, todoName, type Color, type Todo, type TodoSort } from '../logic/todo';
import { Board, type BoardHandle } from './Board';
import { Calendar } from './Calendar';
import { RepeatDialog } from './RepeatDialog';
import { TaskLine } from './TaskLine';
import { TaskList } from './TaskList';
import type { TaskProps } from './TaskParts';

export type TodoView = 'board' | 'list' | 'calendar';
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
  { value: 'calendar', label: 'Calendar' },
] as const;

const TIDIED = 'Tidied up.';
const REFITTED = 'The board now keeps this layout.';
const finishedText = (todo: Todo) => `Finished “${todoName(todo)}”.`;

const NO_EVENTS: CalendarEvent[] = [];

interface Props {
  data: TodosState;
  events: EventsState;
  /** From Google Calendar: only to look at. */
  googleEvents?: CalendarEvent[];
  view: TodoViewStore;
}

/** The tasks, as sticky notes on a board, as a list or on a calendar, which has the events too. */
export function TodoFeature({ data, events, googleEvents = NO_EVENTS, view: stored }: Props) {
  const { todos, deleted, actions, saveFailed, retrySave } = data;
  const [view, setView] = useState(stored.initial);
  const [sort, setSort] = useState<TodoSort>(stored.sort ?? 'mine');
  const [picked, setPicked] = useState(stored.color ?? null);
  const addField = useRef<HTMLInputElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  const [arranged, setArranged] = useState(stored.width ?? null);
  const [showDone, setShowDone] = useState(false);
  const onDeleted = useOnDeleted();
  const screen = onDeleted ? 'deleted' : null;
  const root = useScreens(screen);
  const [notice, setNotice] = useNotice(screen);
  const board = useRef<BoardHandle | null>(null);
  const now = Math.max(useNow(), Date.now());
  const today = dayStamp(now);
  const found = useFound();
  const { exportBackup } = useBackup((text) => setNotice(text, screen));

  const show = (next: TodoView) => {
    setView(next);
    // Undoing it would move notes you don't see.
    if (notice?.text === TIDIED || notice?.text === REFITTED) setNotice('');
    stored.save(next);
  };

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
    (next?.querySelector<HTMLElement>('.task-check, .note-cover__open') ?? root.current.querySelector('h1'))?.focus({ preventScroll: true });
  };
  const held = useHeld((ids) => focusAfter(ids.filter((id) => todos.find((t) => t.id === id)?.doneAt != null)));
  /** Where a finished one still shows, the next one waits until it's gone. */
  const waiting = todos.filter((t) => held.ids.includes(t.id) && t.doneAt !== null).map((t) => t.nextId);
  const open = openTodos(todos, held.ids).filter((t) => !waiting.includes(t.id));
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

  /** After something else about an empty task, writing is what is left to do. */
  const writeOn = (todo: Todo) => {
    if (isBlank(todo)) writeIn.current = todo.id;
  };
  const emptyRow = (el: EventTarget) => {
    const row = (el as Element).closest<HTMLElement>('[data-id]');
    const todo = row && data.latest().find((t) => t.id === row.dataset.id);
    return todo && isBlank(todo) ? { row, todo } : null;
  };
  /** A task left empty goes, but not while you use its menu, choose how often it repeats, or go to another window. */
  const onBlur = (e: FocusEvent) => {
    const empty = emptyRow(e.target);
    const to = e.relatedTarget as Element | null;
    if (!empty || empty.row.contains(to) || to?.closest('dialog') || document.activeElement === e.target) return;
    actions.remove([empty.todo.id]);
  };
  /** Pressing the mouse on the task itself isn't leaving it either. */
  const onMouseDown = (e: MouseEvent) => {
    const inside = emptyRow(e.target)?.row.contains(document.activeElement);
    if (inside && !(e.target as Element).closest('button, input, textarea')) e.preventDefault();
  };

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

  const addOn = (due: string | null) => {
    writeIn.current = actions.add({ due, color }).id;
  };
  /** To another day of the calendar, or to none. */
  const replan = (todo: Todo, due: string | null) => {
    writeOn(todo);
    actions.update(todo.id, due ? { due } : { due, repeat: null });
    const name = `“${todoName(todo)}”`;
    setNotice(due ? `Moved ${name} to ${dayName(due)}.` : `Took the date off ${name}.`, null, () =>
      actions.update(todo.id, { due: todo.due, repeat: todo.repeat }),
    );
  };

  /** The task you're choosing how often to repeat. */
  const [repeating, setRepeating] = useState<string | null>(null);
  const asked = todos.find((t) => t.id === repeating);
  /** Its place may change with its date, and the focus goes along. */
  const focusMenu = useRef<string | null>(null);
  useEffect(() => {
    if (!focusMenu.current) return;
    rowOf(focusMenu.current)?.querySelector<HTMLElement>('.menu > button')?.focus({ preventScroll: true });
    focusMenu.current = null;
  });
  const setRepeat = (todo: Todo, repeat: Repeat | null) => {
    setRepeating(null);
    if (!isBlank(todo)) focusMenu.current = todo.id;
    else writeOn(todo);
    if (!repeat && !todo.repeat) return;
    actions.update(todo.id, { repeat, ...(repeat && { due: firstOn(repeat, todo.due ?? today) }) });
    const name = `“${todoName(todo)}”`;
    setNotice(repeat ? `${name} now repeats ${repeatLabel(repeat)}.` : `${name} no longer repeats.`, null, () =>
      actions.update(todo.id, { repeat: todo.repeat, due: todo.due }),
    );
  };

  const attachments = useAttachments({
    data,
    say: (text, undo) => setNotice(text, screen, undo),
    fieldsAt: (e) => ({
      color,
      ...(view === 'board' && root.current!.querySelector('.board')!.contains(e.target as Node) && board.current!.under(e)),
      ...(view === 'calendar' && { due: (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day ?? null }),
    }),
    onRemoved: (id) => (focusMenu.current = id),
  });

  /** The event you're changing, or the day you're adding one on. */
  const [editing, setEditing] = useState<{ event: CalendarEvent | null; day: string } | null>(null);
  const [goTo, setGoTo] = useState<{ day: string } | null>(null);
  /** The one from Google Calendar that you're looking at. */
  const [reading, setReading] = useState<CalendarEvent | null>(null);
  const allEvents = useMemo(() => [...events.events, ...googleEvents], [events.events, googleEvents]);
  const openEvent = (event: CalendarEvent) => (event.google ? setReading(event) : setEditing({ event, day: event.day }));
  useOpenEvent((id) => {
    const event = [...events.latest(), ...googleEvents].find((e) => e.id === id);
    if (!event) return;
    setView('calendar');
    setGoTo({ day: event.day });
    openEvent(event);
  });
  const saveEvent = (fields: EventFields, changed: Partial<EventFields>) => {
    const { event } = editing!;
    setEditing(null);
    if (event) {
      // What another window changed meanwhile stays.
      const patch = Object.fromEntries(Object.keys(changed).map((key) => [key, fields[key as keyof EventFields]]));
      if (Object.keys(patch).length > 0) events.actions.update(event.id, patch);
      if (changed.day) setGoTo({ day: fields.day });
      return;
    }
    const added = events.actions.add(fields);
    setGoTo({ day: fields.day });
    setNotice(`Added “${eventName(added)}” on ${dayName(added.day)}.`, null, () => events.actions.remove(added.id));
  };
  const removeEvent = (event: CalendarEvent) => {
    setEditing(null);
    events.actions.remove(event.id);
    setNotice(`Deleted “${eventName(event)}”.`, null, () => events.actions.restore(event.id));
  };
  const moveEvent = (event: CalendarEvent, day: string) => {
    events.actions.update(event.id, { day });
    setNotice(`Moved “${eventName(event)}” to ${dayName(day)}.`, null, () => events.actions.update(event.id, { day: event.day }));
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
      if (patch.title === undefined && !patch.marks) writeOn(todo);
      actions.update(todo.id, patch.due === null ? { ...patch, repeat: null } : patch);
      if (!patch.color) return;
      setPicked(patch.color);
      stored.saveColor?.(patch.color);
    },
    onToggle: () => {
      const finished = todo.doneAt === null;
      if (!finished) {
        actions.reopen(todo.id);
        if (notice?.text.startsWith(finishedText(todo))) setNotice('');
        return;
      }
      held.hold(todo.id);
      const next = actions.finish(todo.id, today);
      const text = finishedText(todo) + (next?.due ? ` Next: ${dueLabel(next.due, today)}.` : '');
      setNotice(text, null, () => actions.reopen(todo.id));
    },
    onRepeat: () => setRepeating(todo.id),
    onDelete: () => remove([todo], `“${todoName(todo)}”`),
    filesOver: attachments.over === todo.id,
    onAttach: () => attachments.pick(todo.id),
    onOpenFile: attachments.open,
    onRemoveFile: (file) => attachments.remove(todo, file),
    onSaveFile: attachments.save,
    onMakeNote: () => {
      actions.update(todo.id, { asNote: true });
      writeIn.current = todo.id;
    },
    onShowFiles: () => attachments.list(todo.id),
  });

  const newTask = (
    <button type="button" className="button button--primary" onClick={() => addField.current?.focus()}>
      New task
    </button>
  );

  return (
    <div ref={root} className="page todos" data-view={onDeleted ? 'deleted' : view} onBlur={onBlur} onMouseDown={onMouseDown} data-files-over={attachments.over === '' || undefined} {...(!onDeleted && attachments.dropProps)}>
      {(saveFailed || events.saveFailed) && (
        <SaveAlert
          onExport={exportBackup}
          onRetry={() => {
            if (saveFailed) void retrySave();
            if (events.saveFailed) void events.retrySave();
          }}
        />
      )}
      {onDeleted && <BackLink href="#/todo">To-do</BackLink>}
      {!onDeleted && (
        <header className="page-head">
          <h1 tabIndex={-1}>To-do</h1>
          <Segmented
            label="Show as"
            options={VIEWS}
            value={view}
            onChange={show}
          />
          <div className="page-head__actions todos__actions">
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
                <button type="button" className="button" onClick={() => setEditing({ event: null, day: today })}>
                  New event
                </button>
                <button type="button" className="button button--primary" onClick={() => addNote(board.current!.free())}>
                  New note
                </button>
              </>
            )}
            {/* In a wider window it is beside the list, which is far from here. */}
            {view === 'list' && narrow && newTask}
            {view === 'calendar' && (
              <>
                <button type="button" className="button" onClick={() => addOn(null)}>
                  New task
                </button>
                <button type="button" className="button button--primary" onClick={() => setEditing({ event: null, day: today })}>
                  New event
                </button>
              </>
            )}
            <Menu
              label="To-do options"
              items={[
                { label: 'Recently deleted', onSelect: () => (window.location.hash = DELETED_HREF) },
              ]}
            />
          </div>
        </header>
      )}

      <Notice notice={notice} onClose={() => setNotice('')} />
      {attachments.windows}
      {asked && (
        <RepeatDialog
          todo={asked}
          today={today}
          onSubmit={(repeat) => setRepeat(asked, repeat)}
          onCancel={() => {
            setRepeating(null);
            writeOn(asked);
          }}
        />
      )}

      {editing && (
        <EventWindow
          {...editing}
          onSave={saveEvent}
          onDelete={() => removeEvent(editing.event!)}
          onClose={() => setEditing(null)}
        />
      )}

      {reading?.google && <GoogleEventWindow event={{ ...reading, google: reading.google }} onClose={() => setReading(null)} />}

      {/* The calendar has its own list of them. In the same place in both of these, so that switching moves nothing. */}
      {!onDeleted && view !== 'calendar' && (
        <EventRow
          events={upcoming(allEvents, now)}
          today={today}
          onOpen={openEvent}
          onMore={() => {
            show('calendar');
            setGoTo({ day: today });
            focusHeading();
          }}
        />
      )}
      {onDeleted ? (
        <DeletedList
          what="Tasks and events"
          rows={[...deleted.map((todo) => ({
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
          })), ...events.deleted.map((event) => ({
            item: event,
            name: eventName(event),
            detail: `Event on ${dayName(event.day)}`,
            text: '',
            restore: () => {
              events.actions.restore(event.id);
              setNotice(`Restored “${eventName(event)}”.`, screen);
              focusHeading();
            },
          }))]}
          onEmpty={() => {
            events.actions.emptyDeleted();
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
            onRaise={(id, change) => {
              const top = Math.max(0, ...open.map((n) => n.z));
              const note = open.find((n) => n.id === id)!;
              const covered = note.z < top || open.some((n) => n.id !== id && n.z === top);
              if (!change && !covered) return;
              actions.update(id, { ...change, ...(covered && { z: top + 1 }) });
            }}
          />
          {open.length === 0 && <p className="board__empty">Double-click anywhere to stick a note here.</p>}
        </div>
      ) : view === 'calendar' ? (
        <Calendar
          todos={open}
          events={allEvents}
          today={today}
          now={now}
          taskProps={taskProps}
          onAdd={addOn}
          onMove={replan}
          onAddEvent={(day) => setEditing({ event: null, day })}
          onOpenEvent={openEvent}
          onMoveEvent={moveEvent}
          goTo={goTo}
        />
      ) : (
        <TaskList
          todos={listed}
          field={addField}
          newTask={!narrow && newTask}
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
            if (isBlank(todo)) actions.remove([todo.id]);
            else remove([todo], `“${todoName(todo)}”`);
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
