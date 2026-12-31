import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { Segmented } from '../components/Segmented';
import { Toggle } from '../components/Toggle';
import type { ConnectedCalendar, ConnectedCalendars } from '../features/connectedCalendars';
import { FEED_COLORS, type Service } from '../features/events';
import { formatEdited } from '../lib/edited';
import { useNow } from '../lib/useNow';

/** Connecting calendars, with how to find what it asks for. */
export function CalendarSettings({ calendars: source }: { calendars: ConnectedCalendars }) {
  const { calendars, refreshing } = useSyncExternalStore(source.subscribe, source.state);
  const now = Math.max(useNow(), Date.now());
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState('');
  const connect = useRef<HTMLButtonElement>(null);
  /** The button that had the focus is gone. */
  const [toConnect, setToConnect] = useState(false);
  useEffect(() => {
    if (!toConnect || !connect.current) return;
    connect.current.focus();
    setToConnect(false);
  }, [toConnect, connecting]);

  const close = (text = '') => {
    setConnecting(false);
    setNotice(text);
    setToConnect(true);
  };
  const refresh = () => {
    setNotice('');
    void source.refresh();
  };
  return (
    <fieldset className="settings__group">
      <legend>Connected calendars</legend>
      {calendars.length === 0 && <p className="settings__text">See the events of Google Calendar, Brightspace, Canvas and other calendars next to your tasks. Study Desk can’t change them.</p>}
      {calendars.length > 0 && (
        <ul className="connected-calendars" aria-label="Connected calendars">
          {calendars.map((calendar) => (
            <CalendarRow
              key={calendar.id}
              calendar={calendar}
              source={source}
              now={now}
              onEdit={() => setNotice('')}
              onRemoved={() => close(`Removed “${calendar.name}”.`)}
            />
          ))}
        </ul>
      )}
      {connecting ? (
        <Setup source={source} onDone={close} />
      ) : (
        <div className="settings__buttons">
          <button
            ref={connect}
            type="button"
            className="button"
            onClick={() => {
              setNotice('');
              setConnecting(true);
            }}
          >
            {calendars.length > 0 ? 'Connect another' : 'Connect a calendar'}
          </button>
          {calendars.length > 0 && (
            <button type="button" className="button" disabled={refreshing} onClick={refresh}>
              {refreshing ? 'Refreshing…' : 'Refresh now'}
            </button>
          )}
        </div>
      )}
      <p className="settings__text" role="status">
        {notice}
      </p>
    </fieldset>
  );
}

interface RowProps {
  calendar: ConnectedCalendar;
  source: ConnectedCalendars;
  now: number;
  onEdit: () => void;
  onRemoved: () => void;
}

function CalendarRow({ calendar, source, now, onEdit, onRemoved }: RowProps) {
  const { id, name, color, shown, updatedAt, problem } = calendar;
  const [editing, setEditing] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editing) edit.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  return (
    <li data-feed={color}>
      <div className="connected-calendars__row">
        <div className="connected-calendars__about">
          <span className="connected-calendars__name">{name}</span>
          <p className="settings__text">Updated {formatEdited(updatedAt, now)}</p>
        </div>
        <Toggle label="Show" name={`Show ${name}`} checked={shown} onChange={(value) => void source.change(id, { shown: value })} />
        {!editing && (
          <button
            ref={edit}
            type="button"
            className="button"
            aria-label={`Edit ${name}`}
            onClick={() => {
              onEdit();
              setEditing(true);
            }}
          >
            Edit
          </button>
        )}
      </div>
      {problem && <p className="field__error">{problem}</p>}
      {editing && (
        <EditCalendar
          calendar={calendar}
          source={source}
          onDone={() => setEditing(false)}
          onRemove={() => {
            if (!window.confirm(`Remove “${name}” from Study Desk? Nothing changes in ${calendar.service === 'google' ? 'Google' : 'the calendar itself'}.`)) return;
            void source.remove(id);
            onRemoved();
          }}
        />
      )}
    </li>
  );
}

interface EditProps {
  calendar: ConnectedCalendar;
  source: ConnectedCalendars;
  onDone: () => void;
  onRemove: () => void;
}

function EditCalendar({ calendar, source, onDone, onRemove }: EditProps) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(calendar.name);
  useEffect(() => {
    field.current!.focus();
    field.current!.select();
    form.current!.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const save = () => {
    if (name.trim() !== calendar.name) void source.change(calendar.id, { name });
  };
  return (
    <form
      ref={form}
      className="calendar-edit"
      onSubmit={(e) => {
        e.preventDefault();
        save();
        onDone();
      }}
    >
      <label htmlFor={id}>Name</label>
      <input ref={field} id={id} type="text" maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} onBlur={save} />
      <fieldset>
        <legend>Color</legend>
        <div className="calendar-edit__colors">
          {FEED_COLORS.map((color) => (
            <input
              key={color}
              type="radio"
              name={`${id}-color`}
              data-feed={color}
              aria-label={color[0]!.toUpperCase() + color.slice(1)}
              title={color[0]!.toUpperCase() + color.slice(1)}
              checked={calendar.color === color}
              onChange={() => void source.change(calendar.id, { color })}
            />
          ))}
        </div>
      </fieldset>
      <div className="settings__buttons calendar-edit__buttons">
        <button type="button" className="button" onClick={onRemove}>
          Remove
        </button>
        <button type="submit" className="button button--primary">
          Done
        </button>
      </div>
    </form>
  );
}

const CHOICES: { value: Service; label: string }[] = [
  { value: 'google', label: 'Google' },
  { value: 'brightspace', label: 'Brightspace' },
  { value: 'canvas', label: 'Canvas' },
  { value: 'other', label: 'Other' },
];
/** How to find the address, and what to know when it isn't there. */
const GUIDES: Record<Service, { steps: ReactNode[]; example: string; missing: string }> = {
  google: {
    steps: [
      <>
        On a computer, open Google Calendar’s settings.
        <a className="button" href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noreferrer">
          Open Google Calendar settings
        </a>
      </>,
      'On the left, under “Settings for my calendars”, click the name of your calendar.',
      'Scroll to “Integrate calendar” and copy the “Secret address in iCal format”.',
    ],
    example: 'https://calendar.google.com/calendar/ical/…',
    missing: 'Can’t find it? School and work accounts often hide it. Ask your admin, or use a personal calendar.',
  },
  brightspace: {
    steps: [
      'In Brightspace, open the Calendar and choose “Settings”. Tick “Enable Calendar Feeds” and save.',
      'Back in the Calendar, choose “Subscribe”.',
      'Choose all calendars, or one course, and copy the link.',
    ],
    example: 'https://…/feed.ics?token=…',
    missing: 'No “Subscribe”? Your school may have turned it off. Ask its help desk about calendar feeds.',
  },
  canvas: {
    steps: ['In Canvas, open the Calendar.', 'Choose “Calendar Feed”, at the side.', 'Copy the link it shows.'],
    example: 'https://…/feeds/calendars/….ics',
    missing: 'It has the events and assignments of all your courses.',
  },
  other: {
    steps: [
      'Open the settings or sharing options of your calendar.',
      'Look for an iCal, ICS, webcal or “Subscribe” link. A private or secret one is best.',
      'Copy the link.',
    ],
    example: 'https:// or webcal://',
    missing: 'The link has to work without signing in. In Outlook on the web, you make one under Settings, Calendar, Shared calendars, Publish a calendar.',
  },
};

function Setup({ source, onDone }: { source: ConnectedCalendars; onDone: (notice?: string) => void }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [service, setService] = useState<Service>('google');
  const guide = GUIDES[service];
  const [address, setAddress] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => field.current!.focus(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem('');
    const wrong = await source.connect(address, service);
    setBusy(false);
    // It may have been closed meanwhile.
    if (!field.current) return;
    if (!wrong) return onDone(`Connected “${source.state().calendars.at(-1)!.name}”.`);
    setProblem(wrong);
    field.current.focus();
  };
  return (
    <form className="calendar-setup" noValidate onSubmit={(e) => void submit(e)}>
      <Segmented
        label="Where is it from?"
        options={CHOICES}
        value={service}
        onChange={(value) => {
          setService(value);
          setProblem('');
        }}
      />
      <ol>
        {guide.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
        <li>
          <label htmlFor={`${id}-address`}>Paste it here:</label>
          {/* Not a field for passwords, which the browser would offer to keep. */}
          <input
            ref={field}
            id={`${id}-address`}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={guide.example}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setProblem('');
            }}
            aria-invalid={!!problem || undefined}
            aria-describedby={`${id}-problem`}
          />
          <p id={`${id}-problem`} className="field__error" role="alert">
            {problem}
          </p>
        </li>
      </ol>
      <p className="settings__text">{guide.missing}</p>
      <p className="settings__text">
        Anyone with this address can see your calendar, so don’t share it. It’s saved only in this browser. Your events pass through the Study Desk
        website, which doesn’t keep them.
      </p>
      <div className="settings__buttons calendar-setup__buttons">
        <button type="button" className="button" onClick={() => onDone()}>
          Cancel
        </button>
        <button type="submit" className="button button--primary" disabled={busy}>
          {busy ? 'Connecting…' : 'Connect'}
        </button>
      </div>
    </form>
  );
}
