import { EditorView } from '@codemirror/view';
import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../lib/storage';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import { createProblem } from '../logic/problem';
import { createLeetCodeRepository } from '../services/repository';
import { LeetCodeFeature } from './LeetCodeFeature';

const Feature = (props: UseProblemsOptions) => <LeetCodeFeature data={useProblems(props)} />;

async function setup() {
  const storage = createMemoryAdapter();
  const repository = createLeetCodeRepository(storage);
  const initial = await repository.load();
  render(<Feature initial={initial} repository={repository} />);
  // Saving takes a moment; read what's stored once it's done.
  const load = async () => {
    await act(() => new Promise((r) => setTimeout(r, 5)));
    return repository.load();
  };
  return { repository: { ...repository, load } };
}

const click = (role: string, name: string | RegExp) => fireEvent.click(screen.getByRole(role, { name }));
const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
/** The rich text editor behind a field, once it has loaded. */
const notesEditor = async () =>
  ((await screen.findByRole('textbox', { name: 'Notes' })) as unknown as { editor: Editor }).editor;
const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
const choose = (menu: string, item: string) => {
  click('button', menu);
  click('menuitem', item);
};
/** Follows a link in the app. jsdom changes the address on its own, but later. */
const follow = (el: HTMLElement) =>
  act(() => {
    window.location.hash = el.getAttribute('href')!;
    window.dispatchEvent(new Event('hashchange'));
  });
const back = () => follow(screen.getByRole('link', { name: 'Problems' }));
const open = (title: string) => follow(screen.getByRole('link', { name: title }));
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const rows = () => screen.getAllByRole('row').slice(1).map((r) => within(r).getByRole('link').textContent);

/** From the list. Ends on the new problem's page. */
function addProblem(text: string) {
  click('button', 'Add problem');
  const dialog = within(screen.getByRole('dialog', { name: 'Add problem' }));
  fireEvent.change(dialog.getByRole('textbox', { name: 'LeetCode link or title' }), { target: { value: text } });
  fireEvent.click(dialog.getByRole('button', { name: 'Add problem' }));
}

describe('LeetCodeFeature', () => {
  beforeEach(() => history.replaceState(null, '', '#/leetcode'));
  afterEach(cleanup);

  it('adds a problem from a link, opens its page, and saves notes', async () => {
    const { repository } = await setup();
    expect(screen.getByText('Track your first problem')).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();

    addProblem('https://leetcode.com/problems/two-sum/');
    expect(heading()).toBe('Two Sum');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();

    const editor = await notesEditor();
    act(() => void editor.commands.setContent('<p>Hash map of <strong>complements</strong>.</p>'));
    pick('Difficulty', 'easy');
    pick('Status', 'solved');
    const [saved] = (await repository.load()).problems;
    expect(saved).toMatchObject({
      title: 'Two Sum',
      url: 'https://leetcode.com/problems/two-sum/',
      notes: 'Hash map of complements.',
      notesDoc: editor.getJSON(),
      difficulty: 'easy',
      status: 'solved',
    });
    expect(window.location.hash).toBe(`#/leetcode/${saved.id}`);

    back();
    expect(rows()).toEqual(['Two Sum']);
    expect(screen.getByText('1 of 1 solved')).toBeTruthy();
    // Back where you left off.
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Two Sum' }));
  });

  it('filters the list, and keeps the filters while you visit a problem', async () => {
    await setup();
    addProblem('1. Two Sum');
    back();
    addProblem('Trapping Rain Water');
    back();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search problems' }), { target: { value: 'rain' } });
    expect(rows()).toEqual(['Trapping Rain Water']);
    open('Trapping Rain Water');
    back();
    expect(rows()).toEqual(['Trapping Rain Water']);

    pick('Filter by difficulty', 'easy');
    expect(screen.getByText('No problems match these filters.')).toBeTruthy();
    click('button', 'Clear filters');
    expect(rows()).toHaveLength(2);
  });

  it('lists the latest edits first, so a problem added by link is on top', async () => {
    const storage = createMemoryAdapter();
    const repository = createLeetCodeRepository(storage);
    await repository.saveProblems([createProblem({ title: 'Two Sum', url: '', number: 1 }, 1)]);
    render(<Feature initial={await repository.load()} repository={repository} />);
    addProblem('https://leetcode.com/problems/lru-cache/');
    back();
    expect(rows()).toEqual(['Lru Cache', 'Two Sum']);
    expect(screen.getByRole('columnheader', { name: 'Edited' }).getAttribute('aria-sort')).toBe('descending');
  });

  it('sorts by the column you click, and reverses on a second click', async () => {
    await setup();
    for (const title of ['2. Add Two Numbers', '1. Two Sum', '3. Longest Substring']) {
      addProblem(title);
      back();
    }
    const sorted = (name: string) => screen.getByRole('columnheader', { name }).getAttribute('aria-sort');
    click('button', 'Number');
    expect(rows()).toEqual(['Two Sum', 'Add Two Numbers', 'Longest Substring']);
    expect(sorted('Number')).toBe('ascending');
    click('button', 'Title');
    expect(rows()).toEqual(['Add Two Numbers', 'Longest Substring', 'Two Sum']);
    expect(sorted('Number')).toBeNull();
    click('button', 'Title');
    expect(rows()).toEqual(['Two Sum', 'Longest Substring', 'Add Two Numbers']);
    expect(sorted('Title')).toBe('descending');
    // The latest edits are what you'd look for first.
    click('button', 'Edited');
    expect(sorted('Edited')).toBe('descending');
  });

  it('edits the title, number and link in a dialog', async () => {
    const { repository } = await setup();
    addProblem('Coin Chnge');
    expect(screen.queryByRole('link', { name: 'Open on LeetCode' })).toBeNull();
    choose('Problem options', 'Edit title and link');
    type('Title', 'Coin Change');
    type('Number', '322');
    type('Link', 'not a link');
    click('button', 'Save');
    expect(screen.getByRole('alert').textContent).toMatch(/web address/);
    expect((await repository.load()).problems[0].title).toBe('Coin Chnge');

    type('Link', 'leetcode.com/problems/coin-change');
    click('button', 'Save');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(heading()).toBe('322. Coin Change');
    expect(screen.getByRole('link', { name: 'Open on LeetCode' }).getAttribute('href')).toBe(
      'https://leetcode.com/problems/coin-change',
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Problem options' }));
  });

  it('cancelling a dialog changes nothing', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    choose('Problem options', 'Edit title and link');
    type('Title', 'Other');
    click('button', 'Cancel');
    expect(heading()).toBe('Two Sum');
    expect((await repository.load()).problems[0].title).toBe('Two Sum');
  });

  it('opens the existing problem instead of adding a duplicate', async () => {
    await setup();
    addProblem('https://leetcode.com/problems/two-sum/');
    back();
    addProblem('LRU Cache');
    back();
    addProblem('https://leetcode.com/problems/two-sum/description/');
    expect(heading()).toBe('Two Sum');
    expect(screen.getByRole('status').textContent).toMatch(/already track/);
    back();
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('deletes a problem after asking, and returns to the list', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    choose('Problem options', 'Delete problem');
    expect(heading()).toBe('Two Sum');
    choose('Problem options', 'Delete problem');
    expect(heading()).toBe('Problems');
    expect((await repository.load()).problems.filter((p) => p.deletedAt === null)).toEqual([]);
    confirm.mockRestore();
  });

  describe('recently deleted', () => {
    const deleteOpen = () => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
      choose('Problem options', 'Delete problem');
      confirm.mockRestore();
    };
    const goHash = (hash: string) =>
      act(() => {
        window.location.hash = hash;
        window.dispatchEvent(new Event('hashchange'));
      });

    it('brings a deleted problem back, from the list or its old address', async () => {
      const { repository } = await setup();
      addProblem('Two Sum');
      const address = window.location.hash;
      type('Tags', 'array');
      deleteOpen();
      expect(screen.getByText('Track your first problem')).toBeTruthy();
      choose('List options', 'Recently deleted');
      expect(heading()).toBe('Recently deleted');
      expect(screen.getByRole('listitem').textContent).toMatch(/Two Sum.*30 days left/);
      click('button', 'Restore Two Sum');
      expect(screen.getByRole('status').textContent).toMatch(/Restored “Two Sum”/);
      expect(screen.getByText('Nothing deleted')).toBeTruthy();
      back();
      expect(rows()).toEqual(['Two Sum']);
      expect((await repository.load()).problems[0]).toMatchObject({ tags: ['array'], deletedAt: null });

      open('Two Sum');
      deleteOpen();
      goHash(address);
      expect(heading()).toBe('Problem deleted');
      click('button', 'Restore problem');
      expect(heading()).toBe('Two Sum');
    });

    it('restores a deleted problem instead of adding it a second time', async () => {
      const { repository } = await setup();
      addProblem('https://leetcode.com/problems/two-sum/');
      type('Tags', 'array');
      deleteOpen();
      addProblem('https://leetcode.com/problems/two-sum/');
      expect(screen.getByRole('status').textContent).toMatch(/deleted.*restored/);
      expect(field('Tags').value).toBe('array');
      expect((await repository.load()).problems).toHaveLength(1);
    });

    it('deletes for good when asked, and after 30 days', async () => {
      const { repository } = await setup();
      addProblem('Two Sum');
      deleteOpen();
      choose('List options', 'Recently deleted');
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
      click('button', 'Delete all for good');
      confirm.mockRestore();
      expect((await repository.load()).problems).toEqual([]);
      cleanup();
      const old = { ...createProblem({ title: 'Old', url: '', number: null }, 1), deletedAt: 1 };
      await repository.saveProblems([old]);
      render(<Feature initial={await repository.load()} repository={repository} />);
      expect((await repository.load()).problems).toEqual([]);
    });
  });

  it('says so when the address leads to a problem that is gone', async () => {
    history.replaceState(null, '', '#/leetcode/gone');
    await setup();
    expect(screen.getByText(/no longer/)).toBeTruthy();
    back();
    expect(heading()).toBe('Problems');
  });

  it('a menu works from the keyboard', async () => {
    await setup();
    addProblem('Two Sum');
    const button = screen.getByRole('button', { name: 'Problem options' });
    fireEvent.click(button);
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('highlights the solution, saves edits as plain text, and remembers the language', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    click('tab', 'Solutions 1');
    const language = () => screen.getByRole('combobox', { name: 'Language' }) as HTMLSelectElement;
    expect(language().value).toBe('python');

    await waitFor(() => expect(document.querySelector('.cm-content')).toBeTruthy());
    const editor = EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;
    act(() => editor.dispatch({ changes: { from: 0, insert: 'def f():\n    return 1' } }));
    expect((await repository.load()).problems[0].solutions[0].code).toBe('def f():\n    return 1');
    const keyword = [...document.querySelectorAll('.cm-line span')].find((el) => el.textContent === 'def');
    expect(keyword?.className).toBeTruthy();

    pick('Language', 'java');
    // Looking at the notes and coming back changes nothing.
    click('tab', 'Notes');
    expect(screen.queryByRole('combobox', { name: 'Language' })).toBeNull();
    click('tab', 'Solutions 1');
    expect(language().value).toBe('java');
    back();
    addProblem('LRU Cache');
    click('tab', 'Solutions 1');
    expect(language().value).toBe('java');
    expect((await repository.load()).language).toBe('java');
  });

  it('keeps several solutions per problem, each with its own fields', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    click('tab', 'Solutions 1');
    const solutionTabs = () => within(screen.getByRole('tablist', { name: 'Solutions' })).getAllByRole('tab');
    type('Time', 'O(n^2)');
    // With only one there is nothing to move or delete.
    expect(screen.queryByRole('button', { name: 'Solution options' })).toBeNull();

    click('button', 'Add solution');
    expect(document.activeElement).toBe(field('Name'));
    expect(field('Time').value).toBe('');
    type('Name', 'Hash map');
    type('Time', 'O(n)');
    expect(solutionTabs().map((t) => t.textContent)).toEqual(['Brute force O(n²)', 'Hash map O(n)']);

    fireEvent.keyDown(solutionTabs()[1], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(solutionTabs()[0]);
    expect(field('Time').value).toBe('O(n^2)');
    expect((await repository.load()).problems[0].solutions).toMatchObject([
      { name: 'Brute force', time: 'O(n^2)' },
      { name: 'Hash map', time: 'O(n)' },
    ]);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    choose('Solution options', 'Delete solution');
    expect(solutionTabs()).toHaveLength(2);
    choose('Solution options', 'Delete solution');
    expect(solutionTabs().map((t) => t.title)).toEqual(['Hash map']);
    confirm.mockRestore();
  });

  it('reorders solutions and stays on the one being moved', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    click('tab', 'Solutions 1');
    click('button', 'Add solution');
    const saved = async () => (await repository.load()).problems[0].solutions.map((s) => s.name);
    expect(await saved()).toEqual(['Brute force', 'Better']);
    choose('Solution options', 'Move left');
    expect(await saved()).toEqual(['Better', 'Brute force']);
    expect(field('Name').value).toBe('Better');
    // Already first.
    click('button', 'Solution options');
    const left = screen.getByRole('menuitem', { name: 'Move left' });
    expect(left.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(left);
    expect(await saved()).toEqual(['Better', 'Brute force']);
  });

  it('says when changes could not be saved, and recovers', async () => {
    const repository = createLeetCodeRepository(createMemoryAdapter());
    const save = vi.spyOn(repository, 'saveProblems').mockResolvedValue(false);
    render(<Feature initial={await repository.load()} repository={repository} />);
    addProblem('Two Sum');
    expect((await screen.findByRole('alert')).textContent).toMatch(/aren’t saved/);
    expect(screen.getByText(/^Not saved/)).toBeTruthy();
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);

    save.mockRestore();
    click('button', 'Try again');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.getByText(/^Saved/)).toBeTruthy();
    expect((await repository.load()).problems).toHaveLength(1);
  });
});
