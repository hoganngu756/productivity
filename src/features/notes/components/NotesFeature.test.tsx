import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLocalStorageAdapter } from '../../../lib/storage';
import { createBackup } from '../logic/backup';
import { createNote } from '../logic/note';
import { createNotesRepository } from '../services/repository';
import { NotesFeature } from './NotesFeature';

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
  const { container } = render(<NotesFeature initial={await repo.load()} repository={repo} />);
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

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const remove = () => {
      click('button', 'Note options');
      click('menuitem', 'Delete note');
    };
    remove();
    expect(field('Title').value).toBe('Tries');
    remove();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull();
    expect((await saved()).notes).toEqual([]);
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
    expect(notes).toEqual([]);
    // Starter topics are only for an empty start.
    expect(left.map((t) => t.id)).toEqual(['leetcode', 'data-structures', 'ai-assisted-coding']);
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
    await repository().topics.save([...now, { id: 'x', name: 'Extra', position: 9, createdAt: 9, updatedAt: 9 }]);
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

  it('imports a backup without removing anything', async () => {
    await start();
    await writeNote('Mine');
    const pick = (text: string) =>
      fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [new File([text], 'b.json')] } });
    pick('{}');
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/isn’t a notes backup/));
    const topic = { id: 'sql', name: 'SQL', position: 9, createdAt: 9, updatedAt: 9 };
    pick(createBackup([topic], [{ ...createNote('sql', 5), title: 'Joins' }]));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/1 note added/));
    expect(listed()).toEqual(['Mine', 'Joins']);
    expect(topics()).toContain('SQL 1');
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
});
