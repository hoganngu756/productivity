import { useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type MutableRefObject, type RefObject } from 'react';
import { Menu } from '../../../components/Menu';
import { withMod } from '../../../lib/keys';
import { useMedia } from '../../../lib/useMedia';
import { useShortcuts } from '../../../lib/useShortcuts';
import { ComingUp, EventItem, eventsOn, isOver, upcoming, type CalendarEvent } from '../../events';
import { addDays, dayName, isDay, monthDays, monthName, monthOf, stepMonth, weekdayName, type Todo } from '../logic/todo';
import { TaskFiles } from './Attachments';
import { TaskCheck, TaskDue, TaskMenu, TaskRepeat, TaskText, taskState, type TaskProps } from './TaskParts';

const ARROWS: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** How many events and tasks a day shows, unless it is opened. One more than that shows too: "+1 more" would take its place. */
const SHOWN = 3;

/** A day to go to. After an undo, only if none of the days it was about shows. */
export interface GoTo {
  day: string;
  unlessShown?: (day: string) => boolean;
}

interface Props {
  /** In the order of the list. */
  todos: Todo[];
  events: CalendarEvent[];
  today: string;
  now: number;
  taskProps: (todo: Todo) => TaskProps;
  onAdd: (due: string | null) => void;
  /** Another one on the same day, for Enter. */
  onAddAfter: (todo: Todo, field: HTMLTextAreaElement) => void;
  onMove: (todo: Todo, due: string | null) => void;
  onAddEvent: (day: string) => void;
  onOpenEvent: (event: CalendarEvent) => void;
  onMoveEvent: (event: CalendarEvent, day: string) => void;
  /** A day to show, each time this changes. */
  goTo: GoTo | null;
  /** Tells which day a new event is probably for. */
  dayInView: MutableRefObject<() => string>;
}

type Dragged = { todo: Todo } | { event: CalendarEvent };
const dayOf = (dragged: Dragged) => ('todo' in dragged ? dragged.todo.due : dragged.event.day);

/** The events and tasks on their days, a month at a time. Tasks without a date are beside it. */
export function Calendar({ todos, events, today, now, taskProps, onAdd, onAddAfter, onMove, onAddEvent, onOpenEvent, onMoveEvent, goTo, dayInView }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const small = useMedia('(max-width: 640px)');
  /** Its days have less room, as the "..." buttons always show. The same as in global.css. */
  const tablet = useMedia('(hover: none) and (max-width: 1200px)');
  const narrow = small || tablet;
  const [month, setMonth] = useState(monthOf(today));
  /** Where the arrow keys are. On a phone, also the day whose tasks are listed. */
  const [picked, setPicked] = useState(today);
  const [dragged, setDragged] = useState<Dragged | null>(null);
  /** The day under the dragged task, or "none" for the list without dates. */
  const [over, setOver] = useState<string | null>(null);
  /** The full day that shows all it has. */
  const [opened, setOpened] = useState<string | null>(null);
  const days = monthDays(month);
  const on = (day: string) => todos.filter((t) => t.due === day);
  const undated = todos.filter((t) => t.due === null);
  const isMissed = (t: Todo) => t.due !== null && t.due < today && t.doneAt === null;
  const missed = todos.filter((t) => isMissed(t) && !days.includes(t.due!));
  const show = (next: string) => {
    setMonth(next);
    setPicked(next === monthOf(today) ? today : `${next}-01`);
  };

  // What you add or move to a full day doesn't end up among what it hides.
  const places = [
    ...todos.flatMap(({ id, due }) => (due ? [`${due} ${id}`] : [])),
    ...events.flatMap(({ id, day, feed }) => (feed ? [] : [`${day} ${id}`])),
  ];
  const [knownPlaces, setKnownPlaces] = useState(places);
  if (places.join() !== knownPlaces.join()) {
    setKnownPlaces(places);
    const came = places.filter((place) => !knownPlaces.includes(place));
    // With several, such as those of another board, it's not about one day.
    if (came.length === 1) setOpened(came[0].split(' ')[0]);
  }

  const found = todos.find((t) => taskProps(t).found);
  const foundId = found?.id;
  useLayoutEffect(() => {
    if (!found?.due) return;
    setMonth(monthOf(found.due));
    setPicked(found.due);
    setOpened(found.due);
    // Only when it is opened, not when its date changes.
  }, [foundId]);

  useLayoutEffect(() => {
    if (!goTo) return;
    const seen = goTo.unlessShown && days.find(goTo.unlessShown);
    if (!seen) setMonth(monthOf(goTo.day));
    setPicked(seen ?? goTo.day);
    setOpened(seen ?? goTo.day);
  }, [goTo]);

  /** What to focus once it's where it goes: a day, or a task that moved. */
  const focusNext = useRef<{ day: string } | { task: string } | null>(null);
  useLayoutEffect(() => {
    const next = focusNext.current;
    if (!next) return;
    focusNext.current = null;
    const find = (selector: string, matches: (el: HTMLElement) => boolean) =>
      [...root.current!.querySelectorAll<HTMLElement>(selector)].find(matches);
    if ('day' in next) return find('td', (el) => el.dataset.day === next.day)?.querySelector('button')?.focus();
    const row = find('li[data-id]', (el) => el.dataset.id === next.task);
    // It may have gone to a day that isn't shown.
    (row?.querySelector<HTMLElement>('.menu > button') ?? root.current!.querySelector('h2'))?.focus({ preventScroll: true });
  });

  /** The day that it goes along with: at midnight, to the next one. After the above, which would look for that day too early. */
  const followed = useRef(today);
  useLayoutEffect(() => {
    const before = followed.current;
    if (before === today) return;
    const active = document.activeElement;
    const isHere = root.current!.contains(active);
    // It waits until you're done writing, or with a menu.
    if (isHere && (active instanceof HTMLTextAreaElement || root.current!.querySelector('[role="menu"]'))) return;
    followed.current = today;
    // Not when you went to another month, or on a phone picked another day.
    if (month !== monthOf(before) || (narrow && picked !== before)) return;
    if (month === monthOf(today) && picked !== before) return;
    if (isHere && active!.closest('td')) focusNext.current = { day: today };
    setMonth(monthOf(today));
    setPicked(today);
  });

  const onArrow = (e: KeyboardEvent, day: string) => {
    const step = ARROWS[e.key];
    if (!step || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const next = addDays(day, step);
    focusNext.current = { day: next };
    setPicked(next);
    if (!days.includes(next)) setMonth(monthOf(next));
  };

  const buttonOf = (day: string) => root.current!.querySelector<HTMLElement>(`td[data-day="${day}"] button`);
  const goToDay = (day: string) => {
    setPicked(day);
    // Without a change, nothing would come after it.
    if (monthOf(day) === month) return buttonOf(day)?.focus();
    focusNext.current = { day };
    setMonth(monthOf(day));
  };
  const stepBy = (months: number) => {
    const next = stepMonth(month, months);
    const from = document.activeElement?.closest<HTMLElement>('td[data-day]')?.dataset.day;
    if (!from || !root.current!.contains(document.activeElement)) return show(next);
    // The same day there, or the last one where it's shorter.
    const day = `${next}-${from.slice(8)}`;
    goToDay(isDay(day) ? day : addDays(`${stepMonth(next, 1)}-01`, -1));
  };
  useShortcuts({ root, keys: { t: () => goToDay(today), pageup: () => stepBy(-1), pagedown: () => stepBy(1) } });

  /** A click that ends writing somewhere doesn't also start a new task. */
  const wasWriting = useRef(false);
  /** Nor does one that closes a menu. */
  const wasInMenu = useRef(false);

  /** Events always have a date. */
  const takes = (due: string | null) => dragged !== null && (due !== null || 'todo' in dragged);
  const dropProps = (key: string, due: string | null) => ({
    'data-over': (over === key && dragged && takes(due) && dayOf(dragged) !== due) || undefined,
    onDragOver: (e: DragEvent) => {
      if (!takes(due)) return;
      e.preventDefault();
      if (over !== key) setOver(key);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (e: DragEvent) => {
      if (!dragged || !takes(due)) return;
      e.preventDefault();
      if (dayOf(dragged) !== due) {
        if ('todo' in dragged) onMove(dragged.todo, due);
        else onMoveEvent(dragged.event, due!);
      }
      setDragged(null);
      setOver(null);
    },
  });

  const list = (label: string, tasks: Todo[], { dates = false, inMonth = false } = {}) =>
    tasks.length > 0 && (
      <ul className="cal-tasks" aria-label={label}>
        {tasks.map((todo) => {
          const props = taskProps(todo);
          return (
            <CalendarTask
              key={todo.id}
              {...props}
              dates={dates}
              inMonth={inMonth}
              overdue={isMissed(todo)}
              fixed={narrow}
              // Not among the overdue ones: it would be late right away.
              onAddAfter={dates ? undefined : (field) => onAddAfter(todo, field)}
              dragging={!!dragged && 'todo' in dragged && dragged.todo.id === todo.id}
              onDrag={(drag) => {
                setDragged(drag ? { todo } : null);
                setOver(null);
              }}
              onChange={(patch) => {
                if (patch.due === undefined) return props.onChange(patch);
                if (patch.due === todo.due) return;
                focusNext.current = { task: todo.id };
                onMove(todo, patch.due);
              }}
            />
          );
        })}
      </ul>
    );

  const eventList = (day: string, limit?: number) => {
    const those = eventsOn(events, day).slice(0, limit);
    return (
      those.length > 0 && (
        <ul className="cal-tasks" aria-label={`Events on ${dayName(day)}`}>
          {those.map((event) => (
            <EventItem
              key={event.id}
              event={event}
              over={isOver(event, now)}
              fixed={narrow}
              dragging={!!dragged && 'event' in dragged && dragged.event.id === event.id && dragged.event.day === day}
              onDrag={(drag) => {
                setDragged(drag ? { event } : null);
                setOver(null);
              }}
              onOpen={() => onOpenEvent(event)}
            />
          ))}
        </ul>
      )
    );
  };

  const focusable = days.includes(picked) ? picked : `${month}-01`;
  dayInView.current = () => {
    const active = document.activeElement?.closest<HTMLElement>('td[data-day]');
    if (active && root.current?.contains(active)) return active.dataset.day!;
    if (narrow) return focusable;
    return month === monthOf(today) ? today : `${month}-01`;
  };
  const dayButton = (day: string) => ({
    tabIndex: day === focusable ? 0 : -1,
    'aria-current': day === today ? ('date' as const) : undefined,
    onKeyDown: (e: KeyboardEvent) => onArrow(e, day),
  });
  return (
    <div
      ref={root}
      className="cal"
      onPointerDownCapture={() => {
        wasWriting.current = root.current!.contains(document.activeElement) && document.activeElement instanceof HTMLTextAreaElement;
        wasInMenu.current = root.current!.querySelector('[role="menu"]') !== null;
      }}
    >
      <div className="cal__month">
        <div className="cal__bar">
          <h2 tabIndex={-1} aria-live="polite">
            {monthName(month)}
          </h2>
          <button type="button" className="button" title="Today (T)" onClick={() => show(monthOf(today))}>
            Today
          </button>
          <Step label="Previous month" keys="Page Up" path="M10 3 5 8l5 5" onClick={() => show(stepMonth(month, -1))} />
          <Step label="Next month" keys="Page Down" path="m6 3 5 5-5 5" onClick={() => show(stepMonth(month, 1))} />
        </div>
        <table className="cal__grid" aria-label={monthName(month)}>
          <thead>
            <tr>
              {days.slice(0, 7).map((day) => (
                <th key={day} scope="col" abbr={weekdayName(day, 'long')}>
                  {weekdayName(day, 'short')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: days.length / 7 }, (_, week) => (
              <tr key={days[week * 7]}>
                {days.slice(week * 7, week * 7 + 7).map((day) => {
                  const tasks = on(day);
                  const happens = eventsOn(events, day);
                  const total = happens.length + tasks.length;
                  const full = total > SHOWN + 1;
                  const limit = full && opened !== day ? SHOWN : total;
                  const late = tasks.filter(isMissed).length;
                  const counted = (n: number, what: string) => (n === 0 ? '' : `, ${n} ${what}${n === 1 ? '' : 's'}`);
                  return (
                    <td
                      key={day}
                      data-day={day}
                      data-outside={monthOf(day) !== month || undefined}
                      data-today={day === today || undefined}
                      data-picked={(narrow && day === focusable) || undefined}
                      {...dropProps(day, day)}
                      onClick={(e) => {
                        if (narrow || (e.target as HTMLElement).closest('li, button, [role="menu"]') || wasWriting.current || wasInMenu.current) return;
                        // Counted as one with the mouse, so that the menu doesn't choose an item yet.
                        const click = new MouseEvent('click', { bubbles: true, detail: 1 });
                        e.currentTarget.querySelector('.cal__day')!.dispatchEvent(click);
                      }}
                    >
                      {narrow ? (
                        <button
                          type="button"
                          className="cal__day"
                          aria-label={`${dayName(day)}${counted(happens.length, 'event')}${counted(tasks.length, 'task')}${late ? `, ${late} overdue` : ''}`}
                          aria-pressed={day === focusable}
                          onClick={() => setPicked(day)}
                          {...dayButton(day)}
                        >
                          <span>{Number(day.slice(8))}</span>
                          <span className="cal__dots" aria-hidden="true">
                            {[...happens, ...tasks].slice(0, 3).map((item) => (
                              <i key={item.id} data-overdue={(!('day' in item) && isMissed(item)) || undefined} />
                            ))}
                          </span>
                        </button>
                      ) : (
                        <Menu
                          label={`Add on ${dayName(day)}`}
                          icon={<span>{Number(day.slice(8))}</span>}
                          buttonClass="cal__day"
                          floating
                          fromStart
                          buttonProps={{ ...dayButton(day), title: 'Add an event or task', onFocus: () => setPicked(day) }}
                          items={[
                            { label: 'New event', onSelect: () => onAddEvent(day) },
                            { label: 'New task', onSelect: () => onAdd(day) },
                          ]}
                        />
                      )}
                      {!narrow && eventList(day, limit)}
                      {!narrow && list(dayName(day), tasks.slice(0, Math.max(0, limit - happens.length)), { inMonth: true })}
                      {!narrow && full && (
                        <button
                          type="button"
                          className="link-button cal__more"
                          aria-expanded={limit === total}
                          aria-label={limit === total ? `Show less of ${dayName(day)}` : `${total - limit} more on ${dayName(day)}`}
                          onClick={() => setOpened(limit === total ? null : day)}
                        >
                          {limit === total ? 'Show less' : `+${total - limit} more`}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="cal__side">
        {narrow && (
          <section aria-label={dayName(focusable)}>
            <h3>{dayName(focusable)}</h3>
            {eventList(focusable)}
            {list(dayName(focusable), on(focusable))}
            <button type="button" className="link-button" aria-label={`Add an event on ${dayName(focusable)}`} onClick={() => onAddEvent(focusable)}>
              Add an event
            </button>
            <button type="button" className="link-button" aria-label={`Add a task on ${dayName(focusable)}`} onClick={() => onAdd(focusable)}>
              Add a task
            </button>
          </section>
        )}
        <ComingUp events={upcoming(events, now)} today={today} onOpen={onOpenEvent} />
        {missed.length > 0 && (
          <section aria-label="Overdue">
            <h3>Overdue</h3>
            {list('Overdue', missed, { dates: true })}
          </section>
        )}
        <section aria-label="No date" {...dropProps('none', null)}>
          <h3>No date</h3>
          {list('No date', undated) || <p>Tasks without a date show up here.</p>}
        </section>
      </div>
    </div>
  );
}

const Step = ({ label, keys, path, onClick }: { label: string; keys: string; path: string; onClick: () => void }) => (
  <button type="button" className="button button--icon" aria-label={label} title={`${label} (${keys})`} onClick={onClick}>
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  </button>
);

interface TaskItemProps extends TaskProps {
  /** Says its date, where that isn't clear from its place. */
  dates: boolean;
  /** In a day of the month, where there is little room. */
  inMonth: boolean;
  /** Said without the date, where its place shows that. */
  overdue: boolean;
  /** Can't be dragged. */
  fixed: boolean;
  dragging: boolean;
  onDrag: (drag: boolean) => void;
  onAddAfter?: (field: HTMLTextAreaElement) => void;
}

/** Click it to write, or drag it to another day. */
function CalendarTask({ dates, inMonth, overdue, fixed, dragging, onDrag, onAddAfter, ...task }: TaskItemProps) {
  const [writing, setWriting] = useState(false);
  const row: RefObject<HTMLLIElement> = useRef(null);
  const { className, ...state } = taskState(task);
  /** As in the list, Enter starts the next one. In an empty one, it's the end of that. */
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.shiftKey || withMod(e)) return;
    e.preventDefault();
    if (!task.todo.title.trim()) {
      const day = row.current!.closest('td')?.querySelector<HTMLElement>('.cal__day');
      if (day) day.focus({ preventScroll: true });
      else e.currentTarget.blur();
    } else if (onAddAfter) onAddAfter(e.currentTarget);
    else row.current!.querySelector<HTMLElement>('.task-check')!.focus({ preventScroll: true });
  };
  return (
    <li
      ref={row}
      {...state}
      className={`cal-task ${className}`}
      title={writing ? undefined : task.board ? `${task.todo.title} (${task.board})` : task.todo.title}
      data-dragging={dragging || undefined}
      // Text you're writing in is selected with the mouse instead.
      draggable={!fixed && !writing}
      onFocus={(e) => setWriting(e.target instanceof HTMLTextAreaElement)}
      onBlur={() => setWriting(false)}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-todo', task.todo.id);
        e.dataTransfer.effectAllowed = 'move';
        onDrag(true);
      }}
      onDragEnd={() => onDrag(false)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, input, textarea, .menu')) return;
        const text = row.current!.querySelector('textarea')!;
        text.focus({ preventScroll: true });
        text.setSelectionRange(text.value.length, text.value.length);
      }}
    >
      <TaskCheck {...task} />
      <div className="cal-task__text">
        <TaskText {...task} onKeyDown={onKeyDown} />
        {dates ? (
          <TaskDue {...task} />
        ) : (
          overdue && (
            <span className="task-due" data-overdue>
              Overdue
            </span>
          )
        )}
        {task.board &&
          (task.boardChoice ? (
            <Menu
              label={`Board of the new task, ${task.board}`}
              buttonClass="cal-task__board"
              buttonProps={{ title: 'Choose its board' }}
              floating
              fromStart
              icon={
                <>
                  <span>{task.board}</span>
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </>
              }
              items={task.boardChoice}
            />
          ) : (
            <span className={inMonth ? 'cal-task__board visually-hidden' : 'cal-task__board'}>{task.board}</span>
          ))}
      </div>
      <TaskFiles {...task} />
      <TaskRepeat {...task} />
      <TaskMenu {...task} floating />
    </li>
  );
}
