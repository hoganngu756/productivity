import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { LeetCodeFeature, createLeetCodeRepository, problemPages, useProblems } from '../features/leetcode';
import { NotesFeature, createNotesRepository, notePages, useNotes } from '../features/notes';
import { createPageStore } from '../lib/pages';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { PagesContext, usePublishPages } from '../lib/usePages';

const doc = { type: 'doc', content: [{ type: 'paragraph' }] };
beforeEach(() => history.replaceState(null, '', '#/notes/n'));
afterEach(cleanup);

/** Notes and LeetCode side by side, as in the app. */
async function start() {
  const storage = createMemoryAdapter();
  await storage.set('notes.notes', [
    { id: 'n', topicId: 'leetcode', title: 'Hash maps', body: '', doc, createdAt: 1, updatedAt: 1 },
    { id: 'm', topicId: 'leetcode', title: 'Two pointers', body: 'x', doc, createdAt: 1, updatedAt: 1 },
  ]);
  await storage.set('leetcode.problems', [{ id: 'p', title: 'Two Sum', number: 1, createdAt: 1, updatedAt: 1 }]);
  const notes = createNotesRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  const [n, l] = [await notes.load(), await leetcode.load()];
  const pages = createPageStore();
  function Both() {
    const noteData = useNotes({ initial: n, repository: notes });
    const problemData = useProblems({ initial: l, repository: leetcode });
    usePublishPages(pages, 'note', notePages(noteData.notes));
    usePublishPages(pages, 'problem', problemPages(problemData.problems));
    return (
      <PagesContext.Provider value={pages}>
        <div data-testid="notes">
          <NotesFeature data={noteData} />
        </div>
        <div data-testid="leetcode">
          <LeetCodeFeature data={problemData} />
        </div>
      </PagesContext.Provider>
    );
  }
  render(<Both />);
  return { notes };
}
const inside = (id: string) => within(screen.getByTestId(id));
const go = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new Event('hashchange'));
  });

it('links a note to a problem with @, both ways, and follows a new title', async () => {
  const { notes } = await start();
  const box = await inside('notes').findByRole('textbox', { name: 'Note' });
  const { editor } = box as unknown as { editor: Editor };
  act(() => void editor.commands.insertContent('See @two'));

  const menu = () => within(screen.getByRole('listbox', { name: 'Link to a note or problem' }));
  await waitFor(() => expect(menu().getAllByRole('option').map((o) => o.textContent)).toEqual(['Two pointersNote', '1. Two SumProblem']));
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(menu().getByRole('option', { selected: true }).textContent).toMatch(/Two Sum/);
  expect(box.getAttribute('aria-activedescendant')).toBe(menu().getByRole('option', { selected: true }).id);
  act(() => void fireEvent.keyDown(box, { key: 'Enter' }));
  expect(screen.queryByRole('listbox', { name: 'Link to a note or problem' })).toBeNull();
  const link = () => box.querySelector('a')!;
  expect(link().textContent).toBe('1. Two Sum');
  await waitFor(async () => expect((await notes.load()).notes[0].body).toBe('See 1. Two Sum'));

  go('#/leetcode/p');
  const from = within(inside('leetcode').getByRole('region', { name: 'Linked from' }));
  expect(from.getByRole('link', { name: /Hash maps/ }).getAttribute('href')).toBe('#/notes/n');

  fireEvent.click(inside('leetcode').getByRole('button', { name: 'Problem options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Edit title and link' }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByRole('textbox', { name: 'Title' }), { target: { value: 'Pair Sum' } });
  fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(link().textContent).toBe('1. Pair Sum'));
});
