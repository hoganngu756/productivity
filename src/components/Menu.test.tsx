import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Menu } from './Menu';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Opens a menu 200px high in a window 768px high, from a button 30px high. */
function open(buttonTop: number, floating = false, fromStart = false) {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
  render(<Menu label="Options" floating={floating} fromStart={fromStart} items={[{ label: 'Delete', onSelect: () => {} }]} />);
  const button = screen.getByRole('button', { name: 'Options' });
  button.getBoundingClientRect = () => new DOMRect(300, buttonTop, 30, 30);
  fireEvent.click(button);
  return screen.getByRole('menu').style;
}

it('opens below its button when there is room', () => {
  expect(open(100).bottom).toBe('');
});

it('opens above its button near the bottom of the window', () => {
  const style = open(700);
  expect(style.top).toBe('auto');
  expect(style.bottom).toBe('calc(100% + 4px)');
});

it('does so too when floating', () => {
  expect(open(100, true).top).toBe('134px');
  cleanup();
  expect(open(700, true).top).toBe('496px');
});

it('goes beside its button, all in view, when it fits neither below nor above', () => {
  vi.stubGlobal('innerHeight', 300);
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1000);
  // From 92 to 292.
  const style = open(100);
  expect(style.top).toBe('92px');
  expect(style.left).toBe('296px');
  cleanup();
  const floating = open(100, true);
  expect(floating.top).toBe('92px');
  expect(floating.left).toBe('296px');
  expect(floating.maxHeight).toBe('');
  vi.unstubAllGlobals();
});

it('ends at the bottom of a window that is too low for it, when it opens from the start of its row', () => {
  vi.stubGlobal('innerHeight', 300);
  expect(open(100, true, true).maxHeight).toBe('158px');
  vi.unstubAllGlobals();
  cleanup();
  expect(open(100, true, true).maxHeight).toBe('');
});

it('points at the first item only when opened with the keyboard', () => {
  render(<Menu label="Options" items={['One', 'Two', 'Three'].map((label) => ({ label, onSelect: () => {} }))} />);
  const button = screen.getByRole('button', { name: 'Options' });
  fireEvent.click(button, { detail: 1 });
  const menu = screen.getByRole('menu');
  expect(document.activeElement).toBe(menu);
  fireEvent.keyDown(menu, { key: 'ArrowUp' });
  expect(document.activeElement?.textContent).toBe('Three');
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  fireEvent.click(button, { detail: 0 });
  expect(document.activeElement?.textContent).toBe('One');
});

it('keeps what comes after the line in view, and scrolls the rest to the picked one', () => {
  const scrolled = vi.fn();
  HTMLElement.prototype.scrollIntoView = function () {
    scrolled(this.textContent);
  };
  const onSelect = () => {};
  render(<Menu label="Options" items={[{ label: 'One', checked: false, onSelect }, { label: 'Two', checked: true, onSelect }, { label: 'New', apart: true, onSelect }, { label: 'Delete', onSelect }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Options' }), { detail: 1 });
  const scrolls = screen.getByRole('menuitemradio', { name: 'One' }).closest('.menu__scroll')!;
  expect(scrolls.textContent).toBe('OneTwo');
  expect(screen.getByRole('menuitem', { name: 'New' }).closest('.menu__scroll')).toBeNull();
  expect(scrolled).toHaveBeenCalledWith('Two');
  // The arrow keys go through all of them.
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' });
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
  expect(document.activeElement?.textContent).toBe('One');
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

it('has groups with a line between them, and a name where one needs it', () => {
  const onSelect = vi.fn();
  const item = (label: string) => ({ label, onSelect });
  render(<Menu label="Options" items={[item('Open'), { ...item('Today'), group: 'Due' }, item('Tomorrow'), { ...item('Attach'), group: '' }, item('Delete')]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Options' }));
  const labels = (el: Element) => [...el.querySelectorAll('button')].map((b) => b.textContent);
  expect(labels(screen.getByRole('group', { name: 'Due' }))).toEqual(['Today', 'Tomorrow']);
  expect(screen.getAllByRole('group').map(labels)).toEqual([['Open'], ['Today', 'Tomorrow'], ['Attach', 'Delete']]);
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' });
  expect(document.activeElement?.textContent).toBe('Delete');
  fireEvent.click(screen.getByRole('menuitem', { name: 'Tomorrow' }));
  expect(onSelect).toHaveBeenCalledOnce();
});
