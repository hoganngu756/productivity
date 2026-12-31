import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CalendarError, createConnectedCalendars } from '../features/connectedCalendars';
import { memoryRecords } from '../lib/records';
import { CalendarSettings } from './CalendarSettings';

const ADDRESS = 'https://calendar.google.com/calendar/ical/me%40example.com/private-0a1b2c/basic.ics';
const FEED = 'BEGIN:VCALENDAR\r\nX-WR-CALNAME:Personal\r\nEND:VCALENDAR';
let answer: () => Promise<string>;
const start = () => {
  const calendars = createConnectedCalendars({ records: memoryRecords(), get: () => answer() });
  render(<CalendarSettings calendars={calendars} />);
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
  await press('Edit Personal');
  await press('Remove');
  expect(screen.getByText('Personal')).toBeTruthy();
  await press('Remove');
  expect(confirm.mock.calls[0]![0]).toMatch(/Nothing changes in Google/);
  expect(screen.queryByText('Personal')).toBeNull();
  expect(document.activeElement).toBe(button('Connect a calendar'));
});

const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

it('explains the steps of each service, and keeps what you pasted', async () => {
  start();
  await press('Connect a calendar');
  paste('https://learn.school.example/feed.ics');
  choose('Brightspace');
  expect(screen.getByText(/Enable Calendar Feeds/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Open Google Calendar settings' })).toBeNull();
  choose('Canvas');
  expect(screen.getByText(/Calendar Feed/)).toBeTruthy();
  choose('Other');
  expect(screen.getByText(/iCal/)).toBeTruthy();
  expect(field().value).toBe('https://learn.school.example/feed.ics');
  paste('hello');
  choose('Google');
  await press('Connect');
  expect(screen.getByRole('alert').textContent).toMatch(/isn’t a Google Calendar address/);
  choose('Brightspace');
  expect(screen.getByRole('alert').textContent).toBe('');
});

it('knows a link of another service while Google is chosen', async () => {
  const calendars = start();
  await press('Connect a calendar');
  paste('https://learn.school.example/d2l/le/calendar/feed/user/feed.ics?token=1');
  await press('Connect');
  expect(calendars.state().calendars).toMatchObject([{ service: 'brightspace' }]);
});

it('brings all of what you can edit into view', async () => {
  start();
  await press('Connect a calendar');
  paste(ADDRESS);
  await press('Connect');
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = function () {
    scrolled(this.className);
  };
  await press('Edit Personal');
  expect(scrolled).toHaveBeenCalledWith('calendar-edit');
});

it('changes the name and color, and hides a calendar', async () => {
  const calendars = start();
  await press('Connect a calendar');
  paste(ADDRESS);
  await press('Connect');
  await press('Edit Personal');
  const name = screen.getByLabelText<HTMLInputElement>('Name');
  expect(document.activeElement).toBe(name);
  fireEvent.change(name, { target: { value: 'Home' } });
  choose('Purple');
  await press('Done');
  expect(calendars.state().calendars[0]).toMatchObject({ name: 'Home', color: 'purple' });
  expect(document.activeElement).toBe(button('Edit Home'));
  const shown = screen.getByRole<HTMLInputElement>('switch', { name: 'Show Home' });
  expect(shown.checked).toBe(true);
  fireEvent.click(shown);
  await settle();
  expect(calendars.state().calendars[0]!.shown).toBe(false);
});
