import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { storage } from '../lib/storage';
import { FontSwitch } from './FontSwitch';
import { applyFont, loadFont, useFont, type FontPreference } from './font';

afterEach(() => {
  cleanup();
  localStorage.clear();
  applyFont('default');
});

function Switch({ initial = 'default' as FontPreference }) {
  const [font, setFont] = useFont(initial);
  return <FontSwitch font={font} onChange={setFont} />;
}

it('offers Default, Serif and Mono, and remembers the one picked', async () => {
  render(<Switch />);
  fireEvent.click(screen.getByRole('button', { name: 'Font: Default' }));
  expect(screen.getAllByRole('menuitemradio').map((el) => el.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Serif' }));
  expect(document.documentElement.dataset.font).toBe('serif');
  expect(screen.getByRole('button', { name: 'Font: Serif' })).toBeTruthy();
  expect(await loadFont()).toBe('serif');
});

it('moves across the choices with the left and right arrows', () => {
  render(<Switch />);
  fireEvent.click(screen.getByRole('button', { name: 'Font: Default' }));
  const menu = screen.getByRole('menu');
  expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Default' }));
  fireEvent.keyDown(menu, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Serif' }));
  fireEvent.keyDown(menu, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'Default' }));
});

it('falls back to the default for anything unknown', async () => {
  await storage.set('app.font', 'comic');
  expect(await loadFont()).toBe('default');
  applyFont('default');
  expect(document.documentElement.dataset.font).toBeUndefined();
});
