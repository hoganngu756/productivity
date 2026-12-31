import { useId } from 'react';
import { NOTE_FONTS, NOTE_FONT_NAMES, setNoteFont, useNoteFont, type NoteFont } from '../lib/noteFont';
import { FONTS, setFont, useFont } from './font';

/** The font of the whole app, each choice written in itself, and the one that notes start with. */
export function FontSettings() {
  const font = useFont();
  const notes = useNoteFont();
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
      <label className="app-settings__row">
        <span>Font for notes</span>
        <select value={notes} onChange={(e) => void setNoteFont(e.target.value as NoteFont)}>
          {NOTE_FONTS.map((value) => (
            <option key={value} value={value}>
              {value === 'default' ? 'Same as the app' : NOTE_FONT_NAMES[value]}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
