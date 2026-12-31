import { NOTE_FONTS, setNoteFont, useNoteFont, type NoteFont } from '../../lib/noteFont';
import type { MenuItem } from '../Menu';

const NAMES: Record<NoteFont, string> = {
  default: 'Default',
  serif: 'Georgia',
  times: 'Times New Roman',
  mono: 'Mono',
  clean: 'Inter',
  technical: 'IBM Plex',
  rounded: 'Nunito',
  book: 'Lora',
  handwritten: 'Kalam',
};

/** For the "..." menu of a page you write on: the font for all notes, each choice shown in itself. What follows in the menu starts a group of its own. */
export function useNoteFontItems(): MenuItem[] {
  const font = useNoteFont();
  return NOTE_FONTS.map((value, i) => ({
    label: NAMES[value],
    group: i === 0 ? 'Font for all notes' : undefined,
    preview: (
      <span className="font-sample" data-font={value}>
        Ag
      </span>
    ),
    checked: value === font,
    onSelect: () => void setNoteFont(value),
  }));
}
