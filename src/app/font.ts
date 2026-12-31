import { useSyncExternalStore } from 'react';
import { storage } from '../lib/storage';

/** The font of the whole app. tokens.css says what each is. Notes have more of their own: see noteFont.ts. */
export const FONTS = [
  { id: 'figtree', name: 'Figtree' },
  { id: 'google-sans', name: 'Google Sans' },
  { id: 'inter', name: 'Inter' },
  { id: 'roboto', name: 'Roboto' },
  { id: 'open-sans', name: 'Open Sans' },
  { id: 'atkinson', name: 'Atkinson Hyperlegible' },
  { id: 'times', name: 'Times New Roman' },
] as const;
export type Font = (typeof FONTS)[number]['id'];

const KEY = 'app.font';
const DEFAULT: Font = 'figtree';
let current: Font = DEFAULT;
const listeners = new Set<() => void>();

/** The default needs no data-font. */
function show(font: Font) {
  current = font;
  if (font === DEFAULT) delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = font;
  listeners.forEach((changed) => changed());
}

export async function loadFont() {
  const stored = await storage.get<string>(KEY);
  show(FONTS.find(({ id }) => id === stored)?.id ?? DEFAULT);
}

export async function setFont(font: Font) {
  show(font);
  await storage.set(KEY, font);
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => listeners.delete(changed);
};
export const useFont = () => useSyncExternalStore(subscribe, () => current);
