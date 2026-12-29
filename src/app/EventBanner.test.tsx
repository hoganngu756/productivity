import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CalendarEvent } from '../features/events';
import { EventBanner } from './EventBanner';

const event = (title: string, day: string, start: string | null = null, end: string | null = null): CalendarEvent => ({
  id: title, title, day, start, end, place: '', notes: '', notesDoc: null, x: null, y: null, z: 0, deletedAt: null, createdAt: 1, updatedAt: 1,
});
const EVENTS = [event('Interview', '2027-01-13', '14:00', '15:00'), event('Party', '2027-01-20')];
const at = (day: number, hour: number) => vi.setSystemTime(new Date(2027, 0, day, hour));
const show = async (events = EVENTS) => {
  cleanup();
  render(<EventBanner events={events} />);
  await act(async () => {});
  return screen.queryByRole('region', { name: 'Next event' })?.querySelector('p')!.textContent!.replace(/\s/g, ' ') ?? null;
};
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('says what is tomorrow and today, until it is over', async () => {
  at(11, 12);
  expect(await show()).toBeNull();
  at(12, 12);
  expect(await show()).toBe('Tomorrow, 2:00 PM: Interview');
  expect(screen.getByRole('link', { name: 'Interview' }).getAttribute('href')).toBe('#/todo/event/Interview');
  at(13, 14);
  expect(await show()).toBe('Today, 2:00 PM: Interview');
  at(13, 15);
  expect(await show()).toBeNull();
});

it('stays one line with more of them', async () => {
  at(12, 12);
  expect(await show([...EVENTS, event('Dentist', '2027-01-12')])).toBe('Today: Dentist, and 1 more');
});

it('is dismissed for one day, except for what is new', async () => {
  at(12, 12);
  await show();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByRole('region')).toBeNull();
  expect(await show()).toBeNull();
  expect(await show([...EVENTS, event('Dentist', '2027-01-13')])).toBe('Tomorrow: Dentist');
  at(13, 9);
  expect(await show()).toBe('Today, 2:00 PM: Interview');
});
