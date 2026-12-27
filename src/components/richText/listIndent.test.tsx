import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RichDoc } from '../../lib/richDoc';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const p = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const pre = { type: 'codeBlock', content: [{ type: 'text', text: 'code' }] };
const li = (...content: object[]) => ({ type: 'listItem', content });
const ul = (...content: object[]) => ({ type: 'bulletList', content });

function open(...content: object[]) {
  const onChange = vi.fn();
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content }} onChange={onChange} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  const find = (match: (node: { text?: string; type: { name: string } }) => boolean) => {
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      if (match(node)) at = pos;
    });
    return at;
  };
  return {
    box,
    selectBlock: () => editor.commands.setNodeSelection(find((n) => n.type.name === 'codeBlock')),
    cursorIn: (text: string, offset: number) => editor.commands.setTextSelection(find((n) => n.text === text) + offset),
    tab: (shiftKey = false) => fireEvent.keyDown(box, { key: 'Tab', keyCode: 9, shiftKey }),
    level: () => box.querySelector('ul')?.getAttribute('data-indent') ?? null,
    saved: () => onChange.mock.lastCall![0].doc as RichDoc,
  };
}

describe('the first bullet of a list', () => {
  it('indents with its whole list when it is a selected code block, and comes back', () => {
    const { box, selectBlock, tab, level } = open(p('text'), ul(li(pre), li(p('two'))));
    selectBlock();
    tab();
    tab();
    expect(level()).toBe('2');
    tab(true);
    expect(level()).toBe('1');
    tab(true);
    expect(level()).toBeNull();
    expect(box.querySelectorAll('ul > li')).toHaveLength(2);
    tab(true);
    expect(box.querySelector('p + pre')).toBeTruthy();
  });

  it('indents when it is text too, and stays indented once saved', () => {
    const { cursorIn, tab, level, saved } = open(ul(li(p('one')), li(p('two'))));
    cursorIn('one', 1);
    tab();
    expect(level()).toBe('1');
    const doc = saved();
    cleanup();
    expect(open(...(doc.content as object[])).level()).toBe('1');
  });

  it('leaves the others going under the one above', () => {
    const { box, cursorIn, tab, level } = open(ul(li(p('one')), li(p('two'))));
    cursorIn('two', 1);
    tab();
    expect(level()).toBeNull();
    expect(box.querySelector('ul ul > li')?.textContent).toBe('two');
  });
});

describe('Tab inside the code of a bullet', () => {
  it('indents the code, and Shift+Tab takes that back', () => {
    const { box, cursorIn, tab } = open(ul(li(p('one')), li(pre)));
    cursorIn('code', 2);
    tab();
    expect(box.querySelector('pre')?.textContent).toBe('co    de');
    expect(box.querySelector('ul ul')).toBeNull();
    tab(true);
    expect(box.querySelectorAll('ul > li')).toHaveLength(2);
  });

  it('moves the bullet from the very start of the code', () => {
    const { box, cursorIn, tab } = open(ul(li(p('one')), li(pre)));
    cursorIn('code', 0);
    tab();
    expect(box.querySelector('ul ul > li > pre')?.textContent).toBe('code');
  });
});
