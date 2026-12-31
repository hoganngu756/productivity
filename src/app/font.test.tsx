import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { storage } from '../lib/storage';
import { loadFont, setFont } from './font';
import { FontSettings } from './FontSettings';

afterEach(async () => {
  cleanup();
  await setFont('figtree');
  localStorage.clear();
});
const shown = () => document.documentElement.dataset.font;

it('offers seven fonts, each written in itself, and remembers the one picked', async () => {
  render(<FontSettings />);
  const choices = screen.getAllByRole('radio') as HTMLInputElement[];
  expect(choices.map((el) => el.closest('label')!.textContent)).toEqual(['Figtree', 'Google Sans', 'Inter', 'Roboto', 'Open Sans', 'Atkinson Hyperlegible', 'Times New Roman']);
  expect(choices.map((el) => el.closest('label')!.dataset.font)).toEqual(['figtree', 'google-sans', 'inter', 'roboto', 'open-sans', 'atkinson', 'times']);
  expect(choices[0].checked).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Google Sans' }));
  expect(shown()).toBe('google-sans');
  expect((screen.getByRole('radio', { name: 'Google Sans' }) as HTMLInputElement).checked).toBe(true);
  expect(await storage.get('app.font')).toBe('google-sans');
});

it('starts with the one picked before, or the usual one when that is unknown', async () => {
  await storage.set('app.font', 'inter');
  await loadFont();
  expect(shown()).toBe('inter');
  await storage.set('app.font', 'comic');
  await loadFont();
  expect(shown()).toBeUndefined();
});
