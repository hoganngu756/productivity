import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RichDoc } from '../../lib/richDoc';
import RichTextEditor from './RichTextEditor';

afterEach(cleanup);

function open(body: string, doc: RichDoc | null = null, oldFormat: 'markdown' | 'plain' = 'markdown') {
  const onChange = vi.fn();
  const view = render(<RichTextEditor label="Note" text={body} oldFormat={oldFormat} doc={doc} onChange={onChange} />);
  const box = screen.getByRole('textbox', { name: 'Note' });
  const editor = (box as unknown as { editor: Editor }).editor;
  return { ...view, box, editor, onChange, last: () => onChange.mock.lastCall![0] as { text: string; doc: RichDoc } };
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });

const MARKDOWN = [
  '#### When',
  '',
  'Use **often**[^1]',
  '',
  '- one',
  '- [x] done',
  '',
  '```py',
  'def f():',
  '    return "#### x[^1]"',
  '```',
  '',
  '| Op | Cost |',
  '| - | - |',
  '| get | O(1) |',
  '',
  '[^1]: Footnote',
].join('\n');

describe('RichTextEditor', () => {
  it('opens a note written in Markdown as formatted text, and saves nothing until you edit', () => {
    const { box, onChange } = open(MARKDOWN);
    const note = within(box);
    expect(note.getByRole('heading', { name: 'When', level: 3 })).toBeTruthy();
    expect(note.getByText('often').tagName).toBe('STRONG');
    expect((note.getByRole('checkbox') as HTMLInputElement).checked).toBe(true);
    expect(note.getByText('O(1)').closest('td')).toBeTruthy();
    // Things the editor has no format for stay as text.
    expect(box.textContent).toContain('[^1]: Footnote');
    expect(box.querySelector('pre')?.textContent).toBe('def f():\n    return "#### x[^1]"');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens text from a plain text box line by line, exactly as typed', () => {
    const typed = '# not a heading\ndp[i] = a*b*c\n    indented\n\n- [link](x) <b>';
    const { box, onChange } = open(typed, null, 'plain');
    expect([...box.children].map((el) => el.tagName + ' ' + el.textContent)).toEqual(
      typed.split('\n').map((line) => `P ${line}`),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not count clicking into a note as editing it', () => {
    for (const body of ['- a list', '```py\nx = 1\n```', '| A |\n| - |\n| 1 |']) {
      const { editor, onChange } = open(body);
      act(() => void editor.commands.setTextSelection(3));
      act(() => void editor.commands.focus('end'));
      expect(onChange).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('reopens exactly what was saved', () => {
    const first = open('');
    act(() => void first.editor.commands.setContent('<h2>A</h2><p></p><p></p><p>* not a list</p>'));
    const saved = first.last();
    expect(saved.text).toBe('A\n* not a list');
    cleanup();
    const again = open(saved.text, structuredClone(saved.doc));
    expect(again.editor.getJSON()).toEqual(saved.doc);
  });

  it('formats from the toolbar and shows what is on', () => {
    const { box, editor, last } = open('hello');
    act(() => void editor.commands.selectAll());
    click('Bold');
    expect(box.querySelector('strong')?.textContent).toBe('hello');
    expect(screen.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true');
    pick('Text style', '2');
    expect(within(box).getByRole('heading', { level: 2 })).toBeTruthy();
    pick('Text style', '0');
    click('Checklist');
    fireEvent.click(within(box).getByRole('checkbox'));
    expect(JSON.stringify(last().doc)).toContain('"checked":true');
  });

  it('colors code and lets you change its language', () => {
    const { box, editor } = open('def f(): pass');
    act(() => void editor.commands.setTextSelection(3));
    click('Code block');
    expect((screen.getByRole('combobox', { name: 'Code language' }) as HTMLSelectElement).value).toBe('python');
    expect(box.querySelector('.code-keyword')?.textContent).toBe('def');
    pick('Code language', '');
    expect(box.querySelector('.code-keyword')).toBeNull();
    click('Code block');
    expect(screen.queryByRole('combobox', { name: 'Code language' })).toBeNull();
  });

  it('adds a link, and refuses one that is not a web address', () => {
    const { box, editor } = open('guide');
    act(() => void editor.commands.selectAll());
    click('Link');
    const link = () => screen.getByRole('textbox', { name: 'Web address' });
    fireEvent.change(link(), { target: { value: 'javascript:alert(1)' } });
    click('Save');
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.change(link(), { target: { value: 'example.com' } });
    click('Save');
    expect(box.querySelector('a')?.getAttribute('href')).toBe('https://example.com/');
    expect(box.textContent).toBe('guide');
  });

  it('offers to open a web link, but never a script link from an old or imported note', () => {
    const linked = (href: string) =>
      ({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'guide', marks: [{ type: 'link', attrs: { href } }] }] }],
      }) as unknown as RichDoc;
    const openLink = () => screen.queryByText('Open link')?.getAttribute('href') ?? null;
    const cases: [string, RichDoc | null, string | null][] = [
      ['guide', linked('https://example.com/a'), 'https://example.com/a'],
      ['guide', linked('javascript:alert(1)'), null],
      ['guide', linked(' JavaScript:alert(1)'), null],
      ['[guide](javascript:alert(1))', null, null],
    ];
    for (const [body, doc, expected] of cases) {
      const { editor } = open(body, doc);
      act(() => void editor.commands.setTextSelection(3));
      expect(openLink()).toBe(expected);
      cleanup();
    }
  });

  it('adds a table and edits its rows', () => {
    const { box } = open('');
    click('Table');
    const rows = () => box.querySelectorAll('tr').length;
    const before = rows();
    click('Table options');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add row' }));
    expect(rows()).toBe(before + 1);
    click('Table options');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete table' }));
    expect(rows()).toBe(0);
  });

  it('shows a change from another tab without saving it again', () => {
    const { box, rerender, onChange } = open('old');
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'new' }] }] } as const;
    rerender(<RichTextEditor label="Note" text="new" doc={doc as unknown as RichDoc} onChange={onChange} />);
    expect(box.textContent).toBe('new');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never makes pasted HTML or script links live, and survives a damaged document', () => {
    const { box } = open('<img src=x onerror="alert(1)"> <script>alert(1)</script>\n\n[bad](javascript:alert(1))');
    expect(box.querySelector('script, [onerror]')).toBeNull();
    expect(box.querySelector('a')?.getAttribute('href') ?? '').not.toMatch(/javascript/);
    cleanup();
    const damaged = { type: 'doc', content: [{ type: 'nonsense' }] } as unknown as RichDoc;
    expect(open('the text', damaged).box.textContent).toBe('the text');
  });
});
