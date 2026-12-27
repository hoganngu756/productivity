import type { ReactNode } from 'react';
import { Menu } from '../components/Menu';
import { THEMES, type ThemePreference } from './theme';

const LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };
const ICONS: Record<ThemePreference, ReactNode> = {
  system: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" />
    </>
  ),
  light: (
    <>
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1" />
    </>
  ),
  dark: <path d="M16.5 12A7 7 0 0 1 8 3.5a7 7 0 1 0 8.5 8.5z" />,
};

interface Props {
  theme: ThemePreference;
  onChange: (theme: ThemePreference) => void;
}

/** One button in the header, since it is rarely changed. */
export const ThemeSwitch = ({ theme, onChange }: Props) => (
  <Menu
    label={`Theme: ${LABELS[theme]}`}
    buttonClass="theme-button"
    icon={
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        {ICONS[theme]}
      </svg>
    }
    items={THEMES.map((value) => ({ label: LABELS[value], checked: value === theme, onSelect: () => onChange(value) }))}
  />
);
