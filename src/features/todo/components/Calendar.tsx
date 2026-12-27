import { useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type RefObject } from 'react';
import { useMedia } from '../../../lib/useMedia';
import { addDays, dayName, monthDays, monthName, monthOf, stepMonth, weekdayName, type Todo } from '../logic/todo';
import { TaskCheck, TaskDue, TaskMenu, TaskRepeat, TaskText, taskState, type TaskProps } from './TaskParts';

const ARROWS: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

interface Props {
  /** In the order of the list. */
  todos: Todo[];
  today: string;
  taskProps: (todo: Todo) => TaskProps;
  onAdd: (due: string | null) => void;
  onMove: (todo: Todo, due: string | null) => void;
}

/** The tasks on their days, a month at a time. Those without a date are beside it. */
export function Calendar({ todos, today, taskProps, onAdd, onMove }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  const [month, setMonth] = useState(monthOf(today));
  /** Where the arrow keys are. On a phone, also the day whose tasks are listed. */
  const [picked, setPicked] = useState(today);
  const [dragged, setDragged] = useState<Todo | null>(null);
  /** The day under the dragged task, or "none" for the list without dates. */
  const [over, setOver] = useState<string | null>(null);
  const days = monthDays(month);
  const on = (day: string) => todos.filter((t) => t.due === day);
  const undated = todos.filter((t) => t.due === null);
  const missed = todos.filter((t) => t.due !== null && t.due < today && t.doneAt === null && !days.includes(t.due));
  const show = (next: string) => {
    setMonth(next);
    setPicked(next === monthOf(today) ? today : `${next}-01`);
  };

  const found = todos.find((t) => taskProps(t).found);
  const foundId = found?.id;
  useLayoutEffect(() => {
    if (!found?.due) return;
    setMonth(monthOf(found.due));
    setPicked(found.due);
    // Only when it is opened, not when its date changes.
  }, [foundId]);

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

  const onArrow = (e: KeyboardEvent, day: string) => {
    const step = ARROWS[e.key];
    if (!step || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const next = addDays(day, step);
    focusNext.current = { day: next };
    setPicked(next);
    if (!days.includes(next)) setMonth(monthOf(next));
  };

  /** A click that ends writing somewhere doesn't also start a new task. */
  const wasWriting = useRef(false);

  const dropProps = (key: string, due: string | null) => ({
    'data-over': (over === key && dragged?.due !== due) || undefined,
    onDragOver: (e: DragEvent) => {
      if (!dragged) return;
      e.preventDefault();
      if (over !== key) setOver(key);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (e: DragEvent) => {
      if (!dragged) return;
      e.preventDefault();
      if (dragged.due !== due) onMove(dragged, due);
      setDragged(null);
      setOver(null);
    },
  });

  const list = (label: string, tasks: Todo[], dates = false) =>
    tasks.length > 0 && (
      <ul className="cal-tasks" aria-label={label}>
        {tasks.map((todo) => {
          const props = taskProps(todo);
          return (
            <CalendarTask
              key={todo.id}
              {...props}
              dates={dates}
              fixed={narrow}
              dragging={dragged?.id === todo.id}
              onDrag={(drag) => {
                setDragged(drag ? todo : null);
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

  const focusable = days.includes(picked) ? picked : `${month}-01`;
  return (
    <div
      ref={root}
      className="cal"
      onPointerDownCapture={() => (wasWriting.current = root.current!.contains(document.activeElement) && document.activeElement instanceof HTMLTextAreaElement)}
    >
      <div className="cal__month">
        <div className="cal__bar">
          <h2 tabIndex={-1} aria-live="polite">
            {monthName(month)}
          </h2>
          <button type="button" className="button" onClick={() => show(monthOf(today))}>
            Today
          </button>
          <Step label="Previous month" path="M10 3 5 8l5 5" onClick={() => show(stepMonth(month, -1))} />
          <Step label="Next month" path="m6 3 5 5-5 5" onClick={() => show(stepMonth(month, 1))} />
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
                  const count = tasks.length === 0 ? '' : `, ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`;
                  return (
                    <td
                      key={day}
                      data-day={day}
                      data-outside={monthOf(day) !== month || undefined}
                      data-today={day === today || undefined}
                      data-picked={(narrow && day === focusable) || undefined}
                      {...dropProps(day, day)}
                      onClick={(e) => {
                        if (narrow || (e.target as HTMLElement).closest('li, button') || wasWriting.current) return;
                        onAdd(day);
                      }}
                    >
                      <button
                        type="button"
                        className="cal__day"
                        tabIndex={day === focusable ? 0 : -1}
                        aria-label={narrow ? `${dayName(day)}${count}` : `Add a task on ${dayName(day)}`}
                        aria-current={day === today ? 'date' : undefined}
                        aria-pressed={narrow ? day === focusable : undefined}
                        title={narrow ? undefined : 'Add a task'}
                        onFocus={() => !narrow && setPicked(day)}
                        onKeyDown={(e) => onArrow(e, day)}
                        onClick={() => (narrow ? setPicked(day) : onAdd(day))}
                      >
                        <span>{Number(day.slice(8))}</span>
                        {narrow && (
                          <span className="cal__dots" aria-hidden="true">
                            {tasks.slice(0, 3).map((t) => (
                              <i key={t.id} />
                            ))}
                          </span>
                        )}
                      </button>
                      {!narrow && list(dayName(day), tasks)}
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
            {list(dayName(focusable), on(focusable))}
            <button type="button" className="link-button" aria-label={`Add a task on ${dayName(focusable)}`} onClick={() => onAdd(focusable)}>
              Add a task
            </button>
          </section>
        )}
        {missed.length > 0 && (
          <section aria-label="Overdue">
            <h3>Overdue</h3>
            {list('Overdue', missed, true)}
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

const Step = ({ label, path, onClick }: { label: string; path: string; onClick: () => void }) => (
  <button type="button" className="button button--icon" aria-label={label} title={label} onClick={onClick}>
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  </button>
);

interface TaskItemProps extends TaskProps {
  /** Says its date, where that isn't clear from its place. */
  dates: boolean;
  /** Can't be dragged. */
  fixed: boolean;
  dragging: boolean;
  onDrag: (drag: boolean) => void;
}

/** Click it to write, or drag it to another day. */
function CalendarTask({ dates, fixed, dragging, onDrag, ...task }: TaskItemProps) {
  const [writing, setWriting] = useState(false);
  const row: RefObject<HTMLLIElement> = useRef(null);
  const { className, ...state } = taskState(task);
  return (
    <li
      ref={row}
      {...state}
      className={`cal-task ${className}`}
      title={writing ? undefined : task.todo.title}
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
        <TaskText {...task} />
        {dates && <TaskDue {...task} />}
      </div>
      <TaskRepeat {...task} />
      <TaskMenu {...task} floating />
    </li>
  );
}
