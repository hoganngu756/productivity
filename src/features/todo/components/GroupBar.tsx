import { COLORS, type Color, type Todo } from '../logic/todo';

/** What you can do with the notes that are selected. */
export function GroupBar({ notes, onColor, onDelete, onClear }: { notes: Todo[]; onColor: (color: Color) => void; onDelete: () => void; onClear: () => void }) {
  return (
    <div className="group-bar" role="toolbar" aria-label="Selected notes">
      <span>{notes.length} selected</span>
      <div className="swatches">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color[0].toUpperCase() + color.slice(1)}
            aria-pressed={notes.every((note) => note.color === color)}
            data-color={color}
            onClick={() => onColor(color)}
          />
        ))}
      </div>
      <button type="button" className="link-button group-bar__delete" title="Delete (Delete)" onClick={onDelete}>
        Delete
      </button>
      <button type="button" className="button button--icon" aria-label="Clear selection" title="Clear selection (Esc)" onClick={onClear}>
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="m4 4 8 8M12 4l-8 8" />
        </svg>
      </button>
    </div>
  );
}
