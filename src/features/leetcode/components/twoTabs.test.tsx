import { EditorView } from '@codemirror/view';
import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createLocalStorageAdapter } from '../../../lib/storage';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import { createLeetCodeRepository } from '../services/repository';
import { LeetCodeFeature } from './LeetCodeFeature';

const Feature = (props: UseProblemsOptions) => <LeetCodeFeature data={useProblems(props)} />;

const KEY = 'productivity:leetcode.problems';
const repository = () => createLeetCodeRepository(createLocalStorageAdapter());

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#/leetcode');
});
afterEach(cleanup);

/** Its own state and repository over the shared localStorage, like a real tab. */
async function openTab() {
  const repo = repository();
  const { container } = render(<Feature initial={await repo.load()} repository={repo} />);
  return within(container);
}
type Tab = Awaited<ReturnType<typeof openTab>>;

/** Lets pending saves finish. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 10)));
/** What the browser sends to the other tabs after a write. */
async function notify() {
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
  await settle();
}
/** Both "tabs" share jsdom's one address, so each step says where it starts from. */
const go = (path: string) =>
  act(() => {
    window.location.hash = `#/leetcode${path}`;
    window.dispatchEvent(new Event('hashchange'));
  });
async function addProblem(tab: Tab, text: string) {
  go('');
  fireEvent.click(tab.getByRole('button', { name: 'Add problem' }));
  const dialog = within(tab.getByRole('dialog'));
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: text } });
  fireEvent.click(dialog.getByRole('button', { name: 'Add problem' }));
  await settle();
}
const field = (tab: Tab, name: string) => tab.getByRole('textbox', { name }) as HTMLInputElement;
/** The rich text editor behind a field, once it has loaded. */
const notesEditor = async (tab: Tab) =>
  ((await tab.findByRole('textbox', { name: 'Notes' })) as unknown as { editor: Editor }).editor;
const savedTitles = async () => (await repository().load()).problems.map((p) => p.title).sort();

it('a save keeps what another tab saved, even if this tab never heard about it', async () => {
  const one = await openTab();
  const two = await openTab();
  await addProblem(one, 'Two Sum');
  await addProblem(two, 'LRU Cache');
  expect(await savedTitles()).toEqual(['LRU Cache', 'Two Sum']);
});

it('shows changes from another tab in the open problem, code included', async () => {
  const one = await openTab();
  await addProblem(one, 'Two Sum');
  const two = await openTab();
  for (const tab of [one, two]) fireEvent.click(tab.getByRole('tab', { name: 'Solutions 1' }));
  await waitFor(() => expect(document.querySelectorAll('.cm-editor')).toHaveLength(2));
  const [codeOne, codeTwo] = [...document.querySelectorAll<HTMLElement>('.cm-editor')].map((el) => EditorView.findFromDOM(el)!);

  for (const tab of [one, two]) fireEvent.click(tab.getByRole('tab', { name: 'Notes' }));
  const [notesOne, notesTwo] = [await notesEditor(one), await notesEditor(two)];
  act(() => void notesOne.commands.setContent('<h2>Hash map.</h2>'));
  fireEvent.change(field(one, 'Tags'), { target: { value: 'array' } });
  act(() => codeOne.dispatch({ changes: { from: 0, insert: 'return 1' } }));
  await settle();
  await notify();

  expect(notesTwo.getHTML()).toBe(notesOne.getHTML());
  expect(notesTwo.getHTML()).toContain('<h2>Hash map.</h2>');
  expect(field(two, 'Tags').value).toBe('array');
  expect(codeTwo.state.doc.toString()).toBe('return 1');
});

it('a problem deleted in another tab stays deleted', async () => {
  const one = await openTab();
  await addProblem(one, 'Two Sum');
  await addProblem(one, 'LRU Cache');
  const two = await openTab();
  const [, ...rest] = (await repository().load()).problems;
  await repository().saveProblems(rest);
  await notify();
  await addProblem(two, 'Coin Change');
  expect(await savedTitles()).toEqual(['Coin Change', 'Two Sum']);
});

it('keeps everything in the page when the saved data disappears, and saves it with the next edit', async () => {
  const tab = await openTab();
  await addProblem(tab, 'Two Sum');
  localStorage.clear();
  await notify();
  expect(tab.getByRole('heading', { level: 1 }).textContent).toBe('1. Two Sum');
  await addProblem(tab, 'LRU Cache');
  expect(await savedTitles()).toEqual(['LRU Cache', 'Two Sum']);
});
