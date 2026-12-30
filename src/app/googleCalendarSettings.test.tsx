import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CalendarError, createGoogleCalendars } from '../features/googleCalendar';
import { memoryRecords } from '../lib/records';
import { GoogleCalendarSettings } from './GoogleCalendarSettings';

const ADDRESS = 'https://calendar.google.com/calendar/ical/me%40example.com/private-0a1b2c/basic.ics';
const FEED = 'BEGIN:VCALENDAR\r\nX-WR-CALNAME:Personal\r\nEND:VCALENDAR';
let answer: () => Promise<string>;
const start = () => {
  const calendars = createGoogleCalendars({ records: memoryRecords(), get: () => answer() });
  render(<GoogleCalendarSettings calendars={calendars} />);
  return calendars;
};
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));
const button = (name: string) => screen.queryByRole<HTMLButtonElement>('button', { name });
const press = async (name: string) => {
  fireEvent.click(button(name)!);
  await settle();
};
const field = () => screen.getByLabelText<HTMLInputElement>(/Paste it here/);
const paste = (value: string) => fireEvent.change(field(), { target: { value } });

beforeEach(() => void (answer = async () => FEED));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('explains the setup step by step, once you ask for it', async () => {
  start();
  expect(screen.queryAllByRole('listitem')).toEqual([]);
  await press('Connect a calendar');
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(screen.getByRole('link', { name: 'Open Google Calendar settings' }).getAttribute('href')).toBe('https://calendar.google.com/calendar/r/settings');
  expect(screen.getByText(/School and work accounts often hide it/)).toBeTruthy();
  expect(screen.getByText(/doesn’t keep them/)).toBeTruthy();
  await press('Cancel');
  expect(screen.queryAllByRole('listitem')).toEqual([]);
  expect(document.activeElement).toBe(button('Connect a calendar'));
});

it('connects, and doesn’t show the address again', async () => {
  start();
  await press('Connect a calendar');
  paste(ADDRESS);
  await press('Connect');
  expect(screen.getByText('Personal')).toBeTruthy();
  expect(screen.getByText('Updated just now')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('Connected “Personal”.');
  expect(document.body.innerHTML).not.toContain('private-0a1b2c');
  await press('Connect another');
  expect(field().value).toBe('');
});

it('says what went wrong, keeps what you pasted, and lets you try again', async () => {
  start();
  await press('Connect a calendar');
  await press('Connect');
  expect(screen.getByRole('alert').textContent).toBe('Paste the address first.');
  expect(document.activeElement).toBe(field());
  expect(field().getAttribute('aria-invalid')).toBe('true');
  answer = () => Promise.reject(new CalendarError('gone'));
  paste(ADDRESS);
  expect(screen.getByRole('alert').textContent).toBe('');
  await press('Connect');
  expect(screen.getByRole('alert').textContent).toMatch(/may have been reset/);
  expect(field().value).toBe(ADDRESS);
  answer = async () => FEED;
  await press('Connect');
  expect(screen.getByText('Personal')).toBeTruthy();
});

it('asks once at a time', async () => {
  let done = (_: string) => {};
  const asked = vi.fn();
  answer = () => {
    asked();
    return new Promise((resolve) => (done = resolve));
  };
  start();
  await press('Connect a calendar');
  paste(ADDRESS);
  await press('Connect');
  fireEvent.submit(field().form!);
  expect(button('Connecting…')!.disabled).toBe(true);
  expect(asked).toHaveBeenCalledTimes(1);
  done(FEED);
  await settle();
  expect(screen.getByText('Personal')).toBeTruthy();
});

it('refreshes, says when that failed, and removes after asking', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 10, 12) });
  start();
  await press('Connect a calendar');
  paste(ADDRESS);
  await press('Connect');
  vi.setSystemTime(new Date(2027, 0, 10, 12, 5));
  answer = () => Promise.reject(new CalendarError('offline'));
  await press('Refresh now');
  expect(screen.getByRole('status').textContent).toBe('');
  expect(screen.getByText('Updated 5 min ago')).toBeTruthy();
  expect(screen.getByText(/Check your internet connection/)).toBeTruthy();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  await press('Remove Personal');
  expect(screen.getByText('Personal')).toBeTruthy();
  await press('Remove Personal');
  expect(confirm.mock.calls[0]![0]).toMatch(/Nothing changes in Google/);
  expect(screen.queryByText('Personal')).toBeNull();
  expect(document.activeElement).toBe(button('Connect a calendar'));
});
