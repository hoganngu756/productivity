import { useId } from 'react';
import { BackupSettings } from '../components/BackupSettings';
import { Segmented } from '../components/Segmented';
import { useModal } from '../components/useModal';
import { SUBJECTS } from '../features/notes';
import type { GoogleCalendars } from '../features/googleCalendar';
import { ColorSettings } from './ColorSettings';
import { GoogleCalendarSettings } from './GoogleCalendarSettings';
import type { Setup } from './setup';
import { THEMES, type ThemePreference } from './theme';

const THEME_LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

interface Props {
  theme: ThemePreference;
  onTheme: (theme: ThemePreference) => void;
  setup: Setup;
  onLeetcode: (shown: boolean) => void;
  onChangeSubjects: () => void;
  googleCalendars: GoogleCalendars;
  onClose: () => void;
}

/** What is the same for the whole app. Everything here works right away. */
export function SettingsDialog({ theme, onTheme, setup, onLeetcode, onChangeSubjects, googleCalendars, onClose }: Props) {
  const titleId = useId();
  const subjects = SUBJECTS.filter((s) => setup.subjects.includes(s.id)).map((s) => s.name);
  return (
    <dialog {...useModal(onClose)} className="dialog app-settings" aria-labelledby={titleId}>
      <div className="app-settings__head">
        <h2 id={titleId} className="dialog__title">
          Settings
        </h2>
        <button type="button" aria-label="Close settings" title="Close" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <fieldset className="settings__group">
        <legend>Theme</legend>
        <div>
          <Segmented label="Theme" options={THEMES.map((value) => ({ value, label: THEME_LABELS[value] }))} value={theme} onChange={onTheme} />
        </div>
        <ColorSettings />
      </fieldset>
      <fieldset className="settings__group">
        <legend>Subjects</legend>
        <div className="app-settings__row">
          <span>{subjects.join(', ') || 'None picked'}</span>
          <button type="button" className="button" onClick={onChangeSubjects}>
            Change subjects
          </button>
        </div>
        <label className="setup__option">
          <input type="checkbox" checked={setup.leetcode} onChange={(e) => onLeetcode(e.target.checked)} />
          Show the LeetCode tab
        </label>
        <p className="settings__text">Hiding it keeps your problems.</p>
      </fieldset>
      <GoogleCalendarSettings calendars={googleCalendars} />
      <BackupSettings />
      <div className="dialog__buttons">
        <button type="button" className="button" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
