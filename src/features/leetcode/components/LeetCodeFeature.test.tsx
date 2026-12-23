import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
    expect(screen.getByText('No problems yet. Add one above.')).toBeTruthy();

    addProblem('https://leetcode.com/problems/two-sum/');
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Two Sum');

    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), { target: { value: 'Hash map of complements.' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Easy' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'solved' } });

    const [saved] = (await repository.load()).problems;
    expect(saved).toMatchObject({
      title: 'Two Sum',
      url: 'https://leetcode.com/problems/two-sum/',
      notes: 'Hash map of complements.',
      difficulty: 'easy',
      status: 'solved',
    });
    expect(screen.getByText(/1 of 1 solved/)).toBeTruthy();
  });

  it('switches between problems and filters the list', async () => {
    await setup();
    addProblem('1. Two Sum');
    addProblem('Trapping Rain Water');

    const list = screen.getByRole('list', { name: 'Problems' });
    fireEvent.click(within(list).getByText(/Two Sum/));
    expect((screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement).value).toBe('Two Sum');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search problems' }), { target: { value: 'rain' } });
    expect(within(list).queryByText(/Two Sum/)).toBeNull();
    expect(within(list).getByText(/Trapping Rain Water/)).toBeTruthy();
  });
});
