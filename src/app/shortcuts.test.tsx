import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createEventStore } from '../features/events';
import { createLeetCodeRepository } from '../features/leetcode';
import { createNotesRepository } from '../features/notes';
import { createTimerRepository } from '../features/timer';
import { createTodoStore } from '../features/todo';
import { createImageStore, createMemoryRecords } from '../lib/images';
import { memoryRecords } from '../lib/records';
import type { StorageAdapter } from '../lib/storage';
import { createMemoryAdapter } from '../test/memoryAdapter';
import { App } from './App';

beforeEach(() => history.replaceState(null, '', '#/todo'));
afterEach(cleanup);

async function start({ leetcode: shows = true, storage = createMemoryAdapter() }: { leetcode?: boolean; storage?: StorageAdapter } = {}) {
  const timer = createTimerRepository(storage);
  const leetcode = createLeetCodeRepository(storage);
  const notes = createNotesRepository(storage);
  const todos = createTodoStore(storage);
  const events = createEventStore(storage);
  render(
    <App
      initialTheme="light"
      timer={{ initial: await timer.load(), repository: timer }}
      leetcode={{ initial: await leetcode.load(), repository: leetcode }}
      notes={{ initial: await notes.load(), repository: notes }}
      todos={{ initial: [], store: todos }}
      events={{ initial: [], store: events }}
      images={createImageStore(createMemoryRecords())}
      backupFolder={memoryRecords()}
      setup={{ initial: { subjects: ['other'], leetcode: shows }, save: () => {}, subscribe: () => () => {} }}
    />,
  );
}
/** jsdom says later that the address changed. */
const settle = () => act(() => new Promise((r) => setTimeout(r, 10)));
const press = (key: string, more: KeyboardEventInit = {}, on: Element = document.body) => fireEvent.keyDown(on, { key, ...more });
const current = () => within(screen.getByRole('navigation', { name: 'Views' })).getAllByRole('link').find((a) => a.getAttribute('aria-current'))!.textContent;
const goWith = async (key: string) => {
  press(key);
  await settle();
  return current();
};

it('switches between the views with their numbers', async () => {
  await start();
  expect(await goWith('2')).toBe('Timer');
  expect(await goWith('3')).toBe('LeetCode');
  expect(await goWith('4')).toBe('Notes');
  expect(await goWith('1')).toBe('To-do');
  expect(await goWith('5')).toBe('To-do');
  expect(screen.getByRole('link', { name: 'Notes' }).title).toBe('Notes (4)');
});

it('counts only the views that show', async () => {
  await start({ leetcode: false });
  expect(await goWith('3')).toBe('Notes');
  expect(await goWith('4')).toBe('Notes');
});

it('leaves numbers to a field and to a window', async () => {
  await start();
  press('l');
  press('2', {}, screen.getByRole('textbox', { name: 'Add a task' }));
  press('2', { ctrlKey: true });
  press('?');
  press('2');
  await settle();
  expect(current()).toBe('To-do');
});

it('opens the settings', async () => {
  await start();
  expect(press(',', { ctrlKey: true })).toBe(false);
  expect(screen.getByRole('dialog', { name: /settings/i })).toBeTruthy();
});

it.each(['#/todo', '#/timer', '#/leetcode', '#/notes'])('lists the shortcuts in %s', async (hash) => {
  history.replaceState(null, '', hash);
  await start();
  press('?', { shiftKey: true });
  const list = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
  for (const group of ['Everywhere', 'To-do', 'Timer', 'Notes and LeetCode']) expect(within(list).getByRole('heading', { name: group })).toBeTruthy();
  expect(list.textContent).toContain('Ctrl+Z');
  fireEvent.click(within(list).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('lists them from the menu too, without LeetCode when that is hidden', async () => {
  await start({ leetcode: false });
  fireEvent.click(screen.getByRole('button', { name: 'To-do options' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Keyboard shortcuts' }));
  expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' }).textContent).not.toContain('LeetCode');
});

it('says that everything is saved, also while you write', async () => {
  await start();
  press('l');
  expect(press('s', { ctrlKey: true }, screen.getByRole('textbox', { name: 'Add a task' }))).toBe(false);
  expect(screen.getByText(/^Already saved/)).toBeTruthy();
});

it('says nothing about it over a window, and keeps the browser from saving the page', async () => {
  await start();
  press('?');
  expect(press('s', { ctrlKey: true })).toBe(false);
  expect(screen.queryByText(/^Already saved/)).toBeNull();
});

it('does not say that it is saved when it is not', async () => {
  const storage = createMemoryAdapter();
  await start({ storage: { ...storage, set: async (key, value) => {
    return key === 'todo.todos' ? false : storage.set(key, value);
  } } });
  press('l');
  const field = screen.getByRole('textbox', { name: 'Add a task' });
  fireEvent.change(field, { target: { value: 'Milk' } });
  fireEvent.submit(field.closest('form')!);
  await settle();
  press('s', { ctrlKey: true });
  expect(screen.queryByText(/^Already saved/)).toBeNull();
  expect(screen.getByText(/^Not saved/)).toBeTruthy();
});
