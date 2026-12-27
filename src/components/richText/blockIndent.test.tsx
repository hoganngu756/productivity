import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const pre = { type: 'codeBlock', content: [{ type: 'text', text: 'code' }] };
const li = (...content: object[]) => ({ type: 'listItem', content });
const ul = (...content: object[]) => ({ type: 'bulletList', content });

/** Opens with the whole code block selected, as a click beside it leaves it. */
function open(...content: object[]) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc' as const, content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'codeBlock') editor.commands.setNodeSelection(pos);
  });
  const tab = (shiftKey = false) => fireEvent.keyDown(box, { key: 'Tab', keyCode: 9, shiftKey });
  return { box, editor, tab };
}

describe('a selected code block', () => {
  it('goes under the bullet above with Tab, without a bullet of its own, and back with Shift+Tab', () => {
    const { box, tab } = open(ul(li(p('one'))), pre);
    tab();
    expect(box.querySelector('ul > li > p + pre')?.textContent).toBe('code');
    expect(box.querySelectorAll('li')).toHaveLength(1);
    tab(true);
    expect(box.querySelector('ul + pre')?.textContent).toBe('code');
  });

  it('goes a level deeper each time there is a deeper bullet above', () => {
    const { box, tab } = open(ul(li(p('one'), ul(li(p('two'))))), pre);
    tab();
    expect(box.querySelector('ul > li > ul + pre')).toBeTruthy();
    tab();
    expect(box.querySelector('ul ul > li > p + pre')).toBeTruthy();
    tab(true);
    tab(true);
    expect(box.querySelector('ul + pre')?.parentElement).toBe(box);
  });

  it('splits the list when it comes out from the middle of one', () => {
    const { box, tab } = open(ul(li(p('one'), pre), li(p('two'))));
    tab(true);
    expect(box.querySelector('ul + pre + ul')?.textContent).toBe('two');
  });

  it('takes along what follows it in its item, so that nothing changes places', () => {
    const { box, tab } = open(ul(li(p('one'), pre, p('after')), li(p('two'))));
    tab(true);
    expect([...box.children].map((el) => el.textContent)).toEqual(['one', 'code', 'after', 'two', '']);
  });

  it('moves with its bullet when it has one', () => {
    const { box, tab } = open(ul(li(p('one')), li(pre)));
    tab();
    expect(box.querySelector('ul ul > li > pre')).toBeTruthy();
    tab(true);
    expect(box.querySelector('ul ul')).toBeNull();
    expect(box.querySelectorAll('li')).toHaveLength(2);
  });

  it('moves with ⌘] and back with ⌘[', () => {
    const { box } = open(ul(li(p('one'))), pre);
    fireEvent.keyDown(box, { key: ']', ctrlKey: true });
    expect(box.querySelector('li > p + pre')).toBeTruthy();
    fireEvent.keyDown(box, { key: '[', ctrlKey: true });
    expect(box.querySelector('ul + pre')).toBeTruthy();
  });

  it('is selected by clicking beside it', () => {
    const { box, editor } = open(p('before'), pre);
    editor.commands.setTextSelection(1);
    const code = box.querySelector('pre')!;
    code.getBoundingClientRect = () => ({ top: 100, bottom: 140, left: 50, right: 400 }) as DOMRect;
    fireEvent.mouseDown(box, { button: 0, clientX: 20, clientY: 120 });
    expect((editor.state.selection as { node?: { type: { name: string } } }).node?.type.name).toBe('codeBlock');
  });
});
