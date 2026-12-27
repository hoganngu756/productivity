import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { loadNoteFont, setNoteFont } from '../../lib/noteFont';
import { storage } from '../../lib/storage';
import { NoteFontMenu } from './NoteFontMenu';

afterEach(async () => {
  cleanup();
  await setNoteFont('default');
  localStorage.clear();
});

const open = () => fireEvent.click(screen.getByRole('button', { name: /^Font:/ }));

it('offers eight styles and remembers the one picked', async () => {
  render(<NoteFontMenu />);
  open();
  expect(screen.getAllByRole('menuitemradio').map((el) => el.textContent?.replace('Ag', ''))).toEqual([
    'Default', 'Serif', 'Mono', 'Clean', 'Technical', 'Rounded', 'Book', 'Handwritten',
  ]);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Handwritten' }));
  expect(document.documentElement.dataset.noteFont).toBe('handwritten');
  expect(screen.getByRole('button', { name: 'Font: Handwritten' })).toBeTruthy();
  expect(await storage.get('notes.font')).toBe('handwritten');
});

it('changes every editor’s button at once', () => {
  render(
    <>
      <NoteFontMenu />
      <NoteFontMenu />
    </>,
  );
  fireEvent.click(screen.getAllByRole('button', { name: 'Font: Default' })[0]);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Book' }));
  expect(screen.getAllByRole('button', { name: 'Font: Book' })).toHaveLength(2);
});

it('starts with the stored style, and with the default for anything unknown', async () => {
  await storage.set('notes.font', 'serif');
  await loadNoteFont();
  expect(document.documentElement.dataset.noteFont).toBe('serif');
  await storage.set('notes.font', 'comic');
  await loadNoteFont();
  expect(document.documentElement.dataset.noteFont).toBeUndefined();
});
