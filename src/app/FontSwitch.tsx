import { Menu } from '../components/Menu';
import { FONTS, type FontPreference } from './font';

const LABELS: Record<FontPreference, string> = { default: 'Default', serif: 'Serif', mono: 'Mono' };

interface Props {
  font: FontPreference;
  onChange: (font: FontPreference) => void;
}

/** Three styles for the whole app, each shown in itself, as Notion does. */
export const FontSwitch = ({ font, onChange }: Props) => (
  <Menu
    label={`Font: ${LABELS[font]}`}
    buttonClass="font-button"
    // Its button isn't at the edge of the window on a phone, so the menu has to be kept inside.
    floating
    icon={<span aria-hidden="true">Aa</span>}
    items={FONTS.map((value) => ({
      label: LABELS[value],
      preview: (
        <span className="font-sample" data-font={value}>
          Ag
        </span>
      ),
      checked: value === font,
      onSelect: () => onChange(value),
    }))}
  />
);
