import { useId } from 'react';
import { FONTS, setFont, useFont } from './font';

/** The font of the whole app, each choice written in itself. */
export function FontSettings() {
  const font = useFont();
  const name = useId();
  return (
    <>
      <div className="fonts" role="radiogroup" aria-label="Font">
        {FONTS.map((f) => (
          <label key={f.id} data-font={f.id}>
            <input type="radio" name={name} checked={f.id === font} onChange={() => void setFont(f.id)} />
            {f.name}
          </label>
        ))}
      </div>
      <p className="settings__text">For notes, you can pick another one in the “...” menu of any note.</p>
    </>
  );
}
