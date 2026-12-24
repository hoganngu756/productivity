import type { KeyboardEvent } from 'react';
import { THEMES, type ThemePreference } from './theme';

const LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };
const STEPS: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface Props {
  theme: ThemePreference;
  onChange: (theme: ThemePreference) => void;
}

/** Works like a set of radio buttons: one stop for Tab, and the arrow keys choose. */
export function ThemeSwitch({ theme, onChange }: Props) {
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (THEMES.indexOf(theme) + step + THEMES.length) % THEMES.length;
    onChange(THEMES[next]);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };
  return (
    <div className="segmented" role="radiogroup" aria-label="Theme" onKeyDown={onKeyDown}>
      {THEMES.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={theme === t}
          tabIndex={theme === t ? 0 : -1}
          className="segmented__option"
          onClick={() => onChange(t)}
        >
          {LABELS[t]}
        </button>
      ))}
    </div>
  );
}
