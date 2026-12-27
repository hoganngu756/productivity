import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalStorageAdapter } from '../../../lib/storage';
import { useNotes, type UseNotesOptions } from '../hooks/useNotes';
import { createNote } from '../logic/note';
import { createNotesRepository } from '../services/repository';
import { NotesFeature } from './NotesFeature';

const Feature = (props: UseNotesOptions) => <NotesFeature data={useNotes(props)} />;

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#/notes');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const repository = () => createNotesRepository(createLocalStorageAdapter());
async function start() {
  const repo = repository();
  const { container } = render(<Feature initial={await repo.load()} repository={repo} />);
  return within(container);
}
const settle = () => act(() => new Promise((r) => setTimeout(r, 5)));
const saved = async () => {
  await settle();
  return repository().load();
};

const go = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new Event('hashchange'));
  });
const follow = (name: string | RegExp) => go(screen.getByRole('link', { name }).getAttribute('href')!);
/** The first link on a note's page. */
const back = () => go(screen.getAllByRole('link')[0].getAttribute('href')!);
const click = (role: string, name: string | RegExp) => fireEvent.click(screen.getByRole(role, { name }));
const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const choose = (item: string) => {
  click('button', 'Notes options');
  click('menuitem', item);
};
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const topics = () => within(screen.getByRole('navigation', { name: 'Topics' })).getAllByRole('link').map((a) => a.textContent);
const listed = () => within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('link').map((a) => a.textContent);

/** Types into the open note. */
async function write(text: string) {
  const box = await screen.findByRole('textbox', { name: 'Note' });
  act(() => void (box as unknown as { editor: Editor }).editor.commands.insertContent(text));
}

/** From a list. Ends back on a list. */
async function writeNote(title: string, body = '') {
  click('button', 'New note');
  type('Title', title);
  if (body) await write(body);
  back();
}

describe('NotesFeature', () => {
  it('writes a note in the topic you are in', async () => {
    await start();
    expect(heading()).toBe('All notes');
    expect(topics()).toEqual(['All notes 0', 'LeetCode 0', 'Data structures 0', 'AI-assisted coding 0', 'System design 0']);
    follow(/^System design/);
    expect(screen.getByText('No notes here yet')).toBeTruthy();

    click('button', 'New note');
    expect(document.activeElement).toBe(field('Title'));
    type('Title', 'Caching');
    await write('<p>Cache <strong>aside</strong></p>');
    expect((await saved()).notes).toMatchObject([{ title: 'Caching', body: 'Cache aside', topicId: 'system-design' }]);

    expect(screen.getAllByRole('link')[0].textContent).toBe('System design');
    back();
    expect(listed()).toEqual(['Caching']);
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Caching' }));
    expect(topics()).toContain('System design 1');
  });

  it('reopens a note formatted and ready to edit', async () => {
    await start();
    await writeNote('Heaps', '<p>Use for <strong>top k</strong></p>');
    follow('Heaps');
    await waitFor(() => expect(screen.getByText('top k').tagName).toBe('STRONG'));
    await write('Also: ');
    expect((await saved()).notes[0].body).toMatch(/Also: /);
  });

  it('keeps a pasted title on one line', async () => {
    await start();
    click('button', 'New note');
    type('Title', 'Two\npointers');
    expect(field('Title').value).toBe('Two pointers');
  });

  it('goes from the title to the text with Enter', async () => {
    await start();
    click('button', 'New note');
    const box = await screen.findByRole('textbox', { name: 'Note' });
    fireEvent.keyDown(field('Title'), { key: 'Enter' });
    expect(document.activeElement).toBe(box);
  });

  it('forgets a note you leave empty', async () => {
    await start();
    click('button', 'New note');
    await settle();
    back();
    expect((await saved()).notes).toEqual([]);
  });

  it('searches the topic, or everything', async () => {
    await start();
    await writeNote('Sliding window');
    follow(/^System design/);
    await writeNote('Rate limiter', 'fixed window');
    const search = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
    search('window');
    expect(listed()).toEqual(['Rate limiter']);
    follow(/^All notes/);
    expect(listed()).toHaveLength(2);
    search('nothing');
    expect(screen.getByText('No notes match this search.')).toBeTruthy();
  });

  it('moves and deletes a note', async () => {
    await start();
    await writeNote('Tries');
    follow('Tries');
    fireEvent.change(screen.getByRole('combobox', { name: 'Topic' }), { target: { value: 'data-structures' } });
    expect((await saved()).notes[0].topicId).toBe('data-structures');

    const confirm = vi.spyOn(window, 'confirm');
    const remove = () => {
      click('button', 'Note options');
      click('menuitem', 'Delete note');
    };
    remove();
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Deleted “Tries”.');
    click('button', 'Undo');
    expect((await saved()).notes[0].deletedAt).toBeNull();
    follow('Tries');
    remove();
    expect(confirm).not.toHaveBeenCalled();
    expect((await saved()).notes.filter((n) => n.deletedAt === null)).toEqual([]);
  });

  it('adds and renames topics, but not two with the same name', async () => {
    await start();
    click('button', 'Add topic');
    type('Name', 'system DESIGN');
    click('button', 'Add');
    expect(screen.getByRole('alert').textContent).toMatch(/already have/);
    type('Name', ' Databases ');
    click('button', 'Add');
    expect(heading()).toBe('Databases');
    expect(topics().at(-1)).toBe('Databases 0');

    choose('Rename topic');
    type('Name', 'SQL');
    click('button', 'Save');
    expect(heading()).toBe('SQL');
    expect((await saved()).topics.map((t) => t.name)).toContain('SQL');
  });

  it('deletes a topic with its notes after saying how many, and it stays deleted', async () => {
    await start();
    follow(/^System design/);
    await writeNote('Caching');
    await writeNote('Queues');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    choose('Delete topic');
    expect(confirm.mock.calls[0][0]).toMatch(/2 notes/);
    expect(heading()).toBe('All notes');
    const { topics: left, notes } = await saved();
    expect(notes.every((n) => n.deletedAt !== null)).toBe(true);
    // Starter topics are only for an empty start.
    expect(left.filter((t) => t.deletedAt === null).map((t) => t.id)).toEqual(['leetcode', 'data-structures', 'ai-assisted-coding']);
  });

  it('renames and deletes any topic from its own menu, without opening it', async () => {
    await start();
    follow(/^LeetCode/);
    click('button', 'Data structures options');
    click('menuitem', 'Rename');
    expect(field('Name').value).toBe('Data structures');
    type('Name', 'Algorithms');
    click('button', 'Save');
    expect(topics()).toContain('Algorithms 0');
    expect(heading()).toBe('LeetCode');

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('button', 'Algorithms options');
    click('menuitem', 'Delete');
    expect(topics()).not.toContain('Algorithms 0');
    expect(heading()).toBe('LeetCode');
    // All notes isn't a topic, so there is nothing to edit.
    expect(screen.queryByRole('button', { name: 'All notes options' })).toBeNull();
  });

  it('reorders topics by dragging, or from the menu, and remembers it', async () => {
    await start();
    const order = () => topics().map((t) => t?.replace(/ \d+$/, ''));
    const row = (name: RegExp) => screen.getByRole('link', { name }).closest('li')!;
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
    fireEvent.dragStart(row(/^LeetCode/), { dataTransfer });
    fireEvent.dragOver(row(/^AI/), { dataTransfer });
    fireEvent.drop(row(/^AI/), { dataTransfer });
    expect(order()).toEqual(['All notes', 'Data structures', 'AI-assisted coding', 'LeetCode', 'System design']);

    click('button', 'System design options');
    click('menuitem', 'Move up');
    expect(order().slice(-2)).toEqual(['System design', 'LeetCode']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'System design options' }));
    click('button', 'Data structures options');
    expect(screen.getByRole('menuitem', { name: 'Move up' }).getAttribute('aria-disabled')).toBe('true');

    await settle();
    cleanup();
    await start();
    expect(order()).toEqual(['All notes', 'Data structures', 'AI-assisted coding', 'System design', 'LeetCode']);
  });

  it('keeps a note whose topic is gone', async () => {
    await repository().notes.save([{ ...createNote('gone', 5), title: 'Stray' }]);
    await start();
    expect(listed()).toEqual(['Stray']);
    follow('Stray');
    expect(screen.getByRole('option', { name: 'No topic' })).toBeTruthy();
  });

  it('takes over notes and topics saved by another tab', async () => {
    await start();
    await writeNote('Mine');
    const { topics: now, notes } = await saved();
    await repository().notes.save([...notes, { ...createNote('leetcode', 5), title: 'Theirs' }]);
    await repository().topics.save([...now, { id: 'x', name: 'Extra', position: 9, deletedAt: null, createdAt: 9, updatedAt: 9 }]);
    for (const key of ['notes.notes', 'notes.topics']) {
      window.dispatchEvent(new StorageEvent('storage', { key: `productivity:${key}` }));
    }
    await settle();
    expect(listed()).toEqual(['Mine', 'Theirs']);
    expect(topics()).toContain('Extra 0');
  });

  it('says when a note is gone', async () => {
    history.replaceState(null, '', '#/notes/nope');
    await start();
    expect(screen.getByText(/no longer/)).toBeTruthy();
  });

  it('warns when notes cannot be saved', async () => {
    await start();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    click('button', 'New note');
    type('Title', 'Lost?');
    expect((await screen.findByRole('alert')).textContent).toMatch(/aren’t saved/);
    expect(screen.getByText(/^Not saved/)).toBeTruthy();
  });

  it('keeps pinned notes at the top, from the list or the note', async () => {
    await start();
    for (const title of ['One', 'Two', 'Three']) await writeNote(title);
    expect(listed()).toEqual(['Three', 'Two', 'One']);
    click('button', 'Pin One');
    expect(listed()).toEqual(['One', 'Three', 'Two']);
    expect(screen.getByRole('button', { name: 'Pin One', pressed: true })).toBeTruthy();
    follow('Three');
    type('Title', 'Three!');
    back();
    expect(listed()).toEqual(['One', 'Three!', 'Two']);
    follow('Two');
    click('button', 'Note options');
    click('menuitem', 'Pin note');
    back();
    expect(listed()).toEqual(['Two', 'One', 'Three!']);
    expect((await saved()).notes.filter((n) => n.pinned)).toHaveLength(2);
    follow('Two');
    click('button', 'Note options');
    click('menuitem', 'Unpin note');
    back();
    expect(listed()[0]).toBe('One');
  });

  describe('recently deleted', () => {
    const deleted = () => screen.queryAllByRole('listitem').map((li) => li.querySelector('.note-list__name')?.textContent);
    beforeEach(() => void vi.spyOn(window, 'confirm').mockReturnValue(true));
    const deleteOpenNote = () => {
      click('button', 'Note options');
      click('menuitem', 'Delete note');
    };

    it('brings a deleted note back', async () => {
      await start();
      await writeNote('Heaps', 'Smallest on top');
      follow('Heaps');
      const address = window.location.hash;
      deleteOpenNote();
      expect(screen.getByText('No notes here yet')).toBeTruthy();
      go(address);
      expect(heading()).toBe('Note deleted');
      go('#/notes');
      choose('Recently deleted');
      expect(heading()).toBe('Recently deleted');
      expect(deleted()).toEqual(['Heaps']);
      expect(screen.getByRole('listitem').textContent).toMatch(/Smallest on top.*30 days left/);
      click('button', 'Restore Heaps');
      expect(screen.getByRole('status').textContent).toMatch(/Restored “Heaps”/);
      expect(screen.getByText('Nothing deleted')).toBeTruthy();
      back();
      expect(listed()).toEqual(['Heaps']);
      expect((await saved()).notes[0]).toMatchObject({ title: 'Heaps', deletedAt: null });
    });

    it('brings a topic back with the notes that went with it, and the others stay deleted', async () => {
      await start();
      follow(/^Data structures/);
      await writeNote('Early');
      follow('Early');
      deleteOpenNote();
      await settle();
      await writeNote('Trees');
      await writeNote('Graphs');
      choose('Delete topic');
      expect(topics()).not.toContain('Data structures 2');
      choose('Recently deleted');
      expect(deleted().sort()).toEqual(['Data structures', 'Early']);
      expect(screen.getByText(/Topic with 2 notes/)).toBeTruthy();
      click('button', 'Restore Data structures');
      expect(deleted()).toEqual(['Early']);
      back();
      // In its old place.
      expect(topics()[2]).toBe('Data structures 2');
      expect(listed().sort()).toEqual(['Graphs', 'Trees']);
    });

    it('deletes everything for good, and on its own after 30 days', async () => {
      await start();
      await writeNote('One');
      follow('One');
      deleteOpenNote();
      choose('Recently deleted');
      click('button', 'Delete all for good');
      expect(screen.getByText('Nothing deleted')).toBeTruthy();
      expect((await saved()).notes).toEqual([]);
      cleanup();
      await repository().notes.save([{ ...createNote('leetcode', 1), title: 'Old', deletedAt: 1 }]);
      go('#/notes/deleted');
      await start();
      expect(screen.getByText('Nothing deleted')).toBeTruthy();
      expect((await saved()).notes).toEqual([]);
    });

    it('moves topics around a deleted one', async () => {
      await start();
      follow(/^Data structures/);
      choose('Delete topic');
      click('button', 'System design options');
      click('menuitem', 'Move up');
      expect(topics().slice(1)).toEqual(['LeetCode 0', 'System design 0', 'AI-assisted coding 0']);
    });
  });

  describe('templates', () => {
    const offered = () =>
      within(screen.getByRole('group', { name: 'Start with' })).getAllByRole('button').map((b) => b.textContent);

    it('starts a note from a template, which can be swapped until you write', async () => {
      await start();
      follow(/^System design/);
      click('button', 'New note');
      expect(offered()).toEqual(['System design', 'Data structure', 'Pattern', 'AI workflow']);
      const box = await screen.findByRole('textbox', { name: 'Note' });
      click('button', 'System design');
      expect(within(box).getByRole('heading', { name: 'Trade-offs' })).toBeTruthy();
      expect(within(box).getByText('Requests per second').closest('td')).toBeTruthy();
      click('button', 'Data structure');
      expect(screen.getByRole('button', { name: 'Data structure', pressed: true })).toBeTruthy();
      expect(within(box).queryByRole('heading', { name: 'Trade-offs' })).toBeNull();
      expect(within(box).getByRole('heading', { name: 'Pitfalls' })).toBeTruthy();
      // Pressing it again takes it back.
      click('button', 'Data structure');
      expect(box.textContent).toBe('');
      click('button', 'Pattern');
      await write('Two ends move inward. ');
      expect(screen.queryByRole('group', { name: 'Start with' })).toBeNull();
      // Its place stays empty, so the text doesn't move while you type.
      expect(document.querySelector('.template-choice')).toBeTruthy();
      type('Title', 'Two pointers');
      expect((await saved()).notes[0].body).toMatch(/The idea[^]*Common mistakes/);
    });

    it('leaves no gap in a note that was already written', async () => {
      await start();
      await writeNote('Heaps', 'A tree.');
      follow('Heaps');
      expect(document.querySelector('.template-choice')).toBeNull();
    });

    it('removes a note left with nothing but its template', async () => {
      await start();
      click('button', 'New note');
      click('button', 'Pattern');
      back();
      expect((await saved()).notes).toEqual([]);
    });

    it('saves a note as a template, then edits and deletes it', async () => {
      await start();
      click('button', 'New note');
      type('Title', 'Graph notes');
      await write('<h2>Edges</h2>');
      click('button', 'Note options');
      click('menuitem', 'Save as template');
      const dialog = within(screen.getByRole('dialog', { name: 'Save as template' }));
      expect((dialog.getByRole('textbox') as HTMLInputElement).value).toBe('Graph notes');
      fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'Graph' } });
      fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
      expect(screen.getByRole('status').textContent).toMatch(/template/);
      expect((await saved()).templates).toHaveLength(5);

      back();
      choose('Edit templates');
      expect(heading()).toBe('Templates');
      follow('Graph');
      expect(field('Name').value).toBe('Graph');
      type('Name', 'Graphs');
      const box = await screen.findByRole('textbox', { name: 'Template' });
      act(() => void (box as unknown as { editor: Editor }).editor.commands.setContent('<h2>Nodes</h2>'));
      go('#/notes');
      // Notes made before keep their text.
      expect((await saved()).notes[0].body).toBe('Edges');
      click('button', 'New note');
      expect(offered()).toContain('Graphs');
      click('button', 'Graphs');
      expect((await screen.findByRole('textbox', { name: 'Note' })).textContent).toBe('Nodes');

      go('#/notes/templates');
      follow('Graphs');
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      click('button', 'Template options');
      click('menuitem', 'Delete template');
      expect(heading()).toBe('Templates');
      expect(screen.queryByRole('link', { name: 'Graphs' })).toBeNull();
      expect((await saved()).templates).toHaveLength(4);
    });

    it('keeps no template that was left empty', async () => {
      await start();
      go('#/notes/templates');
      click('button', 'New template');
      expect(document.activeElement).toBe(field('Name'));
      back();
      expect((await saved()).templates).toHaveLength(4);
    });
  });
});
