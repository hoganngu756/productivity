import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_COLORS, NEUTRALS, setColors, shades } from './colors';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.head.replaceChildren();
});

/** The color of the title bar before the app has started. */
function colorAtOpening(theme: string | null, systemIsDark: boolean) {
  if (theme) localStorage.setItem('productivity:app.theme', JSON.stringify(theme));
  vi.stubGlobal('matchMedia', () => ({ matches: systemIsDark }));
  const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
  document.head.replaceChildren(document.importNode(page.querySelector('meta[name="theme-color"]')!, true));
  new Function(page.querySelector('meta[name="theme-color"] + script')?.textContent ?? '')();
  return document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content;
}

it.each([
  [null, true, 'dark'],
  [null, false, 'light'],
  ['system', true, 'dark'],
  ['dark', false, 'dark'],
  ['light', true, 'light'],
] as const)('opens with the title bar of the theme: %s, system dark %s', (theme, systemIsDark, mode) => {
  expect(colorAtOpening(theme, systemIsDark)).toBe(NEUTRALS[mode]['--bg']);
});

it.each(['light', 'dark'] as const)('opens with your own background color in the %s theme', async (mode) => {
  const own = { ...DEFAULT_COLORS, background: '#3355aa' };
  await setColors(own);
  expect(colorAtOpening(mode, false)).toBe(shades(own)[mode]['--bg']);
  await setColors(DEFAULT_COLORS);
  expect(colorAtOpening(mode, false)).toBe(NEUTRALS[mode]['--bg']);
});
