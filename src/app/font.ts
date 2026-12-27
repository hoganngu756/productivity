import { useEffect, useState } from 'react';
import { storage } from '../lib/storage';

export type FontPreference = 'default' | 'serif' | 'mono';
export const FONTS: readonly FontPreference[] = ['default', 'serif', 'mono'];

const KEY = 'app.font';

export async function loadFont(): Promise<FontPreference> {
  const stored = await storage.get<string>(KEY);
  return FONTS.includes(stored as FontPreference) ? (stored as FontPreference) : 'default';
}

/** The default needs no data-font; tokens.css has the other two. */
export function applyFont(font: FontPreference) {
  if (font === 'default') delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = font;
}

export function useFont(initial: FontPreference) {
  const [font, setFont] = useState(initial);
  useEffect(() => {
    applyFont(font);
    void storage.set(KEY, font);
  }, [font]);
  return [font, setFont] as const;
}
