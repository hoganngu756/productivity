import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { RichDoc } from '../../lib/richDoc';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const words = (text: string, font?: string) => ({ type: 'text', text, ...(font && { marks: [{ type: 'font', attrs: { name: font } }] }) });
const docOf = (...content: object[]) => ({ type: 'doc', content }) as unknown as RichDoc;
const line = (...content: object[]) => ({ type: 'paragraph', content });

function open(doc: RichDoc) {
  const onChange = vi.fn();
  render(<RichTextEditor label="Note" text="as plain text" doc={doc} onChange={onChange} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const { editor } = box as unknown as { editor: Editor };
  return {
    box,
    editor,
    select: (from: number, to = from) => act(() => void editor.commands.setTextSelection({ from, to })),
    saved: () => (onChange.mock.lastCall![0] as { doc: RichDoc }).doc,
  };
}
const button = () => screen.getByRole('button', { name: /^Font/ });
const pick = (name: string) => {
  fireEvent.click(button());
  fireEvent.click(screen.getByRole('menuitemradio', { name }));
};

it('changes the font of the selected text only', () => {
  const { box, select, saved } = open(docOf(line(words('one two'))));
  select(1, 4);
  expect(button().textContent).toBe('Default');
  pick('Times New Roman');
  expect(saved()).toEqual(docOf(line(words('one', 'times'), words(' two'))));
  expect(box.querySelector('[data-text-font="times"]')?.textContent).toBe('one');
  expect(button().textContent).toBe('Times New Roman');
  // Another one takes its place.
  pick('Lora');
  expect(saved()).toEqual(docOf(line(words('one', 'book'), words(' two'))));
  pick('Default');
  expect(saved()).toEqual(docOf(line(words('one two'))));
});

it('lists the fonts, each written in itself', () => {
  open(docOf(line(words('one', 'handwritten'))));
  fireEvent.click(button());
  const items = screen.getAllByRole('menuitemradio');
  expect(items.map((el) => el.textContent)).toEqual([
    'Default', 'Georgia', 'Times New Roman', 'Mono', 'Inter', 'IBM Plex', 'Nunito', 'Lora', 'Kalam',
  ]);
  expect(items[2].dataset.textFont).toBe('times');
});

it('shows the font at the cursor, and says when the selection has several', () => {
  const { select } = open(docOf(line(words('one', 'handwritten'), words(' two'))));
  select(2);
  expect(button().textContent).toBe('Kalam');
  expect(button().getAttribute('aria-label')).toBe('Font: Kalam');
  select(6);
  expect(button().textContent).toBe('Default');
  select(2, 7);
  expect(button().textContent).toBe('Mixed');
  fireEvent.click(button());
  expect(screen.queryByRole('menuitemradio', { checked: true })).toBeNull();
});

it('without a selection, goes on in the font picked', () => {
  const { editor, select, saved } = open(docOf(line(words('one'))));
  select(4);
  pick('Georgia');
  expect(button().textContent).toBe('Georgia');
  act(() => editor.view.dispatch(editor.state.tr.replaceSelectionWith(editor.schema.text('!'), true)));
  expect(saved()).toEqual(docOf(line(words('one'), words('!', 'serif'))));
});

it('has none to pick in code, which keeps its own', () => {
  const { select } = open(docOf({ type: 'codeBlock', attrs: { language: 'python' }, content: [words('x = 1')] }, line()));
  select(2);
  expect((button() as HTMLButtonElement).disabled).toBe(true);
});

it('opens text in a font it doesn’t know, in the default one', () => {
  const { box, select } = open(docOf(line(words('one', 'comic'))));
  expect(box.textContent).toBe('one');
  select(2);
  expect(button().textContent).toBe('Default');
});
