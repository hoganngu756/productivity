import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RichDoc } from '../../lib/richDoc';
import { ImagesContext, createImageStore, createMemoryRecords } from '../../lib/images';
import { prepareImage } from '../../lib/prepareImage';
import RichTextEditor from './RichTextEditor';

// So does drawing. This stands in for the canvas; `drawing` is what's on it.
const drawing = vi.hoisted(() => ({ from: null as Blob | null, dirty: false, text: 'API, Database', empty: false }));
vi.mock('./DiagramCanvas', () => ({
  default: ({ from, onReady }: { from: Blob | null; onReady: (canvas: unknown) => void }) => {
    useEffect(() => {
      drawing.from = from;
      onReady({
        isChanged: () => drawing.dirty,
        save: async () =>
          drawing.empty ? null : { blob: new Blob(['drawn'], { type: 'image/png' }), width: 300, height: 200, text: drawing.text },
      });
    }, []);
    return <div>canvas</div>;
  },
}));
// Reading pictures takes a real browser.
vi.mock('../../lib/prepareImage', () => ({ prepareImage: vi.fn() }));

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

  it('indents code with Tab, and leaves the text with Escape and then Tab', () => {
    const { box, editor } = open('```py\nx = 1\n```');
    act(() => void editor.commands.setTextSelection(1));
    /** Whether the browser is left to move the focus. */
    const press = (key: string, shiftKey = false) => fireEvent.keyDown(box, { key, shiftKey });
    expect(press('Tab')).toBe(false);
    expect(box.querySelector('pre')?.textContent).toBe('    x = 1');
    press('Escape');
    expect(press('Shift', true)).toBe(true);
    expect(press('Tab', true)).toBe(true);
    expect(box.querySelector('pre')?.textContent).toBe('    x = 1');
    // On something in the text, such as a section's button, Tab goes on to the next thing.
    const inside = box.querySelector('code')!;
    expect(fireEvent.keyDown(inside, { key: 'Tab' })).toBe(true);
    expect(box.querySelector('pre')?.textContent).toBe('    x = 1');
    // Only straight after Escape.
    press('Escape');
    press('ArrowLeft');
    expect(press('Tab')).toBe(false);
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

  it('opens the question blocks notes used to have as ordinary text, keeping all formatting', () => {
    const text = (t: string, ...marks: string[]) => ({ type: 'text', text: t, marks: marks.map((type) => ({ type })) });
    const doc = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 2 }, content: [text('Heaps')] },
        {
          type: 'question',
          attrs: { id: 'q' },
          content: [
            { type: 'questionPrompt', content: [text('Cost of '), text('push', 'bold')] },
            { type: 'questionAnswer', content: [{ type: 'codeBlock', attrs: { language: 'python' }, content: [text('log(n)')] }] },
          ],
        },
        { type: 'paragraph', content: [text('after')] },
      ],
    } as unknown as RichDoc;
    const { box, onChange } = open('plain', doc);
    expect([...box.children].map((el) => `${el.tagName} ${el.textContent}`)).toEqual([
      'H2 Heaps',
      'P Cost of push',
      'PRE log(n)',
      'P after',
    ]);
    expect(box.querySelector('strong')?.textContent).toBe('push');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('folds text into a section with a heading, and back', () => {
    const { box, editor, last } = open('hidden part');
    click('Collapsible section');
    act(() => void editor.commands.insertContent('Proof'));
    expect(box.querySelector('summary, [data-type="details"] summary')?.textContent).toBe('Proof');
    const section = box.querySelector('[data-type="detailsContent"]') as HTMLElement;
    expect(section.textContent).toBe('hidden part');
    // Open while you write it.
    expect(section.hidden).toBe(false);
    const saves = JSON.stringify(last().doc);
    fireEvent.click(within(box).getByRole('button', { name: 'Collapse section' }));
    expect(section.hidden).toBe(true);
    // Opening and closing isn't an edit.
    expect(JSON.stringify(last().doc)).toBe(saves);
    expect(last().text).toBe('Proof\nhidden part');
    click('Collapsible section');
    expect([...box.children].map((el) => el.textContent).slice(0, 2)).toEqual(['Proof', 'hidden part']);
  });

  it('shows a link to a deleted page by its last title', () => {
    const doc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'pageLink', attrs: { kind: 'note', id: 'gone', label: 'Old note' } }] }],
    } as unknown as RichDoc;
    const { box, onChange } = open('Old note', doc);
    const link = box.querySelector('a')!;
    expect(link.textContent).toBe('Old note');
    expect(link.title).toMatch(/no longer exists/);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('inserts from the / menu', async () => {
    const { box, editor } = open('');
    const pickFrom = async (query: string, option: string) => {
      act(() => void editor.commands.insertContent(query));
      const found = await within(await screen.findByRole('listbox', { name: 'Insert' })).findByRole('option', { name: option });
      expect(found.getAttribute('aria-selected')).toBe('true');
      act(() => void fireEvent.keyDown(box, { key: 'Enter' }));
    };
    await pickFrom('/h2', 'Heading 2');
    act(() => void editor.commands.insertContent('Title'));
    expect(within(box).getByRole('heading', { level: 2 }).textContent).toBe('Title');
    act(() => void editor.commands.focus('end'));
    act(() => void editor.commands.splitBlock());
    await pickFrom('/todo', 'Checklist');
    expect(within(box).getByRole('checkbox')).toBeTruthy();
    expect(box.textContent).not.toContain('/');
    // Sections can't go in lists.
    act(() => void editor.commands.insertContent('/'));
    await screen.findByRole('option', { name: 'Table' });
    expect(screen.queryByRole('option', { name: 'Collapsible section' })).toBeNull();
  });

  it('mentions / in an empty note, and offers callouts before what is rarer', async () => {
    const { box, editor } = open('');
    expect(box.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(
      'Start writing, or type / for callouts, code and more',
    );
    act(() => void editor.commands.insertContent('/'));
    await screen.findByRole('option', { name: 'Table' });
    const offered = within(screen.getByRole('listbox', { name: 'Insert' })).getAllByRole('option').map((o) => o.textContent);
    expect(offered.slice(6, 11)).toEqual([
      'Code block',
      'Key ideaCallout',
      'Common mistakeCallout',
      'Good to knowCallout',
      'Image',
    ]);
  });

  it('writes a formula, and changes it later', () => {
    const { box, last } = open('');
    const formula = () => screen.getByRole('textbox', { name: 'Formula' });
    click('Math');
    fireEvent.change(formula(), { target: { value: '\\frac{1' } });
    click('Save');
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.change(formula(), { target: { value: 'O(n^2)' } });
    click('Save');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(box.querySelector('msup')?.textContent).toBe('n2');
    expect(last().text).toBe('O(n^2)');

    fireEvent.click(box.querySelector('math')!);
    expect((formula() as HTMLInputElement).value).toBe('O(n^2)');
    fireEvent.change(formula(), { target: { value: 'O(n)' } });
    click('Save');
    expect(box.querySelectorAll('math')).toHaveLength(1);
    expect(last().text).toBe('O(n)');
  });

  it('puts text in a callout, changes its kind, and takes it out again', async () => {
    const { box, editor, last } = open('Halve the range');
    act(() => void editor.commands.focus('end'));
    act(() => void editor.commands.insertContent(' /mist'));
    fireEvent.click(await screen.findByRole('option', { name: /^Common mistake/ }));
    expect(within(box).getByRole('note', { name: 'Common mistake' }).textContent).toContain('Halve the range');
    // The label is not part of the text.
    expect(last().text).toBe('Halve the range');
    pick('Callout', 'idea');
    expect(within(box).getByRole('note', { name: 'Key idea' })).toBeTruthy();
    // One callout can't go in another.
    act(() => void editor.commands.insertContent(' /'));
    await screen.findByRole('option', { name: 'Table' });
    expect(within(screen.getByRole('listbox', { name: 'Insert' })).queryByRole('option', { name: /^Key idea/ })).toBeNull();
    act(() => void editor.commands.setTextSelection(3));
    const saved = structuredClone(last());
    pick('Callout', '');
    expect(within(box).queryByRole('note')).toBeNull();
    expect(box.textContent).toContain('Halve the range');
    cleanup();
    expect(within(open(saved.text, saved.doc).box).getByRole('note', { name: 'Key idea' })).toBeTruthy();
  });

  it('keeps a callout when it is copied', () => {
    const { box, editor } = open('');
    act(() => void editor.commands.setContent('<div data-callout="mistake"><span>Common mistake</span><div data-callout-text><p>Off by one</p></div></div>'));
    act(() => void editor.commands.setContent(editor.getHTML()));
    expect(box.querySelectorAll('[role="note"]')).toHaveLength(1);
    expect(editor.getText().trim()).toBe('Off by one');
  });

  it('outlines a note with several headings, and goes to the one you pick', () => {
    const { box, editor } = open('# One\n\ntext\n\n## Two');
    expect(screen.queryByRole('navigation', { name: 'Outline' })).toBeNull();
    act(() => void editor.commands.insertContentAt(editor.state.doc.content.size, '<h3></h3><blockquote><h2>Three</h2></blockquote>'));
    const outline = within(screen.getByRole('navigation', { name: 'Outline', hidden: true }));
    const items = () => outline.getAllByRole('button', { hidden: true });
    expect(items().map((b) => b.textContent)).toEqual(['One', 'Two', 'Three']);
    fireEvent.click(items()[1]);
    expect(editor.state.selection.$from.parent.textContent).toBe('Two');
    expect(document.activeElement).toBe(box);
  });

  describe('images', () => {
    const png = (name = 'tree.png') => new File(['x'], name, { type: 'image/png' });
    function openWithImages(body = '', set?: () => Promise<void>) {
      vi.mocked(prepareImage).mockImplementation(async (file) =>
        file.name === 'bad.png' ? { error: 'can’t be read' } : { blob: file, width: 400, height: 200 },
      );
      const records = createMemoryRecords();
      const images = createImageStore(set ? { ...records, set } : records);
      const onChange = vi.fn();
      render(
        <ImagesContext.Provider value={images}>
          <RichTextEditor label="Note" text={body} oldFormat="markdown" doc={null} onChange={onChange} />
        </ImagesContext.Provider>,
      );
      const box = screen.getByRole('textbox', { name: 'Note' });
      const editor = (box as unknown as { editor: Editor }).editor;
      const types = () => editor.getJSON().content!.map((n) => n.type);
      return { images, box, editor, onChange, types };
    }
    const paste = (box: HTMLElement, files: File[], html = '') =>
      fireEvent.paste(box, { clipboardData: { files, items: [], types: [], getData: (t: string) => (t === 'text/html' ? html : '') } });

    it('keeps a pasted image, and goes on writing below it', async () => {
      const { images, box, editor, types } = openWithImages('Before');
      act(() => void editor.commands.focus('end'));
      paste(box, [png()], '<meta><img src="https://example.com/a.png">');
      const img = await within(box).findByRole('img', { name: 'tree' });
      expect(types()).toEqual(['paragraph', 'picture', 'paragraph']);
      expect(await images.get(editor.getJSON().content![1].attrs!.id)).toBeTruthy();
      await waitFor(() => expect(img.getAttribute('src')).toMatch(/^blob:/));
      act(() => void editor.commands.insertContent('After'));
      expect(editor.getText({ blockSeparator: '|' })).toMatch(/^Before\|.*\|After$/);
    });

    it('pastes text as text when a program adds a picture of it', async () => {
      const { box, types } = openWithImages();
      paste(box, [png()], '<table><tr><td>1</td></tr></table>');
      await act(() => new Promise((r) => setTimeout(r, 5)));
      expect(types()).not.toContain('picture');
    });

    it('adds chosen images after code, in order, and changes their size', async () => {
      const { box, editor, types } = openWithImages('```py\nx = 1\n```');
      act(() => void editor.commands.setTextSelection(2));
      fireEvent.change(screen.getByLabelText('Image files'), { target: { files: [png('a.png'), png('b.png')] } });
      await within(box).findByRole('img', { name: 'b' });
      expect(types()).toEqual(['codeBlock', 'picture', 'picture', 'paragraph']);
      const at = editor.state.doc.child(0).nodeSize;
      act(() => void editor.commands.setNodeSelection(at));
      pick('Image size', '50');
      expect(editor.getJSON().content![1].attrs).toMatchObject({ alt: 'a', width: 50 });
      // Still selected, to try another size.
      pick('Image size', '');
      expect(editor.getJSON().content![1].attrs!.width).toBeNull();
    });

    it('says why an image was not added', async () => {
      const { box, onChange } = openWithImages();
      paste(box, [png('bad.png')]);
      expect((await screen.findByRole('alert')).textContent).toMatch(/“bad.png” can’t be read/);
      cleanup();
      const full = openWithImages('', () => Promise.reject(new Error('full')));
      paste(full.box, [png()]);
      expect((await screen.findByRole('alert')).textContent).toMatch(/storage/);
      expect(full.onChange).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
    });

    it('shows where an image is missing', async () => {
      const doc = { type: 'doc', content: [{ type: 'picture', attrs: { id: 'nope' } }, { type: 'paragraph' }] };
      const { box } = open('', doc as unknown as RichDoc);
      await waitFor(() => expect(box.textContent).toMatch(/image isn’t in this browser/));
    });
  });

  describe('diagrams', () => {
    async function openWith(doc: unknown = null, set?: () => Promise<void>) {
      Object.assign(drawing, { from: null, dirty: false, text: 'API, Database', empty: false });
      const records = createMemoryRecords();
      await records.set('old', { blob: new Blob(['old drawing'], { type: 'image/png' }) });
      const images = createImageStore(set ? { ...records, set } : records);
      const onChange = vi.fn();
      render(
        <ImagesContext.Provider value={images}>
          <RichTextEditor label="Note" text="" doc={doc as RichDoc | null} onChange={onChange} />
        </ImagesContext.Provider>,
      );
      const box = screen.getByRole('textbox', { name: 'Note' });
      const { editor } = box as unknown as { editor: Editor };
      return { images, box, editor, onChange, nodes: () => editor.getJSON().content! };
    }
    const SAVED = {
      type: 'doc',
      content: [{ type: 'diagram', attrs: { id: 'old', text: 'Cache', width: 50 } }, { type: 'paragraph' }],
    };
    const dialog = () => screen.queryByRole('dialog', { name: 'Diagram' });
    const ready = async (name: string) => {
      const button = await screen.findByRole('button', { name });
      await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
      await act(async () => void fireEvent.click(button));
    };

    it('draws a new one into the text, found by its labels', async () => {
      const { images, box, nodes, onChange } = await openWith();
      click('Diagram');
      expect(dialog()).toBeTruthy();
      await ready('Save');
      await waitFor(() => expect(dialog()).toBeNull());
      expect(nodes().map((n) => n.type)).toEqual(['diagram', 'paragraph']);
      const { id, ...attrs } = nodes()[0].attrs!;
      expect(attrs).toMatchObject({ text: 'API, Database', naturalWidth: 300, naturalHeight: 200 });
      expect(await images.get(id)).toBeTruthy();
      expect(within(box).getByRole('img', { name: 'Diagram: API, Database' })).toBeTruthy();
      expect(onChange.mock.lastCall![0].text).toBe('API, Database');
    });

    it('opens one with a click, and keeps its size but not its old picture', async () => {
      const { images, box, editor, nodes } = await openWith(SAVED);
      const img = within(box).getByRole('img', { name: 'Diagram: Cache' });
      await waitFor(() => expect(img.getAttribute('src')).toBeTruthy());
      fireEvent.click(img);
      await waitFor(() => expect(drawing.from).toBeTruthy());
      await ready('Save');
      await waitFor(() => expect(dialog()).toBeNull());
      expect(nodes()[0].attrs).toMatchObject({ text: 'API, Database', width: 50 });
      expect(nodes()[0].attrs!.id).not.toBe('old');
      // For undo.
      expect(await images.get('old')).toBeTruthy();
      act(() => void editor.commands.undo());
      expect(nodes()[0].attrs!.id).toBe('old');
    });

    it('asks before throwing a drawing away, and removes one that was emptied', async () => {
      const { box, nodes, onChange } = await openWith(SAVED);
      const openIt = async () => {
        const img = within(box).getByRole('img');
        await waitFor(() => expect(img.getAttribute('src')).toBeTruthy());
        fireEvent.click(img);
        await waitFor(() => expect(drawing.from).toBeTruthy());
      };
      await openIt();
      drawing.dirty = true;
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      click('Cancel');
      expect(dialog()).toBeTruthy();
      confirm.mockReturnValue(true);
      click('Cancel');
      expect(dialog()).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
      confirm.mockRestore();
      await openIt();
      drawing.empty = true;
      await ready('Save');
      await waitFor(() => expect(nodes().map((n) => n.type)).toEqual(['paragraph']));
    });

    it('stays open when it can’t be stored', async () => {
      const { onChange } = await openWith(null, () => Promise.reject(new Error('full')));
      click('Diagram');
      await ready('Save');
      expect((await screen.findByRole('alert')).textContent).toMatch(/storage/);
      expect(dialog()).toBeTruthy();
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('copies a code block', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { onChange } = open('```py\ndef f():\n    return 1\n```');
    click('Copy code');
    expect(writeText).toHaveBeenCalledWith('def f():\n    return 1');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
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

describe('⌘K and Escape', () => {
  const K = { key: 'k', ctrlKey: true };
  it('turns selected text into a link', () => {
    const { editor, box } = open('word');
    act(() => void editor.commands.selectAll());
    expect(fireEvent.keyDown(box, K)).toBe(false);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
  it('leaves the key to the search without selected text, or in code', () => {
    const { editor, box } = open('word');
    act(() => void editor.commands.setTextSelection(1));
    expect(fireEvent.keyDown(box, K)).toBe(true);
    act(() => void editor.chain().selectAll().setCodeBlock().selectAll().run());
    expect(fireEvent.keyDown(box, K)).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('leaves the text at the second Escape', () => {
    const { box } = open('word');
    act(() => box.focus());
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(document.activeElement).toBe(box);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(document.activeElement).not.toBe(box);
  });
});
