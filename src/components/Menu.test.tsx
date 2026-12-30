import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Menu } from './Menu';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Opens a menu 200px high in a window 768px high, from a button 30px high. */
function open(buttonTop: number, floating = false) {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
  render(<Menu label="Options" floating={floating} items={[{ label: 'Delete', onSelect: () => {} }]} />);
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

it('ends at the bottom of a window that is too low for it, when floating', () => {
  vi.stubGlobal('innerHeight', 300);
  expect(open(100, true).maxHeight).toBe('158px');
  vi.unstubAllGlobals();
  cleanup();
  expect(open(100, true).maxHeight).toBe('');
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
