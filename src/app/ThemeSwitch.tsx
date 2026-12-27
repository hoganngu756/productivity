import { Segmented } from '../components/Segmented';
import { THEMES, type ThemePreference } from './theme';

const LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };
const OPTIONS = THEMES.map((value) => ({ value, label: LABELS[value] }));

interface Props {
  theme: ThemePreference;
  onChange: (theme: ThemePreference) => void;
}

export const ThemeSwitch = ({ theme, onChange }: Props) => (
  <Segmented label="Theme" options={OPTIONS} value={theme} onChange={onChange} />
);
