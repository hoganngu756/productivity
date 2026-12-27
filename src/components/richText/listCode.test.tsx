import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

function open(list: string, item = 'listItem') {
  const items = (text: string, nested?: object) => ({
    type: item,
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }, ...(nested ? [nested] : [])],
  });
  const doc = {
    type: 'doc' as const,
    content: [{ type: list, content: [items('outer', { type: list, content: [items('inner')] })] }],
  };
  render(<RichTextEditor label="Note" text="" doc={doc} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  let end = 0;
  editor.state.doc.descendants((node, pos) => {
    if (node.text === 'inner') end = pos + node.nodeSize;
  });
  editor.commands.setTextSelection(end);
  return { box, editor };
}
const code = () => fireEvent.click(screen.getByRole('button', { name: 'Code block' }));

describe('a code block in an indented list', () => {
  it.each([
    ['bulletList', 'listItem', 'ul ul > li > pre'],
    ['orderedList', 'listItem', 'ol ol > li > pre'],
    ['taskList', 'taskItem', 'ul ul > li > div > pre'],
  ])('stays at its depth in a %s', (list, item, where) => {
    const { box } = open(list, item);
    code();
    expect(box.querySelector(where)?.textContent).toBe('inner');
  });

  it.each([
    ['bulletList', 'listItem', 'ul ul > li'],
    ['taskList', 'taskItem', 'ul ul > li > div'],
  ])('is left by pressing Enter on two empty lines, for the next item of a %s', (list, item, where) => {
    const { box, editor } = open(list, item);
    code();
    for (let i = 0; i < 3; i++) fireEvent.keyDown(box, { key: 'Enter', keyCode: 13 });
    editor.commands.insertContent('after');
    const items = box.querySelectorAll('ul ul > li');
    expect(items).toHaveLength(2);
    expect(box.querySelector(`${where} > pre`)?.textContent).toBe('inner');
    expect(items[1].querySelector('p')?.textContent).toBe('after');
  });

  it('takes new lines, and turns back into text in place', () => {
    const { box, editor } = open('bulletList');
    code();
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 13 });
    editor.commands.insertContent('more');
    expect(box.querySelector('ul ul > li > pre')?.textContent).toBe('inner\nmore');
    expect(box.querySelectorAll('li')).toHaveLength(2);
    code();
    expect(box.querySelector('ul ul > li > p')?.textContent).toContain('inner');
  });
});
