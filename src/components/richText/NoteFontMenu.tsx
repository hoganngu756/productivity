import { NOTE_FONTS, setNoteFont, useNoteFont, type NoteFont } from '../../lib/noteFont';
import { Menu } from '../Menu';

const LABELS: Record<NoteFont, string> = {
  default: 'Default',
  serif: 'Serif',
  mono: 'Mono',
  clean: 'Clean',
  technical: 'Technical',
  rounded: 'Rounded',
  book: 'Book',
  handwritten: 'Handwritten',
};

/** The font for all notes, each choice shown in itself, as Notion does. */
export function NoteFontMenu() {
  const font = useNoteFont();
  return (
    <Menu
      label={`Font: ${LABELS[font]}`}
      buttonClass="toolbar__button toolbar__font"
      // The toolbar scrolls, which would cut the menu off.
      floating
      fromStart
      icon={<span aria-hidden="true">Aa</span>}
      items={NOTE_FONTS.map((value) => ({
        label: LABELS[value],
        preview: (
          <span className="font-sample" data-font={value}>
            Ag
          </span>
        ),
        checked: value === font,
        onSelect: () => void setNoteFont(value),
      }))}
    />
  );
}
