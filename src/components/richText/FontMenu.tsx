import type { Editor } from '@tiptap/core';
import { NOTE_FONTS, NOTE_FONT_NAMES, type NoteFont } from '../../lib/noteFont';
import { Menu } from '../Menu';
import { setFont } from './textFont';

interface Props {
  editor: Editor;
  /** Null when the selected text has several. */
  font: NoteFont | null;
  disabled: boolean;
}

/** Names the font of the selected text and changes it, as in Google Docs. */
export function FontMenu({ editor, font, disabled }: Props) {
  const name = font ? NOTE_FONT_NAMES[font] : 'Mixed';
  return (
    <Menu
      label={`Font: ${name}`}
      buttonClass="toolbar__font"
      buttonProps={{ title: 'Font', disabled }}
      // The toolbar scrolls, which would cut the menu off.
      floating
      fromStart
      icon={<span>{name}</span>}
      items={NOTE_FONTS.map((value) => ({
        label: NOTE_FONT_NAMES[value],
        font: value,
        checked: value === font,
        onSelect: () => setFont(editor, value),
      }))}
    />
  );
}
