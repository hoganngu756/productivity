import { useSyncExternalStore } from 'react';
import { storage } from '../lib/storage';
import { colorTitleBar } from './theme';

export type Mode = 'light' | 'dark';
const MODES: readonly Mode[] = ['light', 'dark'];
type Shades = Record<string, string>;

/** Ready-made main colors, each with a shade for light and for dark pages. The first is the one in tokens.css. */
export const MAIN_COLORS = [
  { id: 'clay', name: 'Clay', light: '#c8553d', dark: '#e27a62' },
  { id: 'rose', name: 'Rose', light: '#c23a6b', dark: '#ec7fa3' },
  { id: 'purple', name: 'Purple', light: '#7b4fc4', dark: '#ab8ceb' },
  { id: 'blue', name: 'Blue', light: '#2f6bc4', dark: '#76a3ec' },
  { id: 'teal', name: 'Teal', light: '#1d7f75', dark: '#4bb8a8' },
  { id: 'green', name: 'Green', light: '#3b7d3a', dark: '#7cbb74' },
  { id: 'amber', name: 'Amber', light: '#a06000', dark: '#e0a94a' },
  { id: 'gray', name: 'Gray', light: '#5c5c5c', dark: '#b4b4b4' },
];
/** The timer's colors for breaks in tokens.css. */
export const BREAKS: Record<Mode, [short: string, long: string]> = { light: ['#2a8c7f', '#3b6db3'], dark: ['#4bb8a8', '#719be0'] };
/** For a break that would look like the main color, which is that of focusing. */
const OTHER_BREAKS = ['amber', 'rose', 'purple'];
/** Closer than this, two colors are easily mixed up. */
const LEAST_DIFFERENCE = 0.1;
export const BACKGROUNDS = [
  { id: 'warm', name: 'Warm', light: '#f6f3ee' },
  { id: 'gray', name: 'Gray', light: '#f3f3f3' },
  { id: 'blue', name: 'Blue', light: '#e6f0fc' },
  { id: 'green', name: 'Green', light: '#e6f4e8' },
  { id: 'pink', name: 'Pink', light: '#fdeaf0' },
  { id: 'purple', name: 'Purple', light: '#f0ebfc' },
];

/** Each is the id of a ready-made color, or #rrggbb. */
export interface Colors {
  main: string;
  background: string;
}
export const DEFAULT_COLORS: Colors = { main: 'clay', background: 'warm' };

/** The colors in tokens.css that go with the background. Its other colors are readable on these, so new ones are as bright. */
export const NEUTRALS: Record<Mode, Shades> = {
  light: {
    '--bg': '#f6f3ee',
    '--surface': '#ffffff',
    '--surface-2': '#efeae3',
    '--thumb': '#ffffff',
    '--popup': '#ffffff',
    '--popup-2': '#efeae3',
    '--popup-border': '#e2dbd2',
    '--board': '#efeae3',
    '--border': '#e2dbd2',
    '--field-border': '#958b7e',
    '--text': '#1f1c19',
    '--menu-text': '#1f1c19',
    '--muted': '#6c655d',
  },
  dark: {
    '--bg': '#141312',
    '--surface': '#1d1b19',
    '--surface-2': '#2a2724',
    '--thumb': '#46413b',
    '--popup': '#26231f',
    '--popup-2': '#35312c',
    '--popup-border': '#46413b',
    '--board': '#1d1b19',
    '--border': '#35312b',
    '--field-border': '#766e62',
    '--text': '#f2eee8',
    '--menu-text': '#f2eee8',
    '--muted': '#a39b91',
  },
};
const TEXT = ['--text', '--menu-text', '--muted'];
/** Stronger than this, a page is tiring to look at. */
const MOST_COLOR: Record<Mode, number> = { light: 0.045, dark: 0.025 };
const MOST_COLOR_IN_TEXT = 0.012;

// ----- Color math. Channels are 0 to 1; "linear" ones are in proportion to light. -----

type Three = [number, number, number];
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Three;
const toHex = (rgb: Three) =>
  '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');

const brightnessOf = (rgb: Three) => {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const brightness = (hex: string) => brightnessOf(channels(hex));
/** As WCAG measures it: 1 to 21. */
export function contrast(a: string, b: string) {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** OKLCH: colors with the same lightness and chroma look equally light and strong. */
interface Lch {
  l: number;
  c: number;
  h: number;
}
function toLch(hex: string): Lch {
  const [r, g, b] = channels(hex).map(toLinear);
  const [l, m, s] = [
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  ].map(Math.cbrt);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) };
}
/** How far apart two colors look: about 0.02 can just be seen, and black and white are 1 apart. */
export function difference(a: string, b: string) {
  const [p, q] = [toLch(a), toLch(b)];
  return Math.hypot(p.l - q.l, p.c * Math.cos(p.h) - q.c * Math.cos(q.h), p.c * Math.sin(p.h) - q.c * Math.sin(q.h));
}
function toRgb({ l, c, h }: Lch): Three {
  const [x, y] = [c * Math.cos(h), c * Math.sin(h)];
  const [L, M, S] = [
    l + 0.3963377774 * x + 0.2158037573 * y,
    l - 0.1055613458 * x - 0.0638541728 * y,
    l - 0.0894841775 * x - 1.291485548 * y,
  ].map((v) => v ** 3);
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ].map((v) => (v < 0 ? v * 12.92 : fromLinear(v))) as Three;
}
/** The same with less color, if a screen can't show it as strong as that. */
function shown(lch: Lch): Three {
  const fits = (c: number) => toRgb({ ...lch, c }).every((v) => v > -0.0005 && v < 1.0005);
  if (fits(lch.c)) return toRgb(lch);
  let [low, high] = [0, lch.c];
  for (let i = 0; i < 16; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return toRgb({ ...lch, c: low });
}
/** A hue that gives off this much light. */
function atBrightness(target: number, c: number, h: number) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const l = (low + high) / 2;
    if (brightnessOf(shown({ l, c, h })) < target) low = l;
    else high = l;
  }
  return toHex(shown({ l: high, c, h }));
}

// ----- From a choice to the app's colors -----

const WHITE = '#ffffff';
const INK = '#141312';
/** What global.css darkens the main color to for buttons, at rest and pointed at. */
const FILLS = [0.92, 0.84];

function mainShades(picked: string, pages: Shades, mode: Mode): Shades {
  const lch = toLch(picked);
  const behind = ['--bg', '--surface', '--surface-2', '--board', '--popup'].map((name) => pages[name]);
  const inks = mode === 'light' ? [WHITE, INK] : [INK, WHITE];
  const fit = (color: string): Shades | null => {
    if (behind.some((page) => contrast(color, page) < 3)) return null;
    const fills = FILLS.map((part) => toHex(channels(color).map((v) => v * part) as Three));
    const ink = inks.find((text) => fills.every((fill) => contrast(fill, text) >= 4.5));
    return ink ? { '--focus': color, '--on-focus': ink } : null;
  };
  // The nearest shade that can be seen and written on.
  for (let step = 0; step <= 200; step++)
    for (const l of [lch.l - step / 200, lch.l + step / 200]) {
      if (l < 0 || l > 1) continue;
      const found = fit(step === 0 ? picked : toHex(shown({ ...lch, l })));
      if (found) return found;
    }
  return {};
}

/** Only those to change. */
function breakShades(main: Record<Mode, string>, mode: Mode): Shades {
  // The same in light and dark, so that a break doesn't turn from one color into another.
  const close = [0, 1].map((i) => MODES.some((m) => difference(main[m], BREAKS[m][i]) < LEAST_DIFFERENCE));
  const others = MAIN_COLORS.filter(({ id }) => OTHER_BREAKS.includes(id));
  const taken = [main[mode], ...BREAKS[mode].filter((_, i) => !close[i])];
  const made: Shades = {};
  ['--short-break', '--long-break'].forEach((name, i) => {
    if (!close[i]) return;
    const apart = (color: string) => Math.min(...taken.map((other) => difference(color, other)));
    const best = others.map((o) => o[mode]).reduce((a, b) => (apart(b) > apart(a) ? b : a));
    taken.push(best);
    made[name] = best;
  });
  return made;
}

function backgroundShades(picked: string, mode: Mode): Shades {
  const { c, h } = toLch(picked);
  // A gray's hue is only rounding.
  const strength = c < 0.003 ? 0 : c;
  return Object.fromEntries(
    Object.entries(NEUTRALS[mode]).map(([name, hex]) => {
      let target = brightness(hex);
      // The page itself can go all the way to white or black.
      if (name === '--bg') target = mode === 'light' ? Math.max(target, brightness(picked)) : Math.min(target, brightness(picked));
      if (target > 0.999) return [name, WHITE];
      const most = TEXT.includes(name) ? MOST_COLOR_IN_TEXT : MOST_COLOR[mode];
      return [name, atBrightness(target, Math.min(strength, most), h)];
    }),
  );
}

/** What to change in tokens.css. */
export function shades({ main, background }: Colors): Record<Mode, Shades> {
  const ready = MAIN_COLORS.find(({ id }) => id === main);
  const page = BACKGROUNDS.find(({ id }) => id === background)?.light ?? background;
  if (main === DEFAULT_COLORS.main && background === DEFAULT_COLORS.background) return { light: {}, dark: {} };
  const of = (mode: Mode): Shades => {
    const neutrals = background === DEFAULT_COLORS.background ? {} : backgroundShades(page, mode);
    return { ...neutrals, ...mainShades(ready?.[mode] ?? main, { ...NEUTRALS[mode], ...neutrals }, mode) };
  };
  const [light, dark] = [of('light'), of('dark')];
  const focus = { light: light['--focus'], dark: dark['--focus'] };
  return { light: { ...light, ...breakShades(focus, 'light') }, dark: { ...dark, ...breakShades(focus, 'dark') } };
}

// ----- The choice itself -----

const KEY = 'app.colors';
/** The page's color in light and dark, which index.html gives the title bar before the app has started. */
const TITLE_BAR_KEY = 'app.titleBar';
const STYLE_ID = 'own-colors';
const isColor = (value: unknown, ready: readonly { id: string }[]): value is string =>
  typeof value === 'string' && (/^#[0-9a-f]{6}$/i.test(value) || ready.some(({ id }) => id === value));

let current = DEFAULT_COLORS;
const listeners = new Set<() => void>();

function show(colors: Colors) {
  current = colors;
  document.getElementById(STYLE_ID)?.remove();
  // Open notes and problems are then a sheet on it.
  document.documentElement.toggleAttribute('data-own-background', colors.background !== DEFAULT_COLORS.background);
  const made = shades(colors);
  if (Object.keys(made.light).length > 0) {
    const [light, dark] = MODES.map((mode) =>
      Object.entries(made[mode])
        .map(([name, value]) => `${name}: ${value};`)
        .join(' '),
    );
    const style = document.createElement('style');
    style.id = STYLE_ID;
    // The same cases as in tokens.css. "html" makes these win.
    style.textContent = `html:root { ${light} }
@media (prefers-color-scheme: dark) { html:root:not([data-theme='light']) { ${dark} } }
html:root[data-theme='dark'] { ${dark} }`;
    document.head.append(style);
  }
  void storage.set(TITLE_BAR_KEY, { light: made.light['--bg'] ?? NEUTRALS.light['--bg'], dark: made.dark['--bg'] ?? NEUTRALS.dark['--bg'] });
  colorTitleBar();
  listeners.forEach((changed) => changed());
}

export async function loadColors() {
  const stored = await storage.get<Partial<Colors> | null>(KEY);
  show({
    main: isColor(stored?.main, MAIN_COLORS) ? stored.main : DEFAULT_COLORS.main,
    background: isColor(stored?.background, BACKGROUNDS) ? stored.background : DEFAULT_COLORS.background,
  });
}

export async function setColors(change: Partial<Colors>) {
  show({ ...current, ...change });
  await storage.set(KEY, current);
}

const subscribe = (changed: () => void) => {
  listeners.add(changed);
  return () => listeners.delete(changed);
};
export const useColors = () => useSyncExternalStore(subscribe, () => current);
