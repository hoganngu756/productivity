import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { ThemeSwitch } from './ThemeSwitch';
import type { ThemePreference } from './theme';

afterEach(cleanup);

function Switch() {
  const [theme, setTheme] = useState<ThemePreference>('system');
  return <ThemeSwitch theme={theme} onChange={setTheme} />;
}
const option = (name: string) => screen.getByRole('radio', { name });
const chosen = () => screen.getByRole('radio', { checked: true }).textContent;

it('is one tab stop, with arrow keys to choose', () => {
  render(<Switch />);
  expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  option('Auto').focus();
  fireEvent.keyDown(option('Auto'), { key: 'ArrowRight' });
  expect(chosen()).toBe('Light');
  expect(document.activeElement).toBe(option('Light'));
  expect(option('Light').tabIndex).toBe(0);
  fireEvent.keyDown(option('Light'), { key: 'ArrowLeft' });
  fireEvent.keyDown(option('Auto'), { key: 'ArrowUp' });
  expect(chosen()).toBe('Dark');
  fireEvent.keyDown(option('Dark'), { key: 'ArrowDown' });
  expect(chosen()).toBe('Auto');
  fireEvent.click(option('Dark'));
  expect(chosen()).toBe('Dark');
});
