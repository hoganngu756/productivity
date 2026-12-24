interface Props {
  /** Names the field, and stands in it while it's empty. */
  label: string;
  value: string;
  /** Focused when the page opens. */
  focusFirst: boolean;
  onChange: (value: string) => void;
  onEnter: () => void;
}

/** A page's title, written where it is shown. It wraps, but has no line breaks of its own. */
export const TitleField = ({ label, value, focusFirst, onChange, onEnter }: Props) => (
  // A hidden copy of the text gives the field its height.
  <div className="title-field" data-value={value}>
    <textarea
      rows={1}
      aria-label={label}
      placeholder={label}
      data-focus-first={focusFirst || undefined}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
        e.preventDefault();
        onEnter();
      }}
    />
  </div>
);
