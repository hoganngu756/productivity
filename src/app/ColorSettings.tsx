import { useId, useRef, type CSSProperties } from 'react';
import { BACKGROUNDS, DEFAULT_COLORS, MAIN_COLORS, NEUTRALS, setColors, shades, useColors } from './colors';

/** In the dark, the pages themselves are too close to black to tell apart. This is the lightest shade that goes with each. */
const BACKGROUND_OPTIONS = BACKGROUNDS.map((option) => ({
  ...option,
  dark: { ...NEUTRALS.dark, ...shades({ ...DEFAULT_COLORS, background: option.id }).dark }['--thumb'],
}));

interface ChoiceProps {
  label: string;
  options: readonly { id: string; name: string; light: string; dark: string }[];
  value: string;
  onChange: (value: string) => void;
}

function ColorChoice({ label, options, value, onChange }: ChoiceProps) {
  const id = useId();
  const picked = options.find((o) => o.id === value);
  return (
    <div className="colors" role="radiogroup" aria-labelledby={id}>
      <span id={id} className="colors__label">
        {label}: {picked?.name ?? 'Custom'}
      </span>
      <div className="colors__row">
        {options.map((o) => (
          <input
            key={o.id}
            type="radio"
            name={id}
            className="colors__swatch"
            aria-label={o.name}
            title={o.name}
            style={{ '--light': o.light, '--dark': o.dark } as CSSProperties}
            checked={o === picked}
            onChange={() => onChange(o.id)}
          />
        ))}
        <label className="colors__custom">
          <input
            type="color"
            aria-label={`Custom ${label.toLowerCase()}`}
            data-picked={!picked || undefined}
            value={picked?.light ?? value}
            onChange={(e) => onChange(e.target.value)}
          />
          Custom
        </label>
      </div>
    </div>
  );
}

/** Someone's own colors for the app. They change while picking. */
export function ColorSettings() {
  const colors = useColors();
  const root = useRef<HTMLDivElement>(null);
  const changed = colors.main !== DEFAULT_COLORS.main || colors.background !== DEFAULT_COLORS.background;
  return (
    <div ref={root} className="color-settings">
      <ColorChoice label="Main color" options={MAIN_COLORS} value={colors.main} onChange={(main) => void setColors({ main })} />
      <ColorChoice
        label="Background"
        options={BACKGROUND_OPTIONS}
        value={colors.background}
        onChange={(background) => void setColors({ background })}
      />
      <p className="settings__text">Shades are adjusted where needed, so that everything stays readable.</p>
      {changed && (
        <button
          type="button"
          className="button"
          onClick={() => {
            void setColors(DEFAULT_COLORS);
            // This button is about to go.
            root.current!.querySelector('input')!.focus();
          }}
        >
          Reset colors
        </button>
      )}
    </div>
  );
}
