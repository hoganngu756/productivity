import { EditorView } from '@codemirror/view';
import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../test/memoryAdapter';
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
    expect(heading()).toBe('1. Two Sum');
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

  it('says at the top of a problem whether it is saved, next to the way back', async () => {
    await setup();
    addProblem('Two Sum');
    const bar = screen.getByRole('link', { name: 'Problems' }).parentElement!;
    expect(within(bar).getByText('Saved, last edited just now')).toBeTruthy();
    // A row of its own, above the title.
    expect(within(bar).queryByRole('heading')).toBeNull();
    expect(screen.getAllByText(/last edited/)).toHaveLength(1);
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
    expect(rows()).toEqual(['LRU Cache', 'Two Sum']);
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

  it('remembers how you sorted the list', async () => {
    const { repository } = await setup();
    for (const title of ['Two Sum', '3Sum']) {
      addProblem(title);
      back();
    }
    click('button', 'Number');
    click('button', 'Number');
    expect(rows()).toEqual(['3Sum', 'Two Sum']);
    click('button', 'Number');
    const initial = await repository.load();
    cleanup();
    render(<Feature initial={initial} repository={repository} />);
    expect(rows()).toEqual(['Two Sum', '3Sum']);
    expect(screen.getByRole('columnheader', { name: 'Number' }).getAttribute('aria-sort')).toBe('ascending');
  });

  it('sorts by the latest edits when what was saved makes no sense', async () => {
    const storage = createMemoryAdapter();
    await storage.set('leetcode.sort', { column: 'nonsense', descending: false });
    expect((await createLeetCodeRepository(storage).load()).sort).toEqual({ column: 'edited', descending: true });
  });

  it('groups the list by pattern, which it remembers', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    pick('Pattern', 'arrays-hashing');
    pick('Status', 'solved');
    back();
    addProblem('Valid Anagram');
    pick('Pattern', 'arrays-hashing');
    back();
    addProblem('3Sum');
    // From the tags, once you're done typing them.
    type('Tags', 'array, two pointers');
    fireEvent.blur(field('Tags'));
    expect((screen.getByRole('combobox', { name: 'Pattern' }) as HTMLSelectElement).value).toBe('two-pointers');
    back();
    addProblem('Mystery');
    back();

    expect(screen.queryByRole('rowheader')).toBeNull();
    click('radio', 'By pattern');
    const groups = () => screen.getAllByRole('rowheader').map((g) => g.textContent);
    const links = () => within(screen.getByRole('table')).getAllByRole('link').map((a) => a.textContent);
    expect(groups()).toEqual(['Arrays & Hashing1 of 2 solved', 'Two Pointers0 of 1 solved', 'No pattern0 of 1 solved']);
    expect(links()).toEqual(['Valid Anagram', 'Two Sum', '3Sum', 'Mystery']);
    expect((await repository.load()).grouped).toBe(true);

    click('button', /^Arrays & Hashing/);
    expect(links()).toEqual(['3Sum', 'Mystery']);
    // Closed groups must not hide what you search for.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'anagram' } });
    expect(links()).toEqual(['Valid Anagram']);
    expect(groups()).toEqual(['Arrays & Hashing1 of 2 solved']);
    click('button', 'Clear filters');
    expect(links()).toEqual(['3Sum', 'Mystery']);
    click('radio', 'All');
    expect(rows()).toHaveLength(4);
  });

  it('keeps patterns closed while you visit a problem and next time, and closes or opens all', async () => {
    const { repository } = await setup();
    for (const title of ['Two Sum', '3Sum', 'Mystery']) {
      addProblem(title);
      back();
    }
    expect(screen.queryByRole('button', { name: 'Close all' })).toBeNull();
    click('radio', 'By pattern');
    const links = () => within(screen.getByRole('table')).queryAllByRole('link').map((a) => a.textContent);
    click('button', /^Arrays & Hashing/);
    click('button', /^No pattern/);
    expect(links()).toEqual(['3Sum']);
    open('3Sum');
    back();
    expect(links()).toEqual(['3Sum']);

    const initial = await repository.load();
    cleanup();
    render(<Feature initial={initial} repository={repository} />);
    expect(links()).toEqual(['3Sum']);
    click('button', 'Close all');
    expect(links()).toEqual([]);
    click('button', 'Open all');
    expect(links()).toEqual(['Two Sum', '3Sum', 'Mystery']);
    // Nothing is closed while you search.
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'sum' } });
    expect(screen.queryByRole('button', { name: 'Close all' })).toBeNull();
  });

  it('changes the status from the list, without the row moving away', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    back();
    addProblem('Mystery');
    back();
    expect(rows()).toEqual(['Mystery', 'Two Sum']);
    click('button', 'Status of Two Sum: To do');
    expect(screen.getAllByRole('menuitemradio').map((i) => [i.textContent, i.getAttribute('aria-checked')])).toEqual([
      ['To do', 'true'],
      ['Attempted', 'false'],
      ['Solved', 'false'],
      ['Needs review', 'false'],
    ]);
    click('menuitemradio', 'Solved');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Status of Two Sum: Solved' }));
    expect(screen.getByText('1 of 2 solved')).toBeTruthy();
    expect(rows()).toEqual(['Mystery', 'Two Sum']);
    expect((await repository.load()).problems.find((p) => p.title === 'Two Sum')!.status).toBe('solved');

    // It stays in a filtered list too, until you filter again.
    pick('Filter by status', 'solved');
    click('button', 'Status of Two Sum: Solved');
    click('menuitemradio', 'Needs review');
    expect(rows()).toEqual(['Two Sum']);
    pick('Filter by status', 'todo');
    expect(rows()).toEqual(['Mystery']);
    click('button', 'Clear filters');
    expect(rows()).toEqual(['Two Sum', 'Mystery']);
  });

  it('fills in problems from before from NeetCode, and can undo it', async () => {
    const storage = createMemoryAdapter();
    const repository = createLeetCodeRepository(storage);
    const old = (title: string, at: number) => ({
      ...createProblem({ title, url: '', number: null }, at),
      number: null,
      url: '',
      pattern: null,
      difficulty: 'medium' as const,
    });
    const before = [old('Mystery', 3000), old('Two Sum', 2000), old('Trapping Rain Water', 1000)];
    await repository.saveProblems(before);
    render(<Feature initial={await repository.load()} repository={repository} />);
    const load = async () => {
      await act(() => new Promise((r) => setTimeout(r, 5)));
      return (await repository.load()).problems.map((p) => [p.title, p.number, p.difficulty, p.pattern]);
    };
    choose('List options', 'Fill in from NeetCode 250');
    expect(screen.getByRole('status').textContent).toBe('Filled in 2 problems from NeetCode 250.');
    expect(await load()).toEqual([
      ['Mystery', null, 'medium', null],
      ['Two Sum', 1, 'easy', 'arrays-hashing'],
      ['Trapping Rain Water', 42, 'hard', 'two-pointers'],
    ]);
    // It is not an edit of yours.
    expect(rows()).toEqual(['Mystery', 'Two Sum', 'Trapping Rain Water']);
    click('button', 'Undo');
    expect(await load()).toEqual(before.map((p) => [p.title, null, 'medium', null]));

    choose('List options', 'Fill in from NeetCode 250');
    choose('List options', 'Fill in from NeetCode 250');
    expect(screen.getByRole('status').textContent).toBe('Nothing to fill in from NeetCode 250.');
  });

  it('shows the pattern in the plain list only, and sorts by it', async () => {
    await setup();
    for (const title of ['Mystery', 'Course Schedule', 'Two Sum']) {
      addProblem(title);
      back();
    }
    const patterns = () => screen.getAllByRole('row').slice(1).map((r) => r.querySelector('[data-column=pattern]')?.textContent);
    expect(patterns()).toEqual(['Arrays & Hashing', 'Graphs', '']);
    click('button', 'Pattern');
    expect(rows()).toEqual(['Two Sum', 'Course Schedule', 'Mystery']);
    // Those without one stay last.
    click('button', 'Pattern');
    expect(rows()).toEqual(['Course Schedule', 'Two Sum', 'Mystery']);
    click('radio', 'By pattern');
    expect(screen.queryByRole('columnheader', { name: 'Pattern' })).toBeNull();
  });

  it('counts what needs review next to what is solved', async () => {
    await setup();
    for (const [title, status] of [['Two Sum', 'solved'], ['Valid Anagram', 'review'], ['3Sum', 'todo']]) {
      addProblem(title);
      pick('Status', status);
      back();
    }
    expect(screen.getByText('1 of 3 solved, 1 to review')).toBeTruthy();
    click('radio', 'By pattern');
    expect(screen.getAllByRole('rowheader').map((g) => g.textContent)).toEqual([
      'Arrays & Hashing1 of 2 solved, 1 to review',
      'Two Pointers0 of 1 solved',
    ]);
  });

  it('has the font for all notes in the options of a problem', async () => {
    await setup();
    addProblem('Coin Change');
    click('button', 'Problem options');
    expect(screen.getByRole('group', { name: 'Font for all notes' })).toBeTruthy();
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
    expect(heading()).toBe('1. Two Sum');
    expect((await repository.load()).problems[0].title).toBe('Two Sum');
  });

  it('opens the existing problem instead of adding a duplicate', async () => {
    await setup();
    addProblem('https://leetcode.com/problems/two-sum/');
    back();
    addProblem('LRU Cache');
    back();
    addProblem('https://leetcode.com/problems/two-sum/description/');
    expect(heading()).toBe('1. Two Sum');
    expect(screen.getByRole('status').textContent).toMatch(/already track/);
    back();
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('deletes a problem, returns to the list, and can undo it', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    const confirm = vi.spyOn(window, 'confirm');
    choose('Problem options', 'Delete problem');
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
    expect(heading()).toBe('Problems');
    expect((await repository.load()).problems.filter((p) => p.deletedAt === null)).toEqual([]);
    expect(screen.getByRole('status').textContent).toBe('Deleted “Two Sum”.');
    click('button', 'Undo');
    expect(rows()).toEqual(['Two Sum']);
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
      expect(heading()).toBe('1. Two Sum');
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
    const items = [...screen.getByRole('menu').querySelectorAll('button')];
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: 'End' });
    expect(document.activeElement).toBe(items.at(-1));
    fireEvent.keyDown(items.at(-1)!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items.at(-2));
    fireEvent.keyDown(items.at(-2)!, { key: 'Escape' });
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
    const hint = document.getElementById(document.querySelector('.cm-content')!.getAttribute('aria-describedby')!);
    expect(hint?.textContent).toBe('Tab indents. Press Esc, then Tab, to leave.');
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

describe('keys', () => {
  beforeEach(() => history.replaceState(null, '', '#/leetcode'));
  const press = (key: string, more: KeyboardEventInit = {}, on: Element = document.activeElement ?? document.body) => fireEvent.keyDown(on, { key, ...more });

  it('adds with N, goes through the rows with the arrow keys, and undoes deleting', async () => {
    await setup();
    addProblem('Two Sum');
    back();
    addProblem('Heaps');
    back();
    const [first, second] = rows();
    act(() => (document.activeElement as HTMLElement).blur());
    press('ArrowDown');
    expect(document.activeElement!.textContent).toBe(first);
    press('ArrowDown');
    expect(document.activeElement!.textContent).toBe(second);
    open('Heaps');
    choose('Problem options', 'Delete problem');
    act(() => void window.dispatchEvent(new Event('hashchange')));
    expect(rows()).toHaveLength(1);
    press('z', { ctrlKey: true }, document.body);
    expect(rows()).toHaveLength(2);
    expect(press('n', {}, document.body)).toBe(false);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
