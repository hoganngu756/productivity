import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

type Json = { type: string; content?: Json[]; text?: string; attrs?: Record<string, unknown> };

const p = (text: string): Json => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] });
const pre = (text: string): Json => ({ type: 'codeBlock', content: [{ type: 'text', text }] });
const li = (first: string | Json, ...rest: Json[]): Json => ({
  type: 'listItem',
  content: [typeof first === 'string' ? p(first) : first, ...rest],
});
const ul = (...content: Json[]): Json => ({ type: 'bulletList', content });
const task = (text: string): Json => ({ type: 'taskItem', attrs: { checked: false }, content: [p(text)] });
const tasks = (...content: Json[]): Json => ({ type: 'taskList', content });

/** What is in it, a line each: spaces for the lists it is in and how far those are moved in, and "-" for a bullet. */
function outline(node: Json, depth = 0, bullet = false): string[] {
  if (node.type === 'paragraph' || node.type === 'codeBlock') {
    const text = node.content?.[0]?.text ?? '';
    return text ? ['  '.repeat(Math.max(depth - 1, 0)) + (bullet ? '- ' : '') + text] : [];
  }
  const inside = node.type.endsWith('List') ? depth + 1 + Number(node.attrs?.indent ?? 0) : depth;
  return (node.content ?? []).flatMap((child, i) => outline(child, inside, node.type.endsWith('Item') && i === 0));
}

function open(...content: Json[]) {
  render(<RichTextEditor label="Note" text="" doc={{ type: 'doc', content }} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  const start = (text: string) => {
    let at = -1;
    editor.state.doc.descendants((node, pos) => {
      if (node.text === text) at = pos;
    });
    return at;
  };
  return {
    editor,
    select: (from: string, to: string) => editor.commands.setTextSelection({ from: start(from), to: start(to) + to.length }),
    selectUpTo: (from: string, to: string) => editor.commands.setTextSelection({ from: start(from), to: start(to) }),
    tab: () => fireEvent.keyDown(box, { key: 'Tab', keyCode: 9 }),
    back: () => fireEvent.keyDown(box, { key: 'Tab', keyCode: 9, shiftKey: true }),
    lines: () => outline(editor.getJSON() as Json),
  };
}

describe('Tab with several list items selected', () => {
  it('indents them all, again and again, and Shift+Tab takes it back', () => {
    const { select, tab, back, lines } = open(ul(li('a'), li('b'), li('c'), li('d')));
    select('b', 'c');
    tab();
    expect(lines()).toEqual(['- a', '  - b', '  - c', '- d']);
    tab();
    expect(lines()).toEqual(['- a', '    - b', '    - c', '- d']);
    back();
    back();
    expect(lines()).toEqual(['- a', '- b', '- c', '- d']);
  });

  it('does so when they are not equally deep', () => {
    const { select, tab, back, lines } = open(ul(li('x', ul(li('a'), li('b'))), li('c'), li('d')));
    select('b', 'c');
    tab();
    expect(lines()).toEqual(['- x', '  - a', '    - b', '  - c', '- d']);
    back();
    expect(lines()).toEqual(['- x', '  - a', '  - b', '- c', '- d']);
  });

  it('keeps the bullet of those that are out as far as they go, while others still move', () => {
    const { select, back, lines } = open(ul(li('x', ul(li('a'), li('b'))), li('c')));
    select('b', 'c');
    back();
    expect(lines()).toEqual(['- x', '  - a', '- b', '- c']);
  });

  it('does so with text selected around them, and in more than one list', () => {
    const { select, tab, back, lines } = open(p('text'), ul(li('a'), li('b')), p('more'), tasks(task('c'), task('d')));
    select('text', 'd');
    tab();
    expect(lines()).toEqual(['text', '  - a', '  - b', 'more', '  - c', '  - d']);
    back();
    back();
    expect(lines()).toEqual(['text', '- a', '- b', 'more', '- c', '- d']);
  });

  it('does so with everything selected', () => {
    const { editor, tab, lines } = open(ul(li('a'), li('b')));
    editor.commands.selectAll();
    tab();
    expect(lines()).toEqual(['  - a', '  - b']);
  });

  it('does so when the first is code', () => {
    const { select, tab, back, lines } = open(ul(li(pre('code')), li('b')));
    select('code', 'b');
    tab();
    expect(lines()).toEqual(['  - code', '  - b']);
    back();
    expect(lines()).toEqual(['- code', '- b']);
  });

  it('leaves the one the selection only reaches the start of', () => {
    const { selectUpTo, tab, lines } = open(ul(li('a'), li('b'), li('c'), li('d')));
    selectUpTo('b', 'd');
    tab();
    expect(lines()).toEqual(['- a', '  - b', '  - c', '- d']);
  });

  it('is undone in one go, and keeps them selected', () => {
    const { editor, select, tab, lines } = open(ul(li('x', ul(li('a'), li('b'))), li('c')));
    select('b', 'c');
    tab();
    const { from, to } = editor.state.selection;
    expect(editor.state.doc.textBetween(from, to, '|')).toBe('b|c');
    editor.commands.undo();
    expect(lines()).toEqual(['- x', '  - a', '  - b', '- c']);
  });
});
