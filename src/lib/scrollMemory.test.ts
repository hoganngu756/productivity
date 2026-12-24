import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { returnTo, startScrollMemory } from './scrollMemory';

let y = 0;
/** How far the page can scroll, as when a note is still loading. */
let max = Infinity;
let stop = () => {};
const frame = () => new Promise((r) => setTimeout(r, 60));
const scroll = (to: number) => {
  y = to;
  window.dispatchEvent(new Event('scroll'));
};
const visit = async (hash: string) => {
  window.location.hash = hash;
  await frame();
};

beforeEach(async () => {
  sessionStorage.clear();
  history.replaceState(null, '', '#/list');
  [y, max] = [0, Infinity];
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => y);
  vi.spyOn(window, 'scrollTo').mockImplementation(((_x: number, to: number) => void (y = Math.min(to, max))) as never);
  stop = startScrollMemory();
  await frame();
});
afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

it('starts a page at its top, and goes back to where you were', async () => {
  await visit('#/note');
  scroll(700);
  await visit('#/other');
  expect(y).toBe(0);
  history.back();
  await frame();
  expect(y).toBe(700);
  history.forward();
  await frame();
  expect(y).toBe(0);
  // A link to it is a new visit.
  await visit('#/note');
  expect(y).toBe(0);
});

it('goes back to where you were with a link that says so', async () => {
  scroll(300);
  await visit('#/note');
  returnTo('#/list');
  await visit('#/list');
  expect(y).toBe(300);
});

it('waits for a page that is still loading, unless you scroll first', async () => {
  scroll(900);
  await visit('#/note');
  max = 100;
  history.back();
  await frame();
  expect(y).toBe(100);
  max = Infinity;
  await frame();
  expect(y).toBe(900);

  await visit('#/note');
  max = 100;
  history.back();
  await frame();
  window.dispatchEvent(new Event('wheel'));
  max = Infinity;
  await frame();
  expect(y).toBe(100);
});

it('keeps your place through a reload', async () => {
  await visit('#/note');
  scroll(450);
  window.dispatchEvent(new Event('pagehide'));
  stop();
  y = 0;
  stop = startScrollMemory();
  await frame();
  expect(y).toBe(450);
});
