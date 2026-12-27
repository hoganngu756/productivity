import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

const p = (text = '') => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] });
const pre = (text = '') => ({ type: 'codeBlock', content: text ? [{ type: 'text', text }] : [] });
const li = (...content: object[]) => ({ type: 'listItem', content });
const ul = (...content: object[]) => ({ type: 'bulletList', content });
const KEYS: Record<string, number> = { Enter: 13, Tab: 9, Backspace: 8, ArrowDown: 40 };

function open(...content: object[]) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  /** Where the `nth` block of text starts. */
  const start = (nth: number) => {
    const starts: number[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.isTextblock) starts.push(pos + 1);
    });
    return starts[nth];
  };
  return {
    box,
    editor,
    start,
    put: (nth: number, offset = 0) => editor.commands.setTextSelection(start(nth) + offset),
    select: (from: number, to: number) => editor.commands.setTextSelection({ from, to }),
    selectBlock: (nth: number) => editor.commands.setNodeSelection(start(nth) - 1),
    press: (key: string, more = {}) => fireEvent.keyDown(box, { key, keyCode: KEYS[key], ...more }),
    code: () => [...box.querySelectorAll('pre')].map((el) => el.textContent),
  };
}

describe('the / menu', () => {
  const pick = async (note: ReturnType<typeof open>, typed: string, key = 'Enter') => {
    await act(async () => void note.editor.commands.insertContent(typed));
    await waitFor(() => expect(screen.getByRole('listbox')).toBeTruthy());
    act(() => void note.press(key));
  };

  it.each(['Enter', 'Tab'])('makes a bullet a code block with %s', async (key) => {
    const note = open(ul(li(p('one')), li(p())));
    note.put(1);
    await pick(note, '/code', key);
    expect(note.box.querySelectorAll('ul > li')).toHaveLength(2);
    expect(note.box.querySelector('ul > li + li > pre')?.textContent).toBe('');
  });

  it.each([
    ['/codeblock', 'pre'],
    ['/code block', 'pre'],
    ['/Code-Block', 'pre'],
    ['/bulletlist', 'ul'],
    ['/bullet list', 'ul'],
    ['/numbered list', 'ol'],
    ['/heading2', 'h2'],
    ['/heading 2', 'h2'],
    ['/key idea', '[data-callout="idea"]'],
    ['/hr', 'hr'],
  ])('knows %s', async (typed, made) => {
    const note = open(p());
    note.put(0);
    await pick(note, typed);
    expect(note.box.querySelector(made)).toBeTruthy();
    expect(note.box.textContent).not.toContain('/');
  });

  it('stays away from a slash used as a slash', async () => {
    const note = open(p());
    note.put(0);
    await act(async () => void note.editor.commands.insertContent('either / or'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('keys in a code bullet', () => {
  it('go down to the next bullet without adding a line', () => {
    const { box, editor, put, press, start } = open(ul(li(pre('code')), li(p('next'))));
    put(0, 4);
    press('ArrowDown');
    expect(editor.state.selection.from).toBe(start(1));
    expect(box.querySelectorAll('li p')).toHaveLength(1);
  });

  it('add a line with Shift+Enter too', () => {
    const { code, put, press } = open(ul(li(pre('code'))));
    put(0, 4);
    press('Enter', { shiftKey: true });
    expect(code()).toEqual(['code\n']);
  });

  it.each([['```', ''], ['```py', 'python']])('make one from %s and Enter', (typed, language) => {
    const { box, editor, put, press } = open(ul(li(p('one')), li(p(typed))));
    put(1, typed.length);
    press('Enter');
    expect(box.querySelectorAll('ul > li')).toHaveLength(2);
    expect(box.querySelector('li + li > pre')?.textContent).toBe('');
    expect(editor.getAttributes('codeBlock').language ?? '').toBe(language);
  });

  it('turn an empty one back into a text bullet with Backspace', () => {
    const { box, put, press } = open(ul(li(p('one')), li(pre())));
    put(1);
    press('Backspace');
    expect(box.querySelector('pre')).toBeNull();
    expect(box.querySelectorAll('ul > li')).toHaveLength(2);
  });
});

describe('Tab with a selection', () => {
  it('indents every line it touches, again and again, and Shift+Tab takes it back', () => {
    const { code, select, press } = open(pre('ab\ncd\nef'));
    select(2, 5);
    press('Tab');
    press('Tab');
    expect(code()).toEqual(['        ab\n        cd\nef']);
    press('Tab', { shiftKey: true });
    press('Tab', { shiftKey: true });
    expect(code()).toEqual(['ab\ncd\nef']);
  });

  it('keeps what is selected past the end of the code', () => {
    const { box, code, select, start, press } = open(pre('ab'), p('after'));
    select(start(0) + 1, start(1) + 2);
    press('Tab');
    press('Tab', { shiftKey: true });
    expect(code()).toEqual(['ab']);
    expect(box.querySelector('pre + p')?.textContent).toBe('after');
  });

  it('indents the bullets when it covers several, code first', () => {
    const { box, select, start, press } = open(ul(li(p('one')), li(pre('ab')), li(p('two'))));
    select(start(1) + 1, start(2) + 2);
    press('Tab');
    expect(box.querySelectorAll('ul ul > li')).toHaveLength(2);
    press('Tab', { shiftKey: true });
    expect(box.querySelector('ul ul')).toBeNull();
  });
});

describe('a selected code block', () => {
  it('is not replaced by typing', () => {
    const { code, editor, selectBlock } = open(ul(li(pre('ab'))));
    selectBlock(0);
    const { view } = editor;
    expect(view.someProp('handleTextInput', (f) => f(view, view.state.selection.from, view.state.selection.to, 'Z', () => view.state.tr))).toBe(true);
    expect(code()).toEqual(['ab']);
  });

  it('is kept by Shift+Enter', () => {
    const { code, selectBlock, press } = open(ul(li(pre('ab'))), pre('cd'));
    for (const nth of [0, 1]) {
      selectBlock(nth);
      press('Enter', { shiftKey: true });
    }
    expect(code()).toContain('ab');
    expect(code()).toContain('cd');
  });

  it('leaves the bullet it is under where it is with Tab', () => {
    const { box, selectBlock, press } = open(ul(li(p('one')), li(p('two'), pre('ab'))));
    selectBlock(2);
    press('Tab');
    expect(box.querySelector('ul ul')).toBeNull();
  });

  it('gets a new bullet below it with Enter', () => {
    const { box, selectBlock, press, editor } = open(ul(li(pre('ab')), li(p('two'))));
    selectBlock(0);
    press('Enter');
    editor.commands.insertContent('new');
    expect([...box.querySelectorAll('ul > li')].map((el) => el.textContent)).toEqual(['ab', 'new', 'two']);
  });
});
