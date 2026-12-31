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
  it('adds a note from all notes to the topic that got the last one', async () => {
    await start();
    const topicOfNew = () => {
      const { value } = screen.getByRole('combobox', { name: 'Topic' }) as HTMLSelectElement;
      return value;
    };
    // The first topic while there are no notes.
    click('button', 'New note');
    expect(topicOfNew()).toBe('leetcode');
    back();
    follow(/^System design/);
    await writeNote('Caching');
    follow(/^All notes/);
    click('button', 'New note');
    expect(topicOfNew()).toBe('system-design');
    // Choosing another topic for it counts too.
    fireEvent.change(screen.getByRole('combobox', { name: 'Topic' }), { target: { value: 'data-structures' } });
    type('Title', 'Heaps');
    await settle();
    back();
    click('button', 'New note');
    expect(topicOfNew()).toBe('data-structures');
  });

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

  it('has the font for all notes in the options of a note, not among the formatting', async () => {
    await start();
    await writeNote('Tries');
    follow('Tries');
    expect(within(screen.getByRole('group', { name: 'Formatting' })).queryByRole('button', { name: /^Font/ })).toBeNull();
    click('button', 'Note options');
    expect(within(screen.getByRole('group', { name: 'Font for all notes' })).getAllByRole('menuitemradio')).toHaveLength(9);
    expect(screen.getAllByRole('menuitem').map((el) => el.textContent)).toEqual(['Pin note', 'Save as template', 'Delete note']);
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

  /** Each from a day of its own, the first the newest. */
  const startWith = async (...titles: string[]) => {
    const day = 24 * 60 * 60 * 1000;
    await repository().notes.save(titles.map((title, i) => ({ ...createNote('leetcode', Date.now() - (i + 2) * day), title })));
    await start();
  };
  const noteRow = (title: string) => within(screen.getByRole('list', { name: 'Notes' })).getByRole('link', { name: title }).closest('li')!;
  const topicRow = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Topics' })).getByRole('link', { name }).closest('li')!;

  it('counts only writing as an edit', async () => {
    await startWith('New', 'Old');
    const dates = () => [...document.querySelectorAll('.note-list__edited')].map((d) => d.textContent);
    const before = dates();
    click('button', 'Pin Old');
    click('button', 'Pin Old');
    follow('Old');
    fireEvent.change(screen.getByRole('combobox', { name: 'Topic' }), { target: { value: 'data-structures' } });
    expect(screen.queryByText(/just now/)).toBeNull();
    click('button', 'Note options');
    click('menuitem', 'Delete note');
    click('button', 'Undo');
    expect(listed()).toEqual(['New', 'Old']);
    expect(dates()).toEqual(before);
    // Still told to other tabs.
    const [, old] = (await saved()).notes;
    expect(old.updatedAt).toBeGreaterThan(old.editedAt);

    follow('Old');
    type('Title', 'Old!');
    expect(screen.getByText(/just now/)).toBeTruthy();
    back();
    expect(listed()).toEqual(['Old!', 'New']);
  });

  it('shows where the text matches a search, and goes there', async () => {
    const make = (title: string, body: string) => ({ ...createNote('leetcode'), title, body });
    await repository().notes.save([make('Heaps', 'Intro\nPop with a lazy hash table'), make('Hash maps', 'Buckets'), make('Tries', '')]);
    await start();
    expect(screen.queryByText(/^Showing/)).toBeNull();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'hash' } });
    expect(screen.getByText('Showing 2 of 3')).toBeTruthy();
    // The title says it already in the other.
    expect([...document.querySelectorAll('.note-list__match')].map((m) => m.textContent)).toEqual(['Pop with a lazy hash table']);
    expect([...document.querySelectorAll('.note-list mark')].map((m) => m.textContent)).toEqual(expect.arrayContaining(['hash', 'Hash']));
    expect(listed().sort()).toEqual(['Hash maps', 'Heaps']);

    // Nothing here, but elsewhere.
    follow(/^System design/);
    expect(screen.getByText('No notes match this search.')).toBeTruthy();
    click('button', 'Search all notes (2)');
    expect(heading()).toBe('All notes');
    expect(listed()).toHaveLength(2);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nowhere' } });
    expect(screen.queryByRole('button', { name: /^Search all notes/ })).toBeNull();
  });

  it('sorts by title or last edit, and remembers it', async () => {
    await startWith('Tries', 'Heaps', 'Queues');
    const sort = () => screen.getByRole('combobox', { name: 'Sort by' }) as HTMLSelectElement;
    expect(sort().value).toBe('edited');
    fireEvent.change(sort(), { target: { value: 'title' } });
    expect(listed()).toEqual(['Heaps', 'Queues', 'Tries']);
    await settle();
    cleanup();
    await start();
    expect(listed()).toEqual(['Heaps', 'Queues', 'Tries']);
    fireEvent.change(sort(), { target: { value: 'edited' } });
    expect(listed()).toEqual(['Tries', 'Heaps', 'Queues']);
  });

  it('moves a note by dragging it onto a topic, and can undo it', async () => {
    await startWith('Tries', 'Heaps');
    const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
    const drag = (title: string, topic: RegExp) => {
      fireEvent.dragStart(noteRow(title), { dataTransfer });
      const wanted = !fireEvent.dragOver(topicRow(topic), { dataTransfer });
      const lit = topicRow(topic).hasAttribute('data-over');
      if (wanted) fireEvent.drop(topicRow(topic), { dataTransfer });
      else fireEvent.dragEnd(noteRow(title), { dataTransfer });
      return wanted && lit;
    };
    // Where it is already, or no topic at all.
    expect(drag('Tries', /^LeetCode/)).toBe(false);
    expect(drag('Tries', /^All notes/)).toBe(false);
    expect(drag('Tries', /^Data structures/)).toBe(true);
    expect(topicRow(/^Data structures/).hasAttribute('data-over')).toBe(false);
    expect(topics()).toContain('Data structures 1');
    expect(screen.getByRole('status').textContent).toBe('Moved “Tries” to Data structures.');
    expect(listed()).toEqual(['Tries', 'Heaps']);
    click('button', 'Undo');
    expect(topics()).toContain('LeetCode 2');
  });

  it('moves, pins and deletes a note from its row', async () => {
    await startWith('Tries', 'Heaps');
    follow(/^LeetCode/);
    click('button', 'Heaps options');
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual([
      'Pin note',
      'Move to Data structures',
      'Move to AI-assisted coding',
      'Move to System design',
      'Delete note',
    ]);
    click('menuitem', 'Pin note');
    expect(listed()).toEqual(['Heaps', 'Tries']);
    click('button', 'Heaps options');
    click('menuitem', 'Move to System design');
    expect(listed()).toEqual(['Tries']);
    expect((await saved()).notes.find((n) => n.title === 'Heaps')!.topicId).toBe('system-design');
    // Its row is gone.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));

    click('button', 'Tries options');
    click('menuitem', 'Delete note');
    expect(screen.getByRole('status').textContent).toBe('Deleted “Tries”.');
    expect(screen.getByText('No notes here yet')).toBeTruthy();
    click('button', 'Undo');
    expect(listed()).toEqual(['Tries']);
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

    it('undoes deleting a topic, with only the notes that went with it', async () => {
      await start();
      follow(/^Data structures/);
      await writeNote('Early');
      follow('Early');
      deleteOpenNote();
      await settle();
      await writeNote('Trees');
      choose('Delete topic');
      expect(heading()).toBe('All notes');
      expect(screen.getByRole('status').textContent).toBe('Deleted “Data structures” and its 1 note.');
      click('button', 'Undo');
      // Back where you were.
      expect(heading()).toBe('Data structures');
      expect(topics()[2]).toBe('Data structures 1');
      expect(listed()).toEqual(['Trees']);

      // From another list, you stay there.
      follow(/^LeetCode/);
      click('button', 'System design options');
      click('menuitem', 'Delete');
      expect(screen.getByRole('status').textContent).toBe('Deleted “System design”.');
      click('button', 'Undo');
      expect(heading()).toBe('LeetCode');
      expect(topics()).toContain('System design 0');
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
      expect(screen.getByRole('group', { name: 'Font for all notes' })).toBeTruthy();
      click('menuitem', 'Delete template');
      expect(heading()).toBe('Templates');
      expect(screen.queryByRole('link', { name: 'Graphs' })).toBeNull();
      expect((await saved()).templates).toHaveLength(4);

      expect(screen.getByRole('status').textContent).toBe('Deleted “Graphs”.');
      click('button', 'Undo');
      expect(screen.getByRole('link', { name: 'Graphs' })).toBeTruthy();
      expect((await saved()).templates.find((t) => t.name === 'Graphs')?.body).toBe('Nodes');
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

describe('keys', () => {
  const press = (key: string, more: KeyboardEventInit = {}, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key, ...more });
  const has = () => document.activeElement!.textContent;

  it('makes a note with N, but not while you search', async () => {
    await start();
    await writeNote('Heaps');
    press('n', {}, screen.getByRole('searchbox', { name: 'Search notes' }));
    expect(listed()).toEqual(['Heaps']);
    expect(press('n', {}, document.body)).toBe(false);
    await waitFor(() => expect(field('Title')).toBeTruthy());
  });

  it('goes through the notes with the arrow keys, also from the search', async () => {
    await start();
    for (const title of ['A', 'B', 'C']) await writeNote(title);
    const [first, second, third] = listed();
    act(() => (document.activeElement as HTMLElement).blur());
    press('ArrowDown');
    expect(has()).toBe(first);
    press('ArrowDown');
    press('ArrowDown');
    expect(has()).toBe(third);
    // The last one.
    press('ArrowDown');
    expect(has()).toBe(third);
    press('ArrowUp');
    expect(has()).toBe(second);
    act(() => screen.getByRole('searchbox', { name: 'Search notes' }).focus());
    press('ArrowDown');
    expect(has()).toBe(first);
    // Its own use of them stays.
    const sort = screen.getByRole('combobox', { name: 'Sort by' });
    act(() => sort.focus());
    press('ArrowDown');
    expect(document.activeElement).toBe(sort);
  });

  it('brings a deleted note back with ⌘Z, also after the message is gone', async () => {
    await start();
    await writeNote('Heaps');
    await writeNote('Graphs');
    click('button', 'Heaps options');
    click('menuitem', 'Delete note');
    expect(listed()).toEqual(['Graphs']);
    click('button', 'Dismiss');
    expect(press('z', { ctrlKey: true }, screen.getByRole('searchbox', { name: 'Search notes' }))).toBe(true);
    expect(press('z', { ctrlKey: true }, document.body)).toBe(false);
    expect(listed()).toHaveLength(2);
    expect(screen.getByText('Undone: Deleted “Heaps”.')).toBeTruthy();
    // Once.
    expect(press('z', { ctrlKey: true }, document.body)).toBe(true);
  });

  it('says nothing more about what the Undo button already undid', async () => {
    await start();
    await writeNote('Heaps');
    click('button', 'Heaps options');
    click('menuitem', 'Delete note');
    click('button', 'Undo');
    expect(listed()).toEqual(['Heaps']);
    expect(press('z', { ctrlKey: true }, document.body)).toBe(true);
    expect(screen.queryByText(/^Undone/)).toBeNull();
  });

  it('deletes the selected note with Delete, and goes on to the next one', async () => {
    await start();
    for (const title of ['A', 'B', 'C']) await writeNote(title);
    const [first, second, third] = listed();
    const link = (title: string | null) => screen.getByRole('link', { name: title! });
    act(() => screen.getByRole('searchbox', { name: 'Search notes' }).focus());
    press('Delete');
    act(() => link(second).focus());
    press('Delete');
    expect(listed()).toEqual([first, third]);
    expect(document.activeElement).toBe(link(third));
    press('Backspace');
    expect(document.activeElement).toBe(link(first));
    press('z', { ctrlKey: true });
    expect(listed()).toHaveLength(2);
    act(() => (document.activeElement as HTMLElement).blur());
    press('Delete');
    expect(listed()).toHaveLength(2);
  });
});
