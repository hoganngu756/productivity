import type { Editor } from '@tiptap/core';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

function open() {
  render(<RichTextEditor label="Note" text="" doc={null} onChange={vi.fn()} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  const paste = (data: Record<string, string>) =>
    fireEvent.paste(box, { clipboardData: { getData: (type: string) => data[type] ?? '', files: [], types: Object.keys(data) } });
  return { box, editor, paste };
}

const REPLY = [
  '## Costs',
  '',
  '| Structure | Lookup |',
  '|---|:---:|',
  '| Array | **O(1)** |',
  '| Hash map | O(1) |',
].join('\n');

describe('pasting a table written in Markdown', () => {
  it('makes a real table, with the formatting around and in it', () => {
    const { box, paste } = open();
    paste({ 'text/plain': REPLY });
    expect(box.querySelectorAll('tr')).toHaveLength(3);
    expect(box.querySelector('th')?.textContent).toBe('Structure');
    expect(box.querySelector('td strong')?.textContent).toBe('O(1)');
    expect(box.querySelector('h2')?.textContent).toBe('Costs');
    expect(box.textContent).not.toContain('|');
  });

  it('works when the web page copy has no table of its own', () => {
    const { box, paste } = open();
    paste({ 'text/plain': REPLY, 'text/html': '<pre><span>| Structure | Lookup |</span></pre>' });
    expect(box.querySelectorAll('tr')).toHaveLength(3);
  });

  it('leaves it as written inside a code block', () => {
    const { box, editor, paste } = open();
    editor.commands.setCodeBlock();
    paste({ 'text/plain': REPLY });
    expect(box.querySelector('table')).toBeNull();
    expect(box.querySelector('pre')?.textContent).toContain('|---|');
  });

  it('leaves other text with bars in it alone', () => {
    const { box, paste } = open();
    paste({ 'text/plain': 'a | b\nplain\n---' });
    expect(box.querySelector('table')).toBeNull();
    expect(box.textContent).toContain('a | b');
  });
});
