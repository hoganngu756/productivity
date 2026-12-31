import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { BackupSettings } from '../components/BackupSettings';
import { Segmented } from '../components/Segmented';
import { Toggle } from '../components/Toggle';
import { useModal } from '../components/useModal';
import { SUBJECTS } from '../features/notes';
import type { ConnectedCalendars } from '../features/connectedCalendars';
import { TimerSettingsPanel, type TimerSettingsProps } from '../features/timer';
import { useMedia } from '../lib/useMedia';
import { ColorSettings } from './ColorSettings';
import { CalendarSettings } from './CalendarSettings';
import { FontSettings } from './FontSettings';
import type { Setup } from './setup';
import { THEMES, type ThemePreference } from './theme';

const THEME_LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

const SECTIONS = [
  { id: 'general', name: 'General' },
  { id: 'timer', name: 'Timer' },
  { id: 'calendar', name: 'Calendar' },
  { id: 'backup', name: 'Backup' },
] as const;
export type SettingsSection = (typeof SECTIONS)[number]['id'];

const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

interface Props {
  openAt: SettingsSection;
  theme: ThemePreference;
  onTheme: (theme: ThemePreference) => void;
  setup: Setup;
  onLeetcode: (shown: boolean) => void;
  onChangeSubjects: () => void;
  timer: TimerSettingsProps;
  connectedCalendars: ConnectedCalendars;
  onClose: () => void;
}

/** All settings of the app. Everything here works right away. */
export function SettingsDialog({ openAt, theme, onTheme, setup, onLeetcode, onChangeSubjects, timer, connectedCalendars, onClose }: Props) {
  const id = useId();
  const [section, setSection] = useState(openAt);
  /** The sections are in a row above the settings instead of beside them. */
  const narrow = useMedia('(max-width: 640px)');
  const subjects = SUBJECTS.filter((s) => setup.subjects.includes(s.id)).map((s) => s.name);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const last = SECTIONS.length - 1;
    const at = SECTIONS.findIndex((s) => s.id === section);
    const step = STEPS[e.key];
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? last : step ? (at + step + last + 1) % (last + 1) : null;
    if (next === null) return;
    e.preventDefault();
    setSection(SECTIONS[next].id);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };

  const panels: Record<SettingsSection, ReactNode> = {
    general: (
      <>
        <fieldset className="settings__group">
          <legend>Theme</legend>
          <div>
            <Segmented label="Theme" options={THEMES.map((value) => ({ value, label: THEME_LABELS[value] }))} value={theme} onChange={onTheme} />
          </div>
          <ColorSettings />
        </fieldset>
        <fieldset className="settings__group">
          <legend>Font</legend>
          <FontSettings />
        </fieldset>
        <fieldset className="settings__group">
          <legend>Fields</legend>
          <div className="app-settings__row">
            <span>{subjects.join(', ') || 'None picked'}</span>
            <button type="button" className="button" onClick={onChangeSubjects}>
              Change fields
            </button>
          </div>
          <Toggle checked={setup.leetcode} onChange={onLeetcode} label="Show the LeetCode tab" hint="Hiding it keeps your problems." />
        </fieldset>
        <fieldset className="settings__group">
          <legend>Sounds</legend>
          <Toggle checked={timer.settings.buttonSounds} onChange={(buttonSounds) => timer.onChange({ buttonSounds })} label="Click sound on buttons" />
        </fieldset>
      </>
    ),
    timer: <TimerSettingsPanel {...timer} />,
    calendar: <CalendarSettings calendars={connectedCalendars} />,
    backup: <BackupSettings />,
  };

  return (
    <dialog {...useModal(onClose)} className="dialog app-settings" aria-labelledby={`${id}-title`}>
      <div className="app-settings__head">
        <h2 id={`${id}-title`} className="dialog__title">
          Settings
        </h2>
        <button type="button" aria-label="Close settings" title="Close" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="app-settings__sections" role="tablist" aria-label="Sections" aria-orientation={narrow ? 'horizontal' : 'vertical'} onKeyDown={onKeyDown}>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`${id}-${s.id}`}
            aria-selected={s.id === section}
            aria-controls={`${id}-${s.id}-panel`}
            tabIndex={s.id === section ? 0 : -1}
            onClick={() => setSection(s.id)}
          >
            {s.name}
          </button>
        ))}
      </div>
      {/* All of them stay, so that nothing you typed is lost when you look at another one. */}
      {SECTIONS.map((s) => (
        <div key={s.id} id={`${id}-${s.id}-panel`} className="app-settings__panel" role="tabpanel" aria-labelledby={`${id}-${s.id}`} hidden={s.id !== section}>
          {panels[s.id]}
        </div>
      ))}
    </dialog>
  );
}
