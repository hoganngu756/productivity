import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

function open(block: object) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content: [block] }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const { editor } = box as unknown as { editor: Editor };
  /** One key at a time, as the browser reports them. */
  const type = (text: string) =>
    act(() => {
      for (const char of text) {
        const { from, to } = editor.state.selection;
        const insert = () => editor.state.tr.insertText(char, from, to);
        const { view } = editor;
        if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, char, insert))) view.dispatch(insert());
      }
    });
  return { box, editor, type, first: () => editor.state.doc.firstChild!.textContent };
}

describe('typing -->', () => {
  it('makes an arrow', () => {
    const note = open({ type: 'paragraph' });
    note.type('a --> b');
    expect(note.first()).toBe('a → b');
  });

  it('keeps the formatting around it', () => {
    const note = open({ type: 'paragraph', content: [{ type: 'text', text: 'a ', marks: [{ type: 'bold' }] }] });
    note.editor.commands.setTextSelection(3);
    note.type('-->');
    expect(note.box.querySelector('strong')?.textContent).toBe('a →');
  });

  it('is put back by Backspace', () => {
    const note = open({ type: 'paragraph' });
    note.type('a -->');
    expect(note.first()).toBe('a →');
    fireEvent.keyDown(note.box, { key: 'Backspace', keyCode: 8 });
    expect(note.first()).toBe('a -->');
  });

  it('stays as typed in a code block', () => {
    const note = open({ type: 'codeBlock' });
    note.editor.commands.setTextSelection(1);
    note.type('i-->0');
    expect(note.first()).toBe('i-->0');
  });

  it('stays as typed in inline code', () => {
    const note = open({ type: 'paragraph', content: [{ type: 'text', text: 'i', marks: [{ type: 'code' }] }] });
    note.editor.commands.setTextSelection(2);
    note.type('-->0');
    expect(note.first()).toBe('i-->0');
  });
});
