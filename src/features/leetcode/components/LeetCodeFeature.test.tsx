import { EditorView } from '@codemirror/view';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '../../../lib/storage';
import { createLeetCodeRepository } from '../services/repository';
import { LeetCodeFeature } from './LeetCodeFeature';

async function setup() {
  const storage = createMemoryAdapter();
  const repository = createLeetCodeRepository(storage);
  const initial = await repository.load();
  render(<LeetCodeFeature initial={initial} repository={repository} />);
  return { repository };
}

function addProblem(text: string) {
  fireEvent.change(screen.getByRole('textbox', { name: 'Add a problem' }), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
}

describe('LeetCodeFeature', () => {
  afterEach(cleanup);

  it('adds a problem from a link, opens it, and saves notes', async () => {
    const { repository } = await setup();
    expect(screen.getByRole('heading', { name: 'Track your first problem' })).toBeTruthy();
    // Nothing to search or filter yet.
    expect(screen.queryByRole('searchbox', { name: 'Search problems' })).toBeNull();

    addProblem('https://leetcode.com/problems/two-sum/');
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Two Sum');

    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), { target: { value: 'Hash map of complements.' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Easy' }));
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Status' })).getByRole('radio', { name: 'Solved' }));

    const [saved] = (await repository.load()).problems;
    expect(saved).toMatchObject({
      title: 'Two Sum',
      url: 'https://leetcode.com/problems/two-sum/',
      notes: 'Hash map of complements.',
      difficulty: 'easy',
      status: 'solved',
    });
    expect(screen.getByText(/1 solved of 1/)).toBeTruthy();
  });

  it('switches between problems and filters the list', async () => {
    await setup();
    addProblem('1. Two Sum');
    addProblem('Trapping Rain Water');

    const list = screen.getByRole('list', { name: 'Problems' });
    fireEvent.click(within(list).getByText(/Two Sum/));
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Two Sum');

    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search problems' }), { target: { value: 'rain' } });
    expect(within(list).queryByText(/Two Sum/)).toBeNull();
    expect(within(list).getByText(/Trapping Rain Water/)).toBeTruthy();

    expect(screen.getByRole('heading', { name: /Problems\s*1 of 2/ })).toBeTruthy();
    // Two Sum is still open in the editor, so say why it's missing from the list.
    expect(screen.getByText('This problem is hidden by your filters.')).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by difficulty' }), { target: { value: 'easy' } });
    expect(screen.getByText('Nothing matches these filters.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect((screen.getByRole('searchbox', { name: 'Search problems' }) as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('keeps the list order while you type, in both sort orders', async () => {
    // Each step a minute apart, so edit times are distinct.
    vi.useFakeTimers({ toFake: ['Date'] });
    let now = Date.UTC(2026, 0, 1);
    const tick = () => vi.setSystemTime((now += 60_000));
    await setup();
    for (const title of ['1. Two Sum', '2. Add Two Numbers', '3. Longest Substring Without Repeating Characters']) {
      tick();
      addProblem(title);
    }
    const list = screen.getByRole('list', { name: 'Problems' });
    const order = () => within(list).getAllByRole('button').map((b) => b.textContent?.match(/^(\d+)\./)?.[1]);

    expect(order()).toEqual(['1', '2', '3']);

    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), { target: { value: 'recent' } });
    fireEvent.click(within(list).getByText(/Two Sum/));
    const before = order();
    expect(before).toEqual(['3', '2', '1']);
    tick();
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), { target: { value: 'Hash map.' } });
    expect(order()).toEqual(before);

    // Picking another problem re-ranks: the one just edited moves to the top.
    fireEvent.click(within(list).getByText(/Add Two Numbers/));
    expect(order()).toEqual(['1', '3', '2']);
    vi.useRealTimers();
  });

  it('shows the link as text and edits it on demand', async () => {
    await setup();
    addProblem('https://leetcode.com/problems/two-sum/');
    expect(screen.getByRole('link', { name: 'leetcode.com/problems/two-sum' }).getAttribute('href')).toBe(
      'https://leetcode.com/problems/two-sum/',
    );
    expect(screen.queryByRole('textbox', { name: 'Link' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit link' }));
    const input = screen.getByRole('textbox', { name: 'Link' });
    fireEvent.change(input, { target: { value: 'https://leetcode.com/problems/3sum/' } });
    fireEvent.blur(input);
    expect(screen.getByRole('link', { name: 'leetcode.com/problems/3sum' })).toBeTruthy();
  });

  it('takes a link typed one character at a time', async () => {
    const { repository } = await setup();
    addProblem('Coin Change');
    const url = 'leetcode.com/problems/coin-change';
    const input = screen.getByRole('textbox', { name: 'Link' });
    for (let i = 1; i <= url.length; i++) {
      fireEvent.change(input, { target: { value: url.slice(0, i) } });
      expect(input.isConnected).toBe(true);
    }
    // false = default prevented, so the same Enter can't also press the newly focused button.
    expect(fireEvent.keyDown(input, { key: 'Enter' })).toBe(false);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit link' }));
    expect((await repository.load()).problems[0].url).toBe(`https://${url}`);
  });

  it('refuses an invalid link and says so', async () => {
    const { repository } = await setup();
    addProblem('Coin Change');
    const input = screen.getByRole('textbox', { name: 'Link' });
    fireEvent.change(input, { target: { value: 'not a link' } });
    fireEvent.blur(input);

    expect(screen.getByRole('alert').textContent).toMatch(/Not saved/);
    expect((await repository.load()).problems[0].url).toBe('');
  });

  it('opens the existing problem instead of adding a duplicate', async () => {
    await setup();
    addProblem('https://leetcode.com/problems/two-sum/');
    addProblem('LRU Cache');
    addProblem('https://leetcode.com/problems/two-sum/description/');

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Two Sum');
    expect(screen.getByRole('status').textContent).toMatch(/already track/);
  });

  it('lists a problem with a cleared title as Untitled', async () => {
    await setup();
    addProblem('LRU Cache');
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: '' } });
    expect(within(screen.getByRole('list', { name: 'Problems' })).getByText('Untitled')).toBeTruthy();
  });

  it('highlights the solution, saves edits as plain text, and remembers the language', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    const language = () => screen.getByRole('combobox', { name: 'Solution language' }) as HTMLSelectElement;
    expect(language().value).toBe('python');

    await waitFor(() => expect(document.querySelector('.cm-content')).toBeTruthy());
    const editor = EditorView.findFromDOM(document.querySelector<HTMLElement>('.cm-editor')!)!;
    act(() => editor.dispatch({ changes: { from: 0, insert: 'def f():\n    return 1' } }));
    expect((await repository.load()).problems[0].solutions[0].code).toBe('def f():\n    return 1');
    const keyword = [...document.querySelectorAll('.cm-line span')].find((el) => el.textContent === 'def');
    expect(keyword?.className).toBeTruthy();

    fireEvent.change(language(), { target: { value: 'java' } });
    addProblem('LRU Cache');
    expect(language().value).toBe('java');
    expect((await repository.load()).language).toBe('java');
  });

  it('keeps several solutions per problem, each with its own fields', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;
    const tabNames = () => screen.getAllByRole('tab').map((t) => t.textContent);
    fireEvent.change(field('Time'), { target: { value: 'O(n^2)' } });
    // The only solution can't be deleted.
    expect(screen.queryByRole('button', { name: 'Delete solution' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Add solution' }));
    expect(document.activeElement).toBe(field('Name'));
    expect(field('Time').value).toBe('');
    fireEvent.change(field('Name'), { target: { value: 'Hash map' } });
    fireEvent.change(field('Time'), { target: { value: 'O(n)' } });
    expect(tabNames()).toEqual(['Brute force', 'Hash map']);

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Hash map' }), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Brute force' }));
    expect(field('Time').value).toBe('O(n^2)');
    expect((await repository.load()).problems[0].solutions).toMatchObject([
      { name: 'Brute force', time: 'O(n^2)' },
      { name: 'Hash map', time: 'O(n)' },
    ]);

    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete solution' }));
    expect(tabNames()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Delete solution' }));
    expect(tabNames()).toEqual(['Hash map']);
    confirm.mockRestore();
  });

  it('reorders solutions and stays on the one being moved', async () => {
    const { repository } = await setup();
    addProblem('Two Sum');
    fireEvent.click(screen.getByRole('button', { name: 'Add solution' }));
    const saved = async () => (await repository.load()).problems[0].solutions.map((s) => s.name);
    expect(await saved()).toEqual(['Brute force', 'Better']);

    const left = screen.getByRole('button', { name: /Move left/ });
    fireEvent.click(left);
    expect(await saved()).toEqual(['Better', 'Brute force']);
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Better');
    expect(left.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(left);
    expect(await saved()).toEqual(['Better', 'Brute force']);
  });
});
