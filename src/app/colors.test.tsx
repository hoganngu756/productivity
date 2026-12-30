import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { storage } from '../lib/storage';
import { ColorSettings } from './ColorSettings';
import { BACKGROUNDS, BREAKS, MAIN_COLORS, NEUTRALS, contrast, difference, loadColors, setColors, shades, type Mode } from './colors';

afterEach(async () => {
  cleanup();
  await setColors({ main: 'clay', background: 'warm' });
  localStorage.clear();
});

const css = readFileSync('src/styles/tokens.css', 'utf8');
/** What tokens.css has for a mode: dark only lists what differs. */
const tokens = (mode: Mode) => {
  const read = (block: string) => Object.fromEntries([...block.matchAll(/(--[\w-]+): (#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
  const light = read(css.slice(css.indexOf(':root {'), css.indexOf('@media')));
  return mode === 'light' ? light : { ...light, ...read(css.slice(css.indexOf(":root[data-theme='dark']"))) };
};
const MODES = ['light', 'dark'] as const;
const CUSTOM = ['#000000', '#ffffff', '#ffff00', '#39ff14', '#00ffff', '#ff0000', '#0000ff', '#ff00ff', '#808080', '#ffc0cb', '#3a1f00', '#7f7fff'];
const mains = [...MAIN_COLORS.map((c) => c.id), ...CUSTOM];
const backgrounds = [...BACKGROUNDS.map((c) => c.id), ...CUSTOM];
const darker = (hex: string, part: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * part).toString(16).padStart(2, '0')).join('');
const PAGES = ['--bg', '--surface', '--surface-2', '--board', '--popup'];

describe('shades', () => {
  it('knows the neutral colors of tokens.css', () => {
    for (const mode of MODES) expect(tokens(mode)).toMatchObject(NEUTRALS[mode]);
  });

  it('knows the main and break colors of tokens.css', () => {
    for (const mode of MODES) {
      expect(tokens(mode)['--focus']).toBe(MAIN_COLORS[0][mode]);
      expect([tokens(mode)['--short-break'], tokens(mode)['--long-break']]).toEqual(BREAKS[mode]);
    }
  });

  it('changes nothing for the colors the app comes with', () => {
    expect(shades({ main: 'clay', background: 'warm' })).toEqual({ light: {}, dark: {} });
  });

  it.each(MODES)('keeps the main color visible and what is on it readable, %s', (mode) => {
    for (const main of mains)
      for (const background of backgrounds) {
        const c = { ...tokens(mode), ...shades({ main, background })[mode] };
        for (const page of PAGES) expect(contrast(c['--focus'], c[page]), `${main} on ${background} ${page}`).toBeGreaterThanOrEqual(3);
        for (const part of [0.92, 0.84])
          expect(contrast(darker(c['--focus'], part), c['--on-focus']), `text on ${main}`).toBeGreaterThanOrEqual(4.5);
      }
  });

  it.each(MODES)('keeps text readable on every background, %s', (mode) => {
    for (const background of backgrounds) {
      const c = { ...tokens(mode), ...shades({ main: 'clay', background })[mode] };
      for (const text of ['--text', '--muted', '--link', '--easy', '--medium', '--hard', '--overdue'])
        for (const page of PAGES) expect(contrast(c[text], c[page]), `${text} on ${background} ${page}`).toBeGreaterThanOrEqual(4.5);
      for (const page of ['--bg', '--surface']) expect(contrast(c['--field-border'], c[page])).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(MODES)('keeps the three timer colors apart, %s', (mode) => {
    for (const main of mains)
      for (const background of ['warm', 'pink', '#ffffff', '#000000']) {
        const c = { ...tokens(mode), ...shades({ main, background })[mode] };
        const [focus, short, long] = [c['--focus'], c['--short-break'], c['--long-break']];
        for (const [a, b] of [[focus, short], [focus, long], [short, long]]) expect(difference(a, b), `${main}: ${a} and ${b}`).toBeGreaterThanOrEqual(0.1);
        for (const color of [short, long]) {
          for (const page of PAGES) expect(contrast(color, c[page]), `${color} on ${page}`).toBeGreaterThanOrEqual(3);
          expect(contrast(darker(color, 0.92), c['--on-break'])).toBeGreaterThanOrEqual(4.5);
        }
      }
  });

  it('only changes the break that looks like the main color', () => {
    const breaks = (main: string) => Object.keys(shades({ main, background: 'warm' }).light).filter((name) => name.endsWith('-break'));
    expect(breaks('teal')).toEqual(['--short-break']);
    expect(breaks('blue')).toEqual(['--long-break']);
    expect(breaks('rose')).toEqual([]);
  });

  it('uses ready-made and readable colors as they are', () => {
    for (const { id, light, dark } of MAIN_COLORS.slice(1)) {
      const made = shades({ main: id, background: 'warm' });
      expect([made.light['--focus'], made.dark['--focus']]).toEqual([light, dark]);
    }
    expect(shades({ main: '#7b2d8b', background: 'warm' }).light['--focus']).toBe('#7b2d8b');
  });

  it('gives a white page when white is picked', () => {
    expect(shades({ main: 'clay', background: '#ffffff' }).light['--bg']).toBe('#ffffff');
  });
});

describe('saving', () => {
  const style = () => document.getElementById('own-colors')?.textContent ?? '';

  it('adds styles only for other colors', async () => {
    await setColors({ main: 'clay' });
    expect(document.getElementById('own-colors')).toBeNull();
    await setColors({ main: 'blue' });
    expect(style()).toContain(shades({ main: 'blue', background: 'warm' }).dark['--focus']);
  });

  it('tells the styles when the background is another one', async () => {
    const own = () => document.documentElement.hasAttribute('data-own-background');
    await setColors({ main: 'blue' });
    expect(own()).toBe(false);
    await setColors({ background: 'pink' });
    expect(own()).toBe(true);
    await setColors({ background: 'warm' });
    expect(own()).toBe(false);
  });

  it('brings back what was picked', async () => {
    await storage.set('app.colors', { main: '#123456', background: 'pink' });
    await loadColors();
    expect(style()).toContain('--focus: #123456');
    expect(style()).toContain('--bg');
  });

  it.each([null, 'blue', { main: 'red;} body{display:none', background: '#12' }, { main: 5 }])('ignores %j', async (stored) => {
    await storage.set('app.colors', stored);
    await loadColors();
    expect(style()).toBe('');
  });
});

describe('settings', () => {
  it('changes a color right away, and back', async () => {
    render(<ColorSettings />);
    const main = within(screen.getByRole('radiogroup', { name: /^Main color/ }));
    expect(main.getByRole('radio', { name: 'Clay' })).toHaveProperty('checked', true);
    expect(screen.queryByRole('button', { name: 'Reset colors' })).toBeNull();

    fireEvent.click(main.getByRole('radio', { name: 'Blue' }));
    expect(main.getByRole('radio', { name: 'Blue' })).toHaveProperty('checked', true);
    expect(await storage.get('app.colors')).toEqual({ main: 'blue', background: 'warm' });

    fireEvent.click(screen.getByRole('button', { name: 'Reset colors' }));
    expect(main.getByRole('radio', { name: 'Clay' })).toHaveProperty('checked', true);
    expect(document.activeElement).toBe(main.getByRole('radio', { name: 'Clay' }));
    expect(document.getElementById('own-colors')).toBeNull();
  });

  it('shows each color as it is in light and in dark', () => {
    render(<ColorSettings />);
    const swatch = (name: string, group: RegExp) => {
      const { style } = within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name });
      return [style.getPropertyValue('--light'), style.getPropertyValue('--dark')];
    };
    expect(swatch('Blue', /^Main color/)).toEqual(['#2f6bc4', '#76a3ec']);
    expect(swatch('Warm', /^Background/)).toEqual(['#f6f3ee', NEUTRALS.dark['--thumb']]);
    expect(swatch('Pink', /^Background/)).toEqual(['#fdeaf0', shades({ main: 'clay', background: 'pink' }).dark['--thumb']]);
  });

  it('takes any color', async () => {
    render(<ColorSettings />);
    fireEvent.change(screen.getByLabelText('Custom background'), { target: { value: '#ddeeff' } });
    const group = within(screen.getByRole('radiogroup', { name: /^Background: Custom/ }));
    expect(group.getAllByRole('radio').some((el) => (el as HTMLInputElement).checked)).toBe(false);
    expect(await storage.get('app.colors')).toEqual({ main: 'clay', background: '#ddeeff' });
  });
});
