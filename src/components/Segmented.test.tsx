import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Segmented } from './Segmented';

afterEach(cleanup);

const OPTIONS = [{ value: 'a', label: 'Board' }, { value: 'b', label: 'List' }, { value: 'c', label: 'Calendar' }] as const;
function Switch() {
  const [value, setValue] = useState<'a' | 'b' | 'c'>('a');
  return <Segmented label="Show as" options={OPTIONS} value={value} onChange={setValue} />;
}
const option = (name: string) => screen.getByRole('radio', { name });
const chosen = () => screen.getByRole('radio', { checked: true }).textContent;

it('is one tab stop, with arrow keys to choose', () => {
  render(<Switch />);
  expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  option('Board').focus();
  fireEvent.keyDown(option('Board'), { key: 'ArrowRight' });
  expect(chosen()).toBe('List');
  expect(document.activeElement).toBe(option('List'));
  expect(option('List').tabIndex).toBe(0);
  fireEvent.keyDown(option('List'), { key: 'ArrowLeft' });
  fireEvent.keyDown(option('Board'), { key: 'ArrowUp' });
  expect(chosen()).toBe('Calendar');
  fireEvent.keyDown(option('Calendar'), { key: 'ArrowDown' });
  expect(chosen()).toBe('Board');
  fireEvent.click(option('Calendar'));
  expect(chosen()).toBe('Calendar');
});
