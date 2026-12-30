import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { GoogleCalendars } from '../features/googleCalendar';
import { formatEdited } from '../lib/edited';
import { useNow } from '../lib/useNow';

/** Connecting Google calendars, with how to find what it asks for. */
export function GoogleCalendarSettings({ calendars: source }: { calendars: GoogleCalendars }) {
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
      <legend>Google Calendar</legend>
      {calendars.length === 0 && <p className="settings__text">See your Google events next to your tasks. Study Desk can’t change them.</p>}
      {calendars.length > 0 && (
        <ul className="google-calendars" aria-label="Connected calendars">
          {calendars.map(({ id, name, updatedAt, problem }) => (
            <li key={id} className="app-settings__row">
              <div>
                <span className="google-calendars__name">{name}</span>
                <p className="settings__text">Updated {formatEdited(updatedAt, now)}</p>
                {problem && <p className="field__error">{problem}</p>}
              </div>
              <button
                type="button"
                className="button"
                aria-label={`Remove ${name}`}
                onClick={() => {
                  if (!window.confirm(`Remove “${name}” from Study Desk? Nothing changes in Google.`)) return;
                  void source.remove(id);
                  close(`Removed “${name}”.`);
                }}
              >
                Remove
              </button>
            </li>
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

function Setup({ source, onDone }: { source: GoogleCalendars; onDone: (notice?: string) => void }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => field.current!.focus(), []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem('');
    const wrong = await source.connect(address);
    setBusy(false);
    // It may have been closed meanwhile.
    if (!field.current) return;
    if (!wrong) return onDone(`Connected “${source.state().calendars.at(-1)!.name}”.`);
    setProblem(wrong);
    field.current.focus();
  };
  return (
    <form className="google-setup" noValidate onSubmit={(e) => void submit(e)}>
      <ol>
        <li>
          On a computer, open Google Calendar’s settings.
          <a className="button" href="https://calendar.google.com/calendar/r/settings" target="_blank" rel="noreferrer">
            Open Google Calendar settings
          </a>
        </li>
        <li>On the left, under “Settings for my calendars”, click the name of your calendar.</li>
        <li>Scroll to “Integrate calendar” and copy the “Secret address in iCal format”.</li>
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
            placeholder="https://calendar.google.com/calendar/ical/…"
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
      <p className="settings__text">Can’t find it? School and work accounts often hide it. Ask your admin, or use a personal calendar.</p>
      <p className="settings__text">
        Anyone with this address can see your calendar, so don’t share it. It’s saved only in this browser. Your events pass through the Study Desk
        website, which doesn’t keep them.
      </p>
      <div className="settings__buttons google-setup__buttons">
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
