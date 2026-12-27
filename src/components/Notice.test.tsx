import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useNotice } from '../lib/useNotice';
import { Notice } from './Notice';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const undo = vi.fn();
function Page() {
  const [notice, setNotice] = useNotice(null);
  return (
    <div className="page">
      <h1 tabIndex={-1}>Page</h1>
      <button onClick={() => setNotice('Deleted.', null, undo)}>Delete</button>
      <button onClick={() => setNotice('Imported.')}>Import</button>
      <Notice notice={notice} onClose={() => setNotice('')} />
    </div>
  );
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const text = () => screen.getByRole('status').textContent;
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

it('undoes, and leaves the focus on the page', () => {
  render(<Page />);
  press('Delete');
  expect(text()).toBe('Deleted.');
  press('Undo');
  expect(undo).toHaveBeenCalledOnce();
  expect(text()).toBe('');
  expect(document.activeElement).toBe(screen.getByRole('heading'));
});

it('goes away by itself, but not while you are on it', () => {
  render(<Page />);
  press('Delete');
  fireEvent.mouseEnter(screen.getByRole('status').parentElement!);
  wait(60_000);
  expect(text()).toBe('Deleted.');
  fireEvent.mouseLeave(screen.getByRole('status').parentElement!);
  wait(9_000);
  // Another one starts over.
  press('Delete');
  wait(9_000);
  expect(text()).toBe('Deleted.');
  wait(2_000);
  expect(text()).toBe('');
});

it('stays when it only has something to tell', () => {
  render(<Page />);
  press('Import');
  wait(60_000);
  expect(text()).toBe('Imported.');
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  press('Dismiss');
  expect(text()).toBe('');
});
