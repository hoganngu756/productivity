import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { RichTextField } from '../../../components/richText/RichTextField';
import { WeekdayPicker } from '../../../components/WeekdayPicker';
import { modKey, withMod } from '../../../lib/keys';
import { dayName, isDay } from '../../../lib/day';
import { EVERY_DAY, WEEKDAYS, choiceOf, firstOn, repeatLabel, sameRepeat, weekdayOf, type Repeat, type RepeatChoice } from '../../../lib/repeat';
import { happensOn, lengthOf, nextDay, placeLink, shiftedEnd, type CalendarEvent, type EventFields } from '../logic/event';
import { SeriesDialog } from './SeriesDialog';

interface Props {
  /** The one to change, or null for a new one on `day`. */
  event: CalendarEvent | null;
  day: string;
  /** The day it started, for one that repeats. */
  first?: string;
  /** Gets what you changed; for a new one, everything. `all` is for one that repeats: whether each time changes. */
  onSave: (fields: EventFields, changed: Partial<EventFields>, all: boolean) => void;
  onDelete: (all: boolean) => void;
  onClose: () => void;
}

const NAMES = ['title', 'day', 'start', 'end', 'place', 'notes', 'notesDoc'] as const;

const isSaveKey = (e: globalThis.KeyboardEvent) => e.key === 'Enter' && withMod(e) && !e.shiftKey && !e.altKey && !e.repeat && !e.isComposing;

/**
 * Where you fill in an event. Not a <dialog>, which would lie on top of the menus that the editor of the notes adds to
 * the page. The notes are outside the form, as the editor has windows with forms of their own.
 */
export function EventWindow({ event, day, first, onSave, onDelete, onClose }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const titleField = useRef<HTMLInputElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [before] = useState((): EventFields => {
    if (!event) return { title: '', day, start: null, end: null, place: '', notes: '', notesDoc: null };
    // Without its id and dates, as this can also become another event.
    const { title, start, end, place, notes, notesDoc, repeat, until, skipped } = event;
    return { title, day: event.day, start, end, place, notes, notesDoc, repeat, until, skipped };
  });
  const [fields, setFields] = useState(before);
  /** Whether you chose the end yourself, so that it no longer follows the start. */
  const [ownEnd, setOwnEnd] = useState(false);
  const [tried, setTried] = useState(false);
  const [choice, setChoice] = useState<RepeatChoice>(choiceOf(before.repeat ?? null));
  /** Null until you pick some: the one of the date. */
  const [days, setDays] = useState(before.repeat && 'days' in before.repeat && choice === 'days' ? before.repeat.days : null);
  /** Of one that repeats: what to ask about, all of them or this one. */
  const [asking, setAsking] = useState<'Save' | 'Delete' | null>(null);
  const set = (patch: Partial<EventFields>) => setFields((old) => ({ ...old, ...patch }));

  const from = isDay(fields.day) ? fields.day : day;
  const picked = days ?? [weekdayOf(from)];
  const monthly: Repeat = before.repeat && 'date' in before.repeat ? before.repeat : { date: Number(from.slice(8)) };
  const repeat = { none: undefined, daily: EVERY_DAY, weekdays: WEEKDAYS, days: { days: picked }, month: monthly }[choice];
  const until = repeat ? fields.until || null : undefined;
  const repeated = !!before.repeat;
  const repeatsAnew = !sameRepeat(repeat ?? null, before.repeat ?? null) || (until ?? null) !== (before.until ?? null);
  /** The first day of all, on one of its days. */
  const starts =
    !repeat || picked.length === 0 ? from : firstOn(repeat, repeated ? (first ?? before.day) : from);

  const changed = {
    ...(Object.fromEntries(NAMES.filter((n) => fields[n] !== before[n]).map((n) => [n, fields[n]])) as Partial<EventFields>),
    ...(repeatsAnew && { repeat, until, ...(!repeated && { day: starts }) }),
  };
  const isChanged = Object.keys(changed).length > 0;
  const isMoved = repeated && 'day' in changed && (!repeatsAnew || !happensOn({ day: starts, repeat, until }, from));
  const scope = !repeated
    ? ''
    : !repeatsAnew
      ? isMoved && 'A new date only moves this one.'
      : repeat
        ? `This changes all of them.${isMoved ? ' The new date only moves this one.' : ''}`
        : 'This keeps only this one, and removes the others.';
  const problems = {
    title: fields.title.trim() ? '' : 'Give it a title.',
    day: isDay(fields.day) ? '' : 'Choose a date.',
    days: choice === 'days' && picked.length === 0 ? 'Choose at least one day.' : '',
    until:
      repeat && until && picked.length > 0 && !nextDay({ day: starts, repeat, until, skipped: before.skipped }, starts)
        ? 'It has to happen at least once by then.'
        : '',
    time:
      fields.end && !fields.start
        ? 'Add a start time too.'
        : fields.start && fields.end && fields.end <= fields.start
          ? 'The end must be after the start.'
          : '',
  };
  const isValid = Object.values(problems).every((problem) => !problem);

  const save = (all = false) =>
    onSave({ ...fields, title: fields.title.trim(), place: fields.place.trim(), repeat, until, ...(repeatsAnew && !repeated && { day: starts }) }, changed, all);
  /** A new date is for this one, and how it repeats for all of them. */
  const isUnclear = repeated && isChanged && !repeatsAnew && !('day' in changed);
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (isValid) return isUnclear ? setAsking('Save') : save();
    setTried(true);
    const first = problems.title ? 'title' : problems.day ? 'day' : problems.time ? 'end' : problems.days ? 'repeat' : 'until';
    document.getElementById(`${id}-${first}`)?.focus();
  };
  const close = () => {
    if (!isChanged || window.confirm('Close without saving this event?')) onClose();
  };

  // The page behind it can't be reached.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    const others = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== root.current && !el.inert,
    );
    for (const el of others) el.inert = true;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    titleField.current!.focus();
    return () => {
      for (const el of others) el.inert = false;
      document.body.style.overflow = overflow;
      if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    };
  }, []);

  const latest = useRef({ isChanged, isValid, save, submit, close, onClose });
  latest.current = { isChanged, isValid, save, submit, close, onClose };
  useEffect(() => {
    // Following a link in the notes, or going back, leaves the calendar. What you wrote is kept.
    const onLeave = () => {
      if (/^(#\/?(todo.*)?)?$/.test(window.location.hash)) return;
      const now = latest.current;
      if (!now.isChanged) now.onClose();
      else if (now.isValid) now.save();
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (latest.current.isChanged) e.preventDefault();
    };
    // After a click beside its fields, nothing in it has the focus, so it doesn't hear of keys itself.
    const onKey = (e: globalThis.KeyboardEvent) => {
      const saves = isSaveKey(e);
      if (!(saves || e.key === 'Escape') || e.defaultPrevented || e.target !== document.body || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      if (saves) latest.current.submit();
      else latest.current.close();
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onLeave);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onLeave);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  /** Before the editor of the notes, which would start a new line. */
  const onKeyDownCapture = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    if (!isSaveKey(e.nativeEvent) || !root.current!.contains(target) || target.closest('dialog')) return;
    e.preventDefault();
    e.stopPropagation();
    submit();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    // Windows of the editor, and menus in it, close by themselves.
    if (e.key !== 'Escape' || e.defaultPrevented || !root.current!.contains(target) || target.closest('dialog')) return;
    e.preventDefault();
    // Tab indents in the notes, so Escape is the way out of them.
    if (target.isContentEditable || target.closest('.rich-editor')) saveButton.current!.focus();
    else close();
  };

  const link = placeLink(fields.place);
  const error = (name: keyof typeof problems, now = tried) => (
    <p id={`${id}-${name}-error`} className="field__error" aria-live="polite">
      {now && problems[name]}
    </p>
  );
  const invalid = (name: keyof typeof problems, now = tried) => ({
    'aria-invalid': (now && !!problems[name]) || undefined,
    'aria-describedby': `${id}-${name}-error`,
  });
  return createPortal(
    <div ref={root} className="event-layer" onKeyDownCapture={onKeyDownCapture} onKeyDown={onKeyDown}>
      <div className="event-window" role="dialog" aria-modal="true" aria-labelledby={`${id}-heading`}>
        <h2 id={`${id}-heading`} className="dialog__title">
          {event ? 'Event' : 'New event'}
        </h2>
        <form id={`${id}-form`} noValidate onSubmit={submit}>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-title`}>
              Title
            </label>
            <input
              ref={titleField}
              id={`${id}-title`}
              autoComplete="off"
              value={fields.title}
              onChange={(e) => set({ title: e.target.value })}
              {...invalid('title')}
            />
            {error('title')}
          </div>
          <div className="event-window__when">
            <div className="field">
              <label className="field__label" htmlFor={`${id}-day`}>
                Date
              </label>
              <input id={`${id}-day`} type="date" value={fields.day} onChange={(e) => set({ day: e.target.value })} {...invalid('day')} />
              {error('day')}
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${id}-start`}>
                Start
              </label>
              <input
                id={`${id}-start`}
                type="time"
                value={fields.start ?? ''}
                onChange={(e) => {
                  const start = e.target.value || null;
                  set({ start, ...(!ownEnd && { end: start && shiftedEnd(start, lengthOf(before)) }) });
                }}
                {...invalid('time', true)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor={`${id}-end`}>
                End
              </label>
              <input
                id={`${id}-end`}
                type="time"
                value={fields.end ?? ''}
                onChange={(e) => {
                  setOwnEnd(true);
                  set({ end: e.target.value || null });
                }}
                {...invalid('time', true)}
              />
            </div>
            <div className="event-window__time">
              {problems.time ? error('time', true) : <p className="field__hint">Leave the times empty for all day.</p>}
            </div>
          </div>
          <div className="event-window__repeat">
            <div className="field">
              <label className="field__label" htmlFor={`${id}-repeat`}>
                Repeat
              </label>
              <select id={`${id}-repeat`} value={choice} onChange={(e) => setChoice(e.target.value as RepeatChoice)} {...invalid('days')}>
                <option value="none">Doesn’t repeat</option>
                <option value="daily">Every day</option>
                <option value="weekdays">Every weekday</option>
                <option value="days">Every week</option>
                <option value="month">{repeatLabel(monthly).replace(/^e/, 'E')}</option>
              </select>
            </div>
            {repeat && (
              <div className="field">
                <label className="field__label" htmlFor={`${id}-until`}>
                  Until
                </label>
                <input
                  id={`${id}-until`}
                  type="date"
                  value={fields.until ?? ''}
                  onChange={(e) => set({ until: e.target.value || null })}
                  {...invalid('until')}
                />
              </div>
            )}
            {choice === 'days' && <WeekdayPicker days={picked} onChange={setDays} />}
            {error('days')}
            {error('until')}
            {repeat && !repeated && picked.length > 0 && starts !== fields.day && isDay(fields.day) && (
              <p className="field__hint">Starts on {dayName(starts)}.</p>
            )}
            {repeat && !fields.until && <p className="field__hint">Leave Until empty if it goes on.</p>}
            <div aria-live="polite">{scope && <p className="field__hint">{scope}</p>}</div>
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-place`}>
              Place or link
            </label>
            <input id={`${id}-place`} autoComplete="off" value={fields.place} onChange={(e) => set({ place: e.target.value })} />
            {link && (
              <a className="event-window__link" href={link} target="_blank" rel="noreferrer">
                Open link
              </a>
            )}
          </div>
        </form>
        <div className="field">
          <span className="field__label">Notes</span>
          <RichTextField
            label="Notes"
            placeholder="What to prepare, who you’ll meet, questions to ask"
            text={before.notes}
            doc={before.notesDoc}
            onChange={({ text, doc }) => set({ notes: text, notesDoc: doc })}
          />
        </div>
        <div className="dialog__buttons">
          {event && (
            <button type="button" className="button event-window__delete" onClick={() => (repeated ? setAsking('Delete') : onDelete(true))}>
              Delete
            </button>
          )}
          <button type="button" className="button" onClick={close}>
            Cancel
          </button>
          <button ref={saveButton} type="submit" form={`${id}-form`} className="button button--primary" title={`${event ? 'Save' : 'Add event'} (${modKey('Enter')})`}>
            {event ? 'Save' : 'Add event'}
          </button>
        </div>
      </div>
      {asking && (
        <SeriesDialog
          event={event!}
          action={asking}
          onSubmit={(all) => (asking === 'Save' ? save(all) : onDelete(all))}
          onCancel={() => setAsking(null)}
        />
      )}
    </div>,
    document.body,
  );
}
