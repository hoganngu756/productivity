import { useEffect, useState } from 'react';
import { storage } from '../lib/storage';

export type ThemePreference = 'system' | 'light' | 'dark';
export const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

const KEY = 'app.theme';

export async function loadTheme(): Promise<ThemePreference> {
  const stored = await storage.get<string>(KEY);
  return THEMES.includes(stored as ThemePreference) ? (stored as ThemePreference) : 'system';
}

/** "system" removes data-theme so the prefers-color-scheme media query decides. */
export function applyTheme(theme: ThemePreference) {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

/** The installed app's title bar goes with the page. */
export function colorTitleBar() {
  const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function useTheme(initial: ThemePreference) {
  const [theme, setTheme] = useState(initial);
  useEffect(() => {
    applyTheme(theme);
    colorTitleBar();
    void storage.set(KEY, theme);
    if (theme !== 'system') return;
    const dark = window.matchMedia?.('(prefers-color-scheme: dark)');
    dark?.addEventListener('change', colorTitleBar);
    return () => dark?.removeEventListener('change', colorTitleBar);
  }, [theme]);
  return [theme, setTheme] as const;
}
