import { useSyncExternalStore } from 'react';
import { storage } from './storage';

/** The font that notes are written in. One choice for all of them. */
export const NOTE_FONTS = ['default', 'serif', 'times', 'mono', 'clean', 'technical', 'rounded', 'book', 'handwritten'] as const;
export type NoteFont = (typeof NOTE_FONTS)[number];

const KEY = 'notes.font';
let current: NoteFont = 'default';
const listeners = new Set<() => void>();

/** The default needs no data-note-font; tokens.css has the others. */
function show(font: NoteFont) {
  current = font;
  if (font === 'default') delete document.documentElement.dataset.noteFont;
  else document.documentElement.dataset.noteFont = font;
  listeners.forEach((changed) => changed());
}

export async function loadNoteFont() {
  const stored = await storage.get<NoteFont>(KEY);
  show(stored && NOTE_FONTS.includes(stored) ? stored : 'default');
}

export async function setNoteFont(font: NoteFont) {
  show(font);
  await storage.set(KEY, font);
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => listeners.delete(changed);
};

export const useNoteFont = () => useSyncExternalStore(subscribe, () => current);
