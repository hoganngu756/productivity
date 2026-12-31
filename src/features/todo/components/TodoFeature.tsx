import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { BackLink } from '../../../components/BackLink';
import { DeletedList } from '../../../components/DeletedList';
import { Menu } from '../../../components/Menu';
import { NameDialog } from '../../../components/NameDialog';
import { Notice } from '../../../components/Notice';
import { SaveAlert } from '../../../components/SaveAlert';
import { Segmented } from '../../../components/Segmented';
import { useBackup } from '../../../components/useBackup';
import { dayStamp } from '../../../lib/backup';
import { whenShown } from '../../../lib/jump';
import { useNotice } from '../../../lib/useNotice';
import { useNow } from '../../../lib/useNow';
import { useScreens } from '../../../lib/useScreens';
import { useShortcuts } from '../../../lib/useShortcuts';
import { EventRow, EventWindow, ONCE, SeriesDialog, eventName, happensOn, nextDay, repeatsLabel, timeToShow, upcoming, useOpenEvent, type CalendarEvent, type EventFields, type EventsState } from '../../events';
import { FeedEventWindow } from '../../connectedCalendars';
import { useAttachments } from '../hooks/useAttachments';
import { useCopies, type Item } from '../hooks/useCopies';
import { useFound } from '../hooks/useFound';
import { useHeld } from '../hooks/useHeld';
import { useHistory, type Step } from '../hooks/useHistory';
import { DELETED_HREF, useOnDeleted } from '../hooks/useOnDeleted';
import { fieldOf, inWindow } from '../../../lib/keys';
import { isLive } from '../../../lib/trash';
import { isQuietFocus } from '../../../lib/quietFocus';
import { useMedia } from '../../../lib/useMedia';
import type { NotePlace, TodosState } from '../hooks/useTodos';
import { deletedWith, FIRST_BOARD, homeOf, larger, smaller, type Board as TaskBoard } from '../logic/board';
import type { Change } from '../logic/history';
import { linkedTo, linksOn } from '../logic/links';
import { cutMarks } from '../logic/marks';
import { firstOn, repeatLabel, type Repeat } from '../../../lib/repeat';
import { byDate, copyOf, dayName, doneTodos, dueLabel, isBlank, openTodos, todoName, type Color, type Todo, type TodoSort } from '../logic/todo';
import { Board, type BoardHandle } from './Board';
import { BoardOrderDialog } from './BoardOrderDialog';
import { BoardPicker } from './BoardPicker';
import { Calendar, type GoTo } from './Calendar';
import { ConnectDialog } from './ConnectDialog';
import { GroupBar } from './GroupBar';
import { MoveDialog } from './MoveDialog';
import { RepeatDialog } from './RepeatDialog';
import { TaskLine } from './TaskLine';
import { TaskList } from './TaskList';
import { checkOf, type TaskProps } from './TaskParts';
import { ZoomControl } from './ZoomControl';

export type TodoView = 'board' | 'list' | 'calendar';
export interface TodoViewStore {
  initial: TodoView;
  save: (view: TodoView) => void;
  /** The id of the board that was open. */
  board?: string | null;
  saveBoard?: (id: string) => void;
  /** Whether the list and the calendar show all boards, instead of the one that is open. */
  all?: boolean;
  saveAll?: (all: boolean) => void;
  /** How wide each board was when its notes were last put in their places, by its id. */
  widths?: Record<string, number>;
  saveWidths?: (widths: Record<string, number>) => void;
  /** How large each board is shown, by its id. 1 unless given. */
  zooms?: Record<string, number>;
  saveZooms?: (zooms: Record<string, number>) => void;
  /** Of the list. */
  sort?: TodoSort;
  saveSort?: (sort: TodoSort) => void;
  /** The color picked last. */
  color?: Color | null;
  saveColor?: (color: Color) => void;
  /** What was typed in the list's field for a new task, and not added yet. */
  draft?: string;
  saveDraft?: (draft: string) => void;
}
const VIEWS = [
  { value: 'board', label: 'Board', key: 'B' },
  { value: 'list', label: 'List', key: 'L' },
  { value: 'calendar', label: 'Calendar', key: 'C' },
] as const;

const TIDIED = 'Tidied up.';
const REFITTED = 'The board now keeps this layout.';
const finishedText = (todo: Todo) => `Finished “${todoName(todo)}”.`;

const NO_EVENTS: CalendarEvent[] = [];

interface Props {
  data: TodosState;
  events: EventsState;
  /** From connected calendars: only to look at. */
  feedEvents?: CalendarEvent[];
  view: TodoViewStore;
  /** Opens the list of all keys. */
  onShowKeys?: () => void;
}

/** The tasks, as sticky notes on a board, as a list or on a calendar, which has the events too. */
export function TodoFeature({ data: source, events: eventSource, feedEvents = NO_EVENTS, view: stored, onShowKeys }: Props) {
  const history = useHistory(source, eventSource);
  const data = { ...source, actions: history.todos };
  const events = { ...eventSource, actions: history.events };
  const { todos, deleted, boards, deletedBoards, actions, saveFailed, retrySave } = data;
  const [view, setView] = useState(stored.initial);
  const [sort, setSort] = useState<TodoSort>(stored.sort ?? 'mine');
  const [picked, setPicked] = useState(stored.color ?? null);
  const [draft, setDraft] = useState(stored.draft ?? '');
  const addField = useRef<HTMLInputElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  const touch = useMedia('(hover: none)');
  /** The zoom takes the place of a button on the board. */
  const tight = useMedia('(max-width: 1000px)') || narrow;
  const [boardId, setBoardId] = useState(stored.board ?? null);
  /** The one that is open. Another tab may have deleted it. */
  const here = homeOf({ boardId: boardId ?? FIRST_BOARD.id }, boards);
  const [all, setAll] = useState(stored.all ?? true);
  /** On the board there is only room for one: each has its own layout. */
  const showsAll = all && view !== 'board' && boards.length > 1;
  /** The one picked for a new task on the calendar. The next ones start there too, until you open a board. */
  const [addTo, setAddTo] = useState<string | null>(null);
  /** Where new tasks go. */
  const target = (showsAll && boards.find((b) => b.id === addTo)) || here;
  /** The one just added on the calendar, until you leave it. */
  const [adding, setAdding] = useState<string | null>(null);
  const [widths, setWidths] = useState(stored.widths ?? {});
  const arranged = widths[here.id] ?? null;
  const [zooms, setZooms] = useState(stored.zooms ?? {});
  const zoomTo = (zoom: number) => {
    const next = { ...zooms, [here.id]: zoom };
    setZooms(next);
    stored.saveZooms?.(next);
  };
  /** The ids of the notes selected on the board. */
  const [grouped, setGrouped] = useState<string[]>([]);
  const [showDone, setShowDone] = useState(false);
  const onDeleted = useOnDeleted();
  const screen = onDeleted ? 'deleted' : null;
  const root = useScreens(screen);
  const [notice, setNotice] = useNotice(screen);
  const board = useRef<BoardHandle | null>(null);
  const now = Math.max(useNow(), Date.now());
  const today = dayStamp(now);
  const found = useFound();
  const rowOf = (id: string) =>
    [...(root.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])].find((el) => el.dataset.id === id);
  const scrollToTask = (id: string) => rowOf(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  /** After something was undone or done again: goes to the board where that shows. */
  const reveal = (changes: readonly Change[]) => {
    const isBack = (c: Change) => c.after !== undefined && isLive(c.after);
    const board = changes.find((c) => c.list === 'boards' && isBack(c) && !(c.before && isLive(c.before)));
    if (board) return pickBoard(board.id);
    if (view === 'calendar') {
      const series: CalendarEvent[] = [];
      const days = changes.flatMap((c) => {
        const item = isBack(c) ? c.after : c.before;
        if (item && 'day' in item && item.repeat) {
          // Those that were left out or came back. Otherwise it's about all of them.
          const [before, after] = [c.before, c.after].map((e) => (e && 'skipped' in e && e.skipped) || []);
          const differ = [...before.filter((day) => !after.includes(day)), ...after.filter((day) => !before.includes(day))];
          if (differ.length === 0) series.push(item);
          return differ.length > 0 ? differ : [timeToShow(item, now).day];
        }
        const day = item && ('day' in item ? item.day : 'due' in item ? item.due : null);
        return day ? [day] : [];
      });
      if (days.length > 0) setGoTo({ day: days[0], unlessShown: (day) => days.includes(day) || series.some((e) => happensOn(e, day)) });
    }
    const task = changes.find((c) => c.list === 'todos' && isBack(c) && !isBlank(c.after as Todo));
    if (!task) return;
    if (!showsAll) {
      const { id } = homeOf(task.after as Todo, source.latestBoards());
      if (id !== here.id) pickBoard(id);
    }
    // With several, such as after tidying up, you see what happened.
    if (changes.filter((c) => c.list === 'todos').length > 1) return;
    requestAnimationFrame(() => scrollToTask(task.id));
  };
  /** Says what the last action did, with a way to undo that. */
  const sayDone = (text: string, also?: Step['also']) => {
    const step = history.last();
    // It may have made room first, which comes with something to undo too.
    if (step) Object.assign(step, { text, also: also ?? step.also });
    setNotice(text, screen, () => {
      const undone = step && history.undo(step);
      if (undone) reveal(undone.changes);
    });
  };
  const { exportBackup } = useBackup((text) => setNotice(text, screen));

  /** Undoing it would move notes you don't see. */
  const dropLayoutNotice = () => {
    if (notice?.text === TIDIED || notice?.text === REFITTED) setNotice('');
  };
  const show = (next: TodoView) => {
    setView(next);
    setGrouped([]);
    dropLayoutNotice();
    stored.save(next);
  };
  const openBoard = (id: string) => {
    setBoardId(id);
    setGrouped([]);
    setAddTo(null);
    dropLayoutNotice();
    stored.saveBoard?.(id);
  };
  const showAll = (next: boolean) => {
    setAll(next);
    stored.saveAll?.(next);
  };
  /** In every view. */
  const pickBoard = (id: string) => {
    openBoard(id);
    showAll(false);
  };
  const foundTask = todos.find((t) => t.id === found);
  useLayoutEffect(() => {
    if (foundTask && !showsAll) openBoard(homeOf(foundTask, boards).id);
    // Only when it is opened.
  }, [found]);

  /** What gets the focus once `gone` are, of which `row` is one. */
  const nextTo = (row: HTMLElement, gone: readonly string[]) => {
    const rows = ([...row.parentElement!.children] as HTMLElement[]).filter((el) => el.dataset.id);
    const stays = (el: HTMLElement) => !gone.includes(el.dataset.id!);
    const at = rows.indexOf(row);
    const next = rows.slice(at).find(stays) ?? rows.slice(0, at).reverse().find(stays);
    return checkOf(next) ?? root.current?.querySelector('h1');
  };
  /** `gone` are about to go: gives the focus, if one of them has it, to the next one. */
  const focusAfter = (gone: readonly string[]) => {
    const row = document.activeElement?.closest<HTMLElement>('[data-id]');
    if (row && root.current?.contains(row) && gone.includes(row.dataset.id!)) nextTo(row, gone)?.focus({ preventScroll: true });
  };
  const held = useHeld((ids) => focusAfter(ids.filter((id) => todos.find((t) => t.id === id)?.doneAt != null)));
  /** Where a finished one still shows, the next one waits until it's gone. */
  const waiting = todos.filter((t) => held.ids.includes(t.id) && t.doneAt !== null).map((t) => t.nextId);
  const shows = (t: Todo) => showsAll || homeOf(t, boards).id === here.id;
  const open = openTodos(todos, held.ids).filter((t) => !waiting.includes(t.id) && shows(t));
  const group = view === 'board' && !narrow ? open.filter((t) => grouped.includes(t.id) && t.doneAt === null) : [];
  const listed = sort === 'date' ? byDate(open) : open;
  const done = doneTodos(todos).filter((t) => !held.ids.includes(t.id) && shows(t));

  const overdue = new Map<string, number>();
  for (const t of todos) {
    if (t.doneAt !== null || !t.due || t.due >= today) continue;
    const { id } = homeOf(t, boards);
    overdue.set(id, (overdue.get(id) ?? 0) + 1);
  }

  /** The task to write in once it's on the page. */
  const writeIn = useRef<string | null>(null);
  /** At the start of it, instead of at the end. */
  const atStart = useRef(false);
  /** Selects something once it's on the page, unless you went on to write somewhere by then. */
  const selectSoon = (find: () => HTMLElement | null | undefined) =>
    whenShown(
      () => find() ?? undefined,
      () => {
        if (fieldOf(document.activeElement)) return;
        const el = find()!;
        (el.closest('[data-id]') ?? el).scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        el.focus({ preventScroll: true });
      },
    );
  useLayoutEffect(() => {
    const text = writeIn.current && rowOf(writeIn.current)?.querySelector('textarea');
    if (!text) return;
    writeIn.current = null;
    const at = atStart.current ? 0 : text.value.length;
    atStart.current = false;
    text.focus({ preventScroll: true });
    text.setSelectionRange(at, at);
    text.closest('li')!.scrollIntoView?.({ block: 'nearest' });
  });

  /** Enter in the text of a task: another one after it, which gets the text behind the cursor. */
  const addAfter = (todo: Todo, { selectionStart, selectionEnd }: HTMLTextAreaElement, due: string | null) => {
    const { id, title, marks } = todo;
    const [head, tail] = [title.slice(0, selectionStart).trimEnd(), title.slice(selectionEnd).trimStart()];
    const splits = head.trim() !== '' && tail !== '';
    if (splits) {
      // Not along with what you typed before.
      history.seal();
      actions.update(id, { title: head, marks: cutMarks(marks, 0, head.length) });
      history.joinRest();
    }
    const rest = splits && { title: tail, due: todo.due, marks: cutMarks(marks, title.length - tail.length, title.length) };
    const added = actions.addAfter(id, showsAll ? null : here.id, { due, ...rest });
    writeIn.current = added.id;
    atStart.current = splits;
    return added.id;
  };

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
    if (e.target instanceof HTMLTextAreaElement) history.seal();
    const empty = emptyRow(e.target);
    const to = e.relatedTarget as Element | null;
    const row = e.target.closest<HTMLElement>('[data-id]');
    if (row?.dataset.id === adding && !row?.contains(to) && !to?.closest('dialog') && document.activeElement !== e.target) setAdding(null);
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

  const remove = (gone: Todo[], what: string, did = 'Deleted') => {
    const ids = gone.map((t) => t.id);
    focusAfter(ids);
    actions.remove(ids);
    sayDone(`${did} ${what}.`);
  };
  /** For when the button that was pressed is gone. */
  const focusHeading = () => root.current?.querySelector('h1')?.focus({ preventScroll: true });
  /** For new tasks: the color you picked last, or else that of the newest. */
  const color = picked ?? [...open].sort((a, b) => b.createdAt - a.createdAt)[0]?.color ?? 'yellow';
  const addNote = (at: Pick<Todo, 'x' | 'y'>) => {
    writeIn.current = actions.add({ ...at, color, boardId: here.id }).id;
  };

  const addOn = (due: string | null) => {
    const { id } = actions.add({ due, color, boardId: target.id });
    writeIn.current = id;
    setAdding(id);
  };
  /** To another day of the calendar, or to none. */
  const replan = (todo: Todo, due: string | null) => {
    writeOn(todo);
    actions.update(todo.id, due ? { due } : { due, repeat: null });
    const name = `“${todoName(todo)}”`;
    sayDone(due ? `Moved ${name} to ${dayName(due)}.` : `Took the date off ${name}.`);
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
    sayDone(repeat ? `${name} now repeats ${repeatLabel(repeat)}.` : `${name} no longer repeats.`);
  };

  /** The board you're giving a name: the open one, or a new one. */
  const [naming, setNaming] = useState<'new' | 'open' | null>(null);
  const [ordering, setOrdering] = useState(false);
  const nameBoard = (name: string) => {
    setNaming(null);
    if (naming === 'open') return actions.renameBoard(here.id, name);
    pickBoard(actions.addBoard(name).id);
    if (view === 'calendar') show('board');
  };
  const removeBoard = () => {
    const { id, name } = here;
    actions.removeBoard(id);
    pickBoard(boards.find((b) => b.id !== id)!.id);
    sayDone(`Deleted “${name}” and its tasks.`);
  };
  /** The task you're choosing another board for. */
  const [moving, setMoving] = useState<string | null>(null);
  const movingTask = todos.find((t) => t.id === moving);
  const focusOn = useRef<HTMLElement | null>(null);
  useEffect(() => {
    // After the window has closed.
    focusOn.current?.focus({ preventScroll: true });
    focusOn.current = null;
  });
  const moveTo = (todo: Todo, to: TaskBoard) => {
    setMoving(null);
    const row = rowOf(todo.id);
    // With all boards it stays where it is.
    if (showsAll) focusMenu.current = todo.id;
    else if (row) focusOn.current = nextTo(row, [todo.id]) ?? null;
    // It gets a free place there.
    actions.update(todo.id, { boardId: to.id, x: null, y: null });
    sayDone(`Moved “${todoName(todo)}” to ${to.name}.`);
  };

  /** The note you're choosing others for, to connect it to. */
  const [connecting, setConnecting] = useState<string | null>(null);
  const connectingNote = open.find((t) => t.id === connecting);
  const closeConnect = () => {
    setConnecting(null);
    if (connectingNote) writeOn(connectingNote);
  };
  const bothNames = (...ids: string[]) => ids.map((id) => `“${todoName(open.find((t) => t.id === id)!)}”`).join(' and ');
  const disconnect = (a: string, b: string) => {
    actions.disconnect(a, b);
    sayDone(`Disconnected ${bothNames(a, b)}.`);
  };
  const connect = (a: string, b: string) => {
    if (linkedTo(open, a).includes(b)) return;
    actions.connect(a, b);
    sayDone(`Connected ${bothNames(a, b)}.`);
  };
  /** Gives a note strings to these, and to no others. */
  const reconnect = (todo: Todo, next: readonly string[]) => {
    const before = linkedTo(open, todo.id);
    const gone = before.filter((id) => !next.includes(id));
    const added = next.filter((id) => !before.includes(id));
    if (gone.length + added.length === 1) return gone.length ? disconnect(todo.id, gone[0]) : connect(todo.id, added[0]);
    for (const [ids, act] of [[gone, actions.disconnect], [added, actions.connect]] as const) {
      for (const id of ids) {
        act(todo.id, id);
        history.joinRest();
      }
    }
    sayDone(`Changed what “${todoName(todo)}” is connected to.`);
  };

  const attachments = useAttachments({
    data,
    say: (text, undoable) => (undoable ? sayDone(text) : setNotice(text, screen)),
    fieldsAt: (e) => ({
      color,
      boardId: target.id,
      ...(view === 'board' && root.current!.querySelector('.board')!.contains(e.target as Node) && board.current!.under(e)),
      ...(view === 'calendar' && { due: (e.target as Element).closest<HTMLElement>('[data-day]')?.dataset.day ?? null }),
    }),
    fieldsForPaste: () => {
      const page = root.current;
      if (view !== 'board' || onDeleted || !page || page.closest('[hidden]') || inWindow()) return null;
      const at = board.current!.aimed();
      // It closes when it loses the focus.
      const has = document.activeElement;
      if (has instanceof HTMLElement && has.closest('.board-add')) has.blur();
      return { ...at, color, boardId: here.id };
    },
    onPasted: ([id]) => id && whenShown(() => rowOf(id), () => scrollToTask(id)),
    onRemoved: (id) => (focusMenu.current = id),
  });

  /** The event you're changing, or the day you're adding one on. */
  const [editing, setEditing] = useState<{ event: CalendarEvent | null; day: string; first?: string } | null>(null);
  /** One that repeats, to delete with the keyboard, and what to focus after that. */
  const [removing, setRemoving] = useState<{ event: CalendarEvent; next: HTMLElement | null | undefined } | null>(null);
  const dayInView = useRef(() => today);
  const newEvent = () => setEditing({ event: null, day: view === 'calendar' ? dayInView.current() : today });
  const [goTo, setGoTo] = useState<GoTo | null>(null);
  /** The one from a connected calendar that you're looking at. */
  const [reading, setReading] = useState<CalendarEvent | null>(null);
  const allEvents = useMemo(() => [...events.events, ...feedEvents], [events.events, feedEvents]);
  const openEvent = (event: CalendarEvent) =>
    event.feed ? setReading(event) : setEditing({ event, day: event.day, first: events.latest().find((e) => e.id === event.id)?.day });
  useOpenEvent((id) => {
    const named = [...events.latest(), ...feedEvents].find((e) => e.id === id);
    if (!named) return;
    const event = timeToShow(named, now);
    setView('calendar');
    setGoTo({ day: event.day });
    openEvent(event);
  });
  /** The button of an event, on that day if it's there. */
  const eventOn = (id: string, day: string) => {
    const those = [...(root.current?.querySelectorAll<HTMLElement>('[data-event]') ?? [])].filter((el) => el.dataset.event === id);
    return those.find((el) => el.dataset.on === day) ?? those[0];
  };
  /** After what had the focus went away: gives it to this instead. */
  const keepFocus = (find: () => HTMLElement | null | undefined) =>
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) (find() ?? root.current?.querySelector('h1'))?.focus({ preventScroll: true });
    });
  /** Leaves one time out of an event that repeats. Not when nothing would be left of it. */
  const leaveOut = ({ id, day }: CalendarEvent) => {
    const all = events.latest().find((e) => e.id === id);
    if (!all?.repeat) return false;
    const skipped = [...(all.skipped ?? []), day].sort();
    if (!nextDay({ ...all, skipped }, all.day)) return false;
    events.actions.update(id, { skipped });
    return true;
  };
  /** Makes one time of an event that repeats an event by itself. */
  const changeOne = (event: CalendarEvent, { title, day, start, end, place, notes, notesDoc }: EventFields) => {
    const fields = { title, day, start, end, place, notes, notesDoc };
    let { id } = event;
    if (leaveOut(event)) {
      history.joinRest();
      ({ id } = events.actions.add(fields));
    } else events.actions.update(id, { ...fields, ...ONCE });
    setGoTo({ day });
    keepFocus(() => eventOn(id, day));
    sayDone(`${day === event.day ? 'Changed' : 'Moved'} “${eventName(fields)}” ${day === event.day ? 'on' : 'to'} ${dayName(day)}.`);
  };
  /** Changes each time of an event that repeats. A new date is still only for the one you opened. */
  const changeAll = (event: CalendarEvent, fields: EventFields, changed: Partial<EventFields>, first: string) => {
    const { day: moved, ...patch } = changed;
    const { repeat } = fields;
    if (!repeat) {
      events.actions.update(event.id, { ...patch, ...ONCE, day: fields.day });
      sayDone(`“${eventName(fields)}” no longer repeats.`);
      return;
    }
    const day = firstOn(repeat, first);
    events.actions.update(event.id, { ...patch, day });
    const all = { day, repeat, until: fields.until, skipped: event.skipped };
    const goes = moved && !happensOn(all, moved);
    if (goes) {
      history.joinRest();
      if (happensOn(all, event.day) && !leaveOut(event)) events.actions.update(event.id, { ...ONCE, day: moved });
      else events.actions.add({ ...fields, ...ONCE });
      setGoTo({ day: moved });
    }
    sayDone(`Changed all of “${eventName(fields)}”${goes ? `, and moved this one to ${dayName(moved)}` : ''}.`);
  };
  const saveEvent = (fields: EventFields, edited: Partial<EventFields>, all: boolean) => {
    const { event, first } = editing!;
    setEditing(null);
    // As it is saved, without spaces around it.
    const changed: Partial<EventFields> = Object.fromEntries(Object.keys(edited).map((key) => [key, fields[key as keyof EventFields]]));
    if (event && Object.keys(changed).length === 0) return;
    if (event && !events.latest().some((e) => e.id === event.id)) {
      // Another window deleted it meanwhile. What you wrote is kept.
      const whole = event.repeat && fields.repeat && (all || 'repeat' in changed);
      events.actions.add({ ...fields, ...(whole ? { day: firstOn(fields.repeat!, first ?? event.day), skipped: event.skipped } : event.repeat && ONCE) });
      setGoTo({ day: fields.day });
      sayDone(`“${eventName(fields)}” had been deleted, so it was added again.`);
      return;
    }
    if (event?.repeat) {
      if (!all && !('repeat' in changed)) return changeOne(event, fields);
      return changeAll(event, fields, changed, first ?? event.day);
    }
    if (event) {
      // What another window changed meanwhile stays.
      events.actions.update(event.id, changed);
      if (changed.day) setGoTo({ day: fields.day });
      keepFocus(() => eventOn(event.id, fields.day));
      return;
    }
    const added = events.actions.add(fields);
    setGoTo({ day: fields.day });
    sayDone(added.repeat ? `Added “${eventName(added)}”. It ${repeatsLabel(added)}.` : `Added “${eventName(added)}” on ${dayName(added.day)}.`);
  };
  /** Of one that repeats, only that time, unless `all`. */
  const removeEvent = (event: CalendarEvent, did = 'Deleted', all = !event.repeat) => {
    setEditing(null);
    keepFocus(() => root.current?.querySelector<HTMLElement>(view === 'calendar' ? `td[data-day="${event.day}"] .cal__day` : '.event-row button'));
    if (!all && leaveOut(event)) return sayDone(`${did} “${eventName(event)}” on ${dayName(event.day)}.`);
    events.actions.remove(event.id);
    sayDone(`${did} “${eventName(event)}”.`);
  };
  const moveEvent = (event: CalendarEvent, day: string) => {
    if (event.repeat) return changeOne(event, { ...event, day });
    events.actions.update(event.id, { day });
    keepFocus(() => eventOn(event.id, day));
    sayDone(`Moved “${eventName(event)}” to ${dayName(day)}.`);
  };

  const latestWidths = useRef(widths);
  const arrange = (width: number) => {
    if (width === latestWidths.current[here.id]) return;
    latestWidths.current = { ...latestWidths.current, [here.id]: width };
    setWidths(latestWidths.current);
    stored.saveWidths?.(latestWidths.current);
  };
  /** Moves notes on the board, with a way back to how they were. */
  const relayout = (text: string, places: NotePlace[], width?: number) => {
    actions.place(places);
    if (width) arrange(width);
    const now = latestWidths.current[here.id];
    sayDone(text, { undo: () => arranged !== null && arrange(arranged), redo: () => now && arrange(now) });
    // Such as moving the note that this makes room for.
    if (text === REFITTED) history.joinRest();
  };

  const links = view === 'board' && !narrow ? linksOn(open) : [];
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
      sayDone(text);
    },
    onRepeat: () => setRepeating(todo.id),
    board: showsAll ? homeOf(todo, boards).name : undefined,
    boardChoice:
      view === 'calendar' && todo.id === adding
        ? boards.map((b) => ({
            label: b.name,
            checked: b.id === homeOf(todo, boards).id,
            onSelect: () => {
              actions.update(todo.id, { boardId: b.id });
              setAddTo(b.id);
              writeIn.current = todo.id;
            },
          }))
        : undefined,
    onConnect: view === 'board' && !narrow && todo.doneAt === null && open.some((t) => t !== todo && !isBlank(t)) ? () => setConnecting(todo.id) : undefined,
    connected: links.flatMap(([a, b]) => (a === todo.id ? [b] : b === todo.id ? [a] : [])).map((id) => todoName(open.find((t) => t.id === id)!)),
    onMoveTo: boards.length > 1 ? () => setMoving(todo.id) : undefined,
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

  const undoOrRedo = (way: 'undo' | 'redo', field: HTMLElement | null) => {
    if (onDeleted) return false;
    if (field) {
      const id = field instanceof HTMLTextAreaElement ? field.closest<HTMLElement>('[data-id]')?.dataset.id : undefined;
      if (id === undefined && (field as HTMLInputElement).value !== '') return false;
      // What you're typing is up to the browser, which goes back word by word.
      if (id !== undefined && history.isTyping(id)) return false;
      if (way === 'undo' && emptyRow(field)) {
        field.blur();
        return true;
      }
    }
    const done = history[way]();
    if (!done) return false;
    reveal(done.changes);
    const [change, ...others] = done.changes;
    const cameBack = others.length === 0 && change && change.list !== 'boards' && change.after && isLive(change.after) && !(change.before && isLive(change.before));
    if (cameBack && !field) {
      const { id } = change;
      if (change.list === 'todos') selectSoon(() => checkOf(rowOf(id)));
      else selectSoon(() => [...(root.current?.querySelectorAll<HTMLElement>('[data-event]') ?? [])].find((el) => el.dataset.event === id));
    }
    const moved = done.changes.find((c) => c.list === 'events' && c.after && isLive(c.after));
    if (moved && !cameBack && !field) {
      const [before, after] = [moved.before, moved.after] as (CalendarEvent | undefined)[];
      const back = before?.skipped?.find((day) => !after!.skipped?.includes(day));
      keepFocus(() => eventOn(moved.id, back ?? after!.day));
    }
    const { text } = done.step;
    if (way === 'undo') setNotice(text ? `Undone: ${text}` : 'Undid the last change.', null, undefined, true);
    else setNotice(text ?? 'Did that again.', null, undefined, true);
    return true;
  };

  /** What the keys are for: the task whose checkbox, picture or menu has the focus, or the event that has it. */
  const selected = (): Item | null => {
    const el = document.activeElement;
    const page = root.current;
    if (onDeleted || !el || !page?.contains(el) || page.closest('[hidden]') || inWindow()) return null;
    if (isQuietFocus()) return null;
    const { event: eventId, on } = el.closest<HTMLElement>('[data-event]')?.dataset ?? {};
    const event = eventId && [...events.latest(), ...feedEvents].find((e) => e.id === eventId);
    if (event) return { event: event.repeat && on ? { ...event, day: on } : event };
    if (!el.matches('.task-check, .note-cover__open, .menu > button')) return null;
    const task = data.latest().find((t) => t.id === el.closest<HTMLElement>('[data-id]')?.dataset.id);
    return task && !isBlank(task) ? { task } : null;
  };
  const nameOf = (notes: readonly Todo[]) => (notes.length === 1 ? `“${todoName(notes[0])}”` : `${notes.length} notes`);
  const removeGroup = (did?: string) => {
    if (group.length === 0) return false;
    setGrouped([]);
    remove(group, nameOf(group), did);
    return true;
  };
  /** The notes selected on the board, or else the one that has the focus. */
  const selection = (): Item | null => {
    const page = root.current;
    if (group.length === 0 || onDeleted || !page || page.closest('[hidden]') || inWindow()) return selected();
    // The copies lie on each other as these do.
    const tasks = group.filter((t) => !isBlank(t)).sort((a, b) => a.z - b.z);
    return tasks.length > 0 ? { tasks: board.current!.asShown(tasks) } : null;
  };
  /** Copies of several, which undo as one. */
  const addCopies = (tasks: readonly Todo[], did: string, fieldsOf: (i: number) => Partial<Todo>) => {
    const ids = tasks.map((task, i) => {
      const { id } = actions.add({ ...copyOf(task), ...fieldsOf(i) });
      history.joinRest();
      return id;
    });
    if (view === 'board') setGrouped(ids);
    sayDone(`${did} ${nameOf(tasks)}.`);
  };
  /** False when it has to stay. */
  const take = (item: Item | null, did: string) => {
    if (!item) return false;
    if ('tasks' in item) return removeGroup(did);
    if ('task' in item) {
      remove([item.task], `“${todoName(item.task)}”`, did);
      return true;
    }
    if (item.event.feed) {
      setNotice(`“${eventName(item.event)}” is from a connected calendar, so it can only be deleted there.`, screen, undefined, true);
      return false;
    }
    const el = document.activeElement!;
    const those = [...(el.closest('ul')?.querySelectorAll<HTMLElement>('[data-event]') ?? [])];
    const at = those.indexOf(el as HTMLElement);
    const next = those[at + 1] ?? those[at - 1] ?? el.closest('td')?.querySelector<HTMLElement>('.cal__day') ?? root.current?.querySelector('h1');
    // One you cut is for somewhere else, so it's only about that one.
    if (item.event.repeat && did !== 'Cut') {
      setRemoving({ event: item.event, next });
      return true;
    }
    next?.focus({ preventScroll: true });
    removeEvent(item.event, did);
    return true;
  };
  const addCopy = ({ title, start, end, place, notes, notesDoc }: CalendarEvent, day: string, did: string) => {
    const added = events.actions.add({ title, day, start, end, place, notes, notesDoc: notesDoc ?? null });
    setGoTo({ day });
    sayDone(`${did} “${eventName(added)}”.`);
  };
  const duplicate = () => {
    const item = selection();
    if (!item) return false;
    if ('tasks' in item) {
      const places = board.current!.together(item.tasks, 'beside');
      return addCopies(item.tasks, 'Duplicated', (i) => ({ ...places[i], boardId: here.id }));
    }
    if ('event' in item) return addCopy(item.event, item.event.day, 'Duplicated');
    const { task } = item;
    const place = view === 'board' && task.doneAt === null ? board.current!.beside(task.id) : {};
    const { id } = actions.addAfter(task.id, showsAll ? null : here.id, { ...copyOf(task), ...place });
    selectSoon(() => checkOf(rowOf(id)));
    sayDone(`Duplicated “${todoName(task)}”.`);
  };
  useCopies({
    selected: selection,
    textOf: (item) => ('tasks' in item ? item.tasks.map((t) => t.title.trim() || todoName(t)).join('\n') : 'task' in item ? item.task.title.trim() || todoName(item.task) : eventName(item.event)),
    onCut: (item) => take(item, 'Cut'),
    onPaste: (item) => {
      const page = root.current;
      if (onDeleted || !page || page.closest('[hidden]') || inWindow()) return false;
      const has = document.activeElement;
      const day = view === 'calendar' ? has?.closest<HTMLElement>('[data-day]')?.dataset.day : undefined;
      const place = view === 'board' && 'task' in item ? board.current!.aimed() : {};
      // It closes when it loses the focus.
      if (has instanceof HTMLElement && has.closest('[role="menu"]')) has.blur();
      if ('event' in item) {
        addCopy(item.event, day ?? item.event.day, 'Pasted');
        return true;
      }
      const boardId = view === 'board' ? here.id : target.id;
      if ('tasks' in item) {
        const places = view === 'board' ? board.current!.together(item.tasks, 'aimed') : [];
        addCopies(item.tasks, 'Pasted', (i) => ({ ...places[i], boardId, ...(day && { due: day }) }));
        return true;
      }
      const { id, due } = actions.add({ ...copyOf(item.task), ...place, boardId, ...(day && { due: day }) });
      // It may be in another month.
      if (view === 'calendar' && due) setGoTo({ day: due });
      selectSoon(() => checkOf(rowOf(id)));
      sayDone(`Pasted “${todoName(item.task)}”.`);
      return true;
    },
  });
  /** To write in the selected task. Everything else does its own thing at Enter. */
  const write = () => {
    const el = document.activeElement;
    const text = el?.matches('.task-check') && el.closest('[data-id]')?.querySelector('textarea');
    if (!text) return false;
    text.focus({ preventScroll: true });
    text.setSelectionRange(text.value.length, text.value.length);
  };
  const zoom = zooms[here.id] ?? 1;
  const zoomKey = (to: number | undefined) => (view === 'board' && !narrow ? () => to !== undefined && zoomTo(to) : undefined);
  useShortcuts({
    root,
    onUndo: undoOrRedo,
    keys: onDeleted
      ? {}
      : {
          n: () => (view === 'board' ? addNote(board.current!.free()) : view === 'list' ? addField.current?.focus() : addOn(null)),
          e: newEvent,
          b: () => show('board'),
          l: () => show('list'),
          c: () => show('calendar'),
          '-': zoomKey(smaller(zoom)),
          '+': zoomKey(larger(zoom)),
          // The same key, without Shift.
          '=': zoomKey(larger(zoom)),
          '0': zoomKey(1),
          delete: () => removeGroup() || take(selected(), 'Deleted'),
          backspace: () => removeGroup() || take(selected(), 'Deleted'),
          enter: write,
          escape: () => {
            if (group.length > 0) return setGrouped([]);
            if (!selected()) return false;
            (document.activeElement as HTMLElement).blur();
          },
        },
    modKeys: {
      d: duplicate,
      a: () => {
        if (onDeleted || view !== 'board' || narrow || open.length === 0) return false;
        setGrouped(open.map((t) => t.id));
      },
    },
  });

  const newTask = (
    <button type="button" className="button button--primary" title="New task (N)" onClick={() => addField.current?.focus()}>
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
          <BoardPicker
            boards={boards}
            current={showsAll ? null : here}
            overdue={overdue}
            onPick={(board) => pickBoard(board.id)}
            onPickAll={view === 'board' ? undefined : () => showAll(true)}
            onAdd={() => setNaming('new')}
            onRename={() => setNaming('open')}
            onReorder={() => setOrdering(true)}
            onDelete={removeBoard}
          />
          <Segmented label="Show as" options={VIEWS} value={view} onChange={show} />
          <div className="page-head__actions todos__actions">
            {view === 'board' && (
              <>
                {!narrow && <ZoomControl zoom={zoom} onZoom={zoomTo} />}
                <button
                  type="button"
                  className="button todos__tidy"
                  disabled={open.length === 0}
                  onClick={() => relayout(TIDIED, board.current!.tidied())}
                >
                  Tidy up
                </button>
                {!tight && (
                  <button type="button" className="button" title="New event (E)" onClick={newEvent}>
                    New event
                  </button>
                )}
                <button type="button" className="button button--primary" title="New note (N)" onClick={() => addNote(board.current!.free())}>
                  New note
                </button>
              </>
            )}
            {/* In a wider window it is beside the list, which is far from here. */}
            {view === 'list' && narrow && newTask}
            {view === 'calendar' && (
              <>
                {!narrow && (
                  <button type="button" className="button" title="New task (N)" onClick={() => addOn(null)}>
                    New task
                  </button>
                )}
                <button type="button" className="button button--primary" title="New event (E)" onClick={newEvent}>
                  New event
                </button>
              </>
            )}
            <Menu
              label="To-do options"
              items={[
                // Beside the others, they would leave no room for the name of the board.
                ...(tight && view === 'board' ? [{ label: 'New event', onSelect: newEvent }] : []),
                ...(narrow && view === 'calendar' ? [{ label: 'New task', onSelect: () => addOn(null) }] : []),
                ...(narrow || !onShowKeys ? [] : [{ label: 'Keyboard shortcuts', onSelect: onShowKeys }]),
                { label: 'Recently deleted', onSelect: () => (window.location.hash = DELETED_HREF) },
              ]}
            />
          </div>
        </header>
      )}

      {/* The list would stretch it, past the edge of a phone. */}
      {view === 'board' && (
        <span className="visually-hidden" aria-live="polite">
          {group.length > 0 && !onDeleted && `${group.length} selected`}
        </span>
      )}
      {group.length > 0 && !onDeleted && (
        <GroupBar
          notes={group}
          onColor={(color) => {
            actions.recolor(group.map((t) => t.id), color);
            setPicked(color);
            stored.saveColor?.(color);
          }}
          onDelete={() => {
            removeGroup();
            focusHeading();
          }}
          onClear={() => {
            setGrouped([]);
            focusHeading();
          }}
        />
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

      {naming && (
        <NameDialog
          title={naming === 'open' ? 'Rename board' : 'New board'}
          what="board"
          all={boards}
          item={naming === 'open' ? here : undefined}
          onSubmit={nameBoard}
          onCancel={() => setNaming(null)}
        />
      )}
      {ordering && <BoardOrderDialog boards={boards} onMove={actions.moveBoard} onClose={() => setOrdering(false)} />}
      {connectingNote && (
        <ConnectDialog
          todo={connectingNote}
          others={open.filter((t) => t !== connectingNote && !isBlank(t))}
          linked={linkedTo(open, connectingNote.id)}
          onSubmit={(next) => {
            reconnect(connectingNote, next);
            closeConnect();
          }}
          onCancel={closeConnect}
        />
      )}
      {movingTask && (
        <MoveDialog boards={boards} from={homeOf(movingTask, boards)} onSubmit={(to) => moveTo(movingTask, to)} onCancel={() => setMoving(null)} />
      )}

      {editing && (
        <EventWindow
          {...editing}
          onSave={saveEvent}
          onDelete={(all) => removeEvent(editing.event!, undefined, all)}
          onClose={() => setEditing(null)}
        />
      )}

      {removing && (
        <SeriesDialog
          event={removing.event}
          action="Delete"
          onSubmit={(all) => {
            const { event, next } = removing;
            setRemoving(null);
            removeEvent(event, undefined, all);
            selectSoon(() => (next?.isConnected ? next : root.current?.querySelector('h1')));
          }}
          onCancel={() => setRemoving(null)}
        />
      )}

      {reading?.feed && <FeedEventWindow event={{ ...reading, feed: reading.feed }} onClose={() => setReading(null)} />}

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
          what="Tasks, boards and events"
          rows={[...deletedBoards.map((board) => {
            const size = deleted.filter((t) => deletedWith(board, t)).length;
            return {
              item: board,
              name: board.name,
              detail: `Board with ${size === 0 ? 'no tasks' : `${size} ${size === 1 ? 'task' : 'tasks'}`}`,
              text: '',
              restore: () => {
                actions.restoreBoard(board.id);
                setNotice(`Restored “${board.name}”.`, screen);
                focusHeading();
              },
            };
          }), ...deleted.filter((t) => !deletedBoards.some((board) => deletedWith(board, t))).map((todo) => ({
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
            detail: event.repeat ? `Event that ${repeatsLabel(event)}` : `Event on ${dayName(event.day)}`,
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
            // Each has its own layout.
            key={here.id}
            id={here.id}
            todos={open}
            taskProps={taskProps}
            zoom={zoom}
            handle={board}
            arranged={arranged}
            onArrange={arrange}
            onRefit={(places, width) => relayout(REFITTED, places, width)}
            onAdd={addNote}
            onAddFile={(at) => attachments.pick(() => ({ ...board.current?.under(at), color, boardId: here.id }))}
            onAddEvent={newEvent}
            // By itself, so there is nothing to undo.
            onPlace={source.actions.place}
            group={group.map((t) => t.id)}
            onGroup={setGrouped}
            onMoveGroup={(places, byKey) => {
              const top = Math.max(0, ...open.map((n) => n.z));
              // On top, in the order they lie in.
              const pile = [...group].sort((a, b) => a.z - b.z).map((n) => n.id);
              if (byKey) history.nextIsStepOf(pile.join());
              actions.place(places.map((place) => ({ ...place, z: top + 1 + pile.indexOf(place.id) })));
            }}
            links={links}
            onConnect={connect}
            onDisconnect={disconnect}
            onRaise={(id, change, byKey) => {
              const top = Math.max(0, ...open.map((n) => n.z));
              const note = open.find((n) => n.id === id)!;
              const covered = note.z < top || open.some((n) => n.id !== id && n.z === top);
              if (!change && !covered) return;
              if (byKey) history.nextIsStepOf(`${id} ${Object.keys(change!).join()}`);
              actions.update(id, { ...change, ...(covered && { z: top + 1 }) });
              // You see that it was, so only undoing it says so.
              const step = history.last();
              if (step && change && 'width' in change) step.text = `Resized “${todoName(note)}”.`;
            }}
          />
          {open.length === 0 && <p className="board__empty">{narrow ? `Double-${touch ? 'tap' : 'click'} anywhere to stick a note here.` : touch ? 'Tap anywhere to add something, or double-tap for a note.' : 'Click anywhere to add something, or double-click for a note.'}</p>}
        </div>
      ) : view === 'calendar' ? (
        <Calendar
          todos={open}
          events={allEvents}
          today={today}
          now={now}
          taskProps={taskProps}
          onAdd={addOn}
          onAddAfter={(todo, field) => setAdding(addAfter(todo, field, todo.due))}
          onMove={replan}
          onAddEvent={(day) => setEditing({ event: null, day })}
          onOpenEvent={openEvent}
          onMoveEvent={moveEvent}
          goTo={goTo}
          dayInView={dayInView}
        />
      ) : (
        <TaskList
          key={showsAll ? 'all' : here.id}
          todos={listed}
          addTo={showsAll ? target.name : undefined}
          field={addField}
          newTask={!narrow && newTask}
          sort={sort}
          onSort={(next) => {
            setSort(next);
            stored.saveSort?.(next);
          }}
          taskProps={taskProps}
          draft={draft}
          onDraft={(next) => {
            setDraft(next);
            stored.saveDraft?.(next);
          }}
          onAdd={(title) => actions.add({ title, color, boardId: target.id })}
          onAddAll={(titles) => {
            for (const title of titles) {
              actions.add({ title, color, boardId: target.id });
              history.joinRest();
            }
            sayDone(`Added ${titles.length} tasks.`);
          }}
          // By date, it only stays there with the same one. After a late one it's for today, or it would be late too.
          onAddAfter={(todo, field) => addAfter(todo, field, sort === 'date' && todo.due ? (todo.due < today ? today : todo.due) : null)}
          onErase={(todo) => {
            const i = listed.indexOf(todo);
            writeIn.current = (listed[i - 1] ?? listed[i + 1])?.id ?? null;
            if (isBlank(todo)) actions.remove([todo.id]);
            else remove([todo], `“${todoName(todo)}”`);
          }}
          onMove={(from, to) => actions.move(showsAll ? null : here.id, from, to)}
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
