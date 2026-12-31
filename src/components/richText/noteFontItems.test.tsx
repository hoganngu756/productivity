import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { loadNoteFont, setNoteFont } from '../../lib/noteFont';
import { storage } from '../../lib/storage';
import { Menu } from '../Menu';
import { useNoteFontItems } from './noteFontItems';

afterEach(async () => {
  cleanup();
  await setNoteFont('default');
  localStorage.clear();
});

function Options() {
  return <Menu label="Options" items={[...useNoteFontItems(), { label: 'Delete', group: '', onSelect: () => {} }]} />;
}
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Options' }));
const fonts = () => within(screen.getByRole('group', { name: 'Font for all notes' })).getAllByRole('menuitemradio');

it('offers nine fonts by name, apart from the other options, and remembers the one picked', async () => {
  render(<Options />);
  open();
  expect(fonts().map((el) => el.textContent?.replace('Ag', ''))).toEqual([
    'Default', 'Georgia', 'Times New Roman', 'Mono', 'Inter', 'IBM Plex', 'Nunito', 'Lora', 'Kalam',
  ]);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Kalam' }));
  expect(document.documentElement.dataset.noteFont).toBe('handwritten');
  expect(await storage.get('notes.font')).toBe('handwritten');
  open();
  expect(screen.getByRole('menuitemradio', { checked: true }).textContent).toBe('AgKalam');
});

const focused = () => document.activeElement?.textContent?.replace('Ag', '');
const press = (...keys: string[]) => keys.map((key) => (fireEvent.keyDown(document.activeElement!, { key }), focused()));

it('moves by row and by column with the arrow keys', () => {
  render(<Options />);
  open();
  expect(focused()).toBe('Default');
  expect(press('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown')).toEqual(['Georgia', 'Inter', 'Lora', 'Delete', 'Default']);
  expect(press('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp')).toEqual(['Delete', 'Nunito', 'Mono', 'Default', 'Delete']);
  expect(press('ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowRight')).toEqual(['Kalam', 'Lora', 'Kalam', 'Delete', 'Default']);
});

it('starts on the picked font with the keyboard', async () => {
  await setNoteFont('book');
  render(<Options />);
  open();
  expect(focused()).toBe('Lora');
});

it('starts with the stored font, and with the default for anything unknown', async () => {
  await storage.set('notes.font', 'serif');
  await loadNoteFont();
  expect(document.documentElement.dataset.noteFont).toBe('serif');
  await storage.set('notes.font', 'comic');
  await loadNoteFont();
  expect(document.documentElement.dataset.noteFont).toBeUndefined();
});
