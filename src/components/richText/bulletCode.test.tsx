import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const pre = { type: 'codeBlock', attrs: { language: 'python' }, content: [{ type: 'text', text: 'x = 1' }] };
const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

function open(...content: object[]) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc' as const, content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'codeBlock') editor.commands.setTextSelection(pos + 1);
  });
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  return { box, editor, press };
}

describe('a code block as a list item', () => {
  it.each([
    ['Bulleted list', 'ul > li > pre'],
    ['Numbered list', 'ol > li > pre'],
    ['Checklist', 'ul[data-type="taskList"] > li > div > pre'],
  ])('gets one from the %s button, and loses it again', (button, where) => {
    const { box, press } = open(pre);
    press(button);
    expect(box.querySelector(where)?.textContent).toBe('x = 1');
    press(button);
    expect(box.querySelector('li')).toBeNull();
    expect(box.querySelector('pre')?.textContent).toBe('x = 1');
  });

  it('joins the list above it', () => {
    const { box, press } = open({ type: 'bulletList', content: [{ type: 'listItem', content: [p('one')] }] }, pre);
    press('Bulleted list');
    expect(box.querySelectorAll('ul')).toHaveLength(1);
    expect(box.querySelectorAll('ul > li')).toHaveLength(2);
    expect(box.querySelector('ul > li + li > pre')?.textContent).toBe('x = 1');
  });

});
