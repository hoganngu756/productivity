import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const pre = (text: string) => ({ type: 'codeBlock', content: [{ type: 'text', text }] });
const li = (first: object) => ({ type: 'listItem', content: [first] });

/** Opens a list with the cursor at the end of `at`. */
function open(at: string, ...content: object[]) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc' as const, content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  editor.state.doc.descendants((node, pos) => {
    if (node.text === at) editor.commands.setTextSelection(pos + node.nodeSize);
  });
  /** False when the key was handled, so that the browser doesn't move the focus. */
  const tab = (shiftKey = false) => fireEvent.keyDown(box, { key: 'Tab', keyCode: 9, shiftKey });
  return { box, editor, tab };
}

describe('Tab in a list', () => {
  it('indents a bullet under one that begins with code', () => {
    const { box, tab } = open('next', { type: 'bulletList', content: [li(pre('code')), li(p('next'))] });
    tab();
    expect(box.querySelector('li > pre + ul > li > p')?.textContent).toBe('next');
  });

  it('indents a third level under an indented bullet that begins with code', () => {
    const inner = { type: 'bulletList', content: [li(pre('code')), li(p('next'))] };
    const { box, tab } = open('next', { type: 'bulletList', content: [{ type: 'listItem', content: [p('one'), inner] }] });
    tab();
    expect(box.querySelector('ul ul > li > pre + ul > li > p')?.textContent).toBe('next');
  });

  it('stays in the text when there is nothing left to indent', () => {
    const { tab } = open('one', { type: 'bulletList', content: [li(p('one'))] }, pre('code'));
    expect(tab()).toBe(false);
    expect(tab(true)).toBe(false);
  });

  it('still leaves the text after Escape', () => {
    const { box, tab } = open('one', { type: 'bulletList', content: [li(p('one'))] });
    fireEvent.keyDown(box, { key: 'Escape', keyCode: 27 });
    expect(tab()).toBe(true);
  });
});

describe('⌘] and ⌘[', () => {
  const items = { type: 'bulletList', content: [li(p('one')), li(p('two'))] };
  // Ctrl is what "Mod" means away from a Mac, as in these tests.
  const press = (box: Element, key: string) => fireEvent.keyDown(box, { key, ctrlKey: true });

  it('indent and outdent a bullet', () => {
    const { box } = open('two', items);
    expect(press(box, ']')).toBe(false);
    expect(box.querySelector('ul ul > li')?.textContent).toBe('two');
    expect(press(box, '[')).toBe(false);
    expect(box.querySelector('ul ul')).toBeNull();
  });

  it('never go to the browser, which would leave the page', () => {
    const { box } = open('one', items);
    expect(press(box, ']')).toBe(false);
    expect(press(box, '[')).toBe(false);
  });
});
