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

it('says which theme is on, and changes it from a menu', () => {
  render(<Switch />);
  fireEvent.click(screen.getByRole('button', { name: 'Theme: Auto' }));
  expect(screen.getAllByRole('menuitemradio').map((el) => [el.textContent, el.getAttribute('aria-checked')])).toEqual([
    ['Auto', 'true'], ['Light', 'false'], ['Dark', 'false'],
  ]);
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Theme: Dark' }));
  expect(screen.queryByRole('menu')).toBeNull();
});
