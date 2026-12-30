import { expect, it } from 'vitest';
import { addressProblem, calendarAddress, ownerOf } from './address';

const SECRET = 'https://calendar.google.com/calendar/ical/me%40example.com/private-0a1b2c/basic.ics';

it('takes the secret and the public address, and drops what is after them', () => {
  expect(calendarAddress(SECRET)).toBe(SECRET);
  expect(calendarAddress(`  ${SECRET}?x=1#y `)).toBe(SECRET);
  expect(calendarAddress(SECRET.replace('https', 'webcal'))).toBe(SECRET);
  const open = 'https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics';
  expect(calendarAddress(open)).toBe(open);
});

it.each([
  '',
  'hello',
  'http://localhost/calendar/ical/a/public/basic.ics',
  'https://calendar.google.com.evil.example/calendar/ical/a/public/basic.ics',
  'https://evil.example/calendar/ical/a/public/basic.ics',
  'https://me:pw@calendar.google.com/calendar/ical/a/public/basic.ics',
  'https://calendar.google.com:8080/calendar/ical/a/public/basic.ics',
  'https://calendar.google.com/calendar/ical/a/public/basic.ics/more',
  'https://calendar.google.com/calendar/ical/a/../../x/public/basic.ics',
  'https://calendar.google.com/calendar/ical/a/other/basic.ics',
])('takes nothing else: %s', (text) => expect(calendarAddress(text)).toBeNull());

it('knows whose calendar it is', () => {
  expect(ownerOf(SECRET)).toBe('me@example.com');
  expect(ownerOf('https://calendar.google.com/calendar/ical/%E0%A4%A/public/basic.ics')).toBe('%E0%A4%A');
});

it('says what is wrong with something else', () => {
  expect(addressProblem(' ')).toBe('Paste the address first.');
  expect(addressProblem('https://calendar.google.com/calendar/u/0?cid=abc')).toMatch(/address of a page/);
  expect(addressProblem('https://calendar.google.com/calendar/embed?src=me%40example.com')).toMatch(/address of a page/);
  expect(addressProblem('https://outlook.live.com/x.ics')).toMatch(/isn’t a Google Calendar address/);
  expect(addressProblem(SECRET)).toBe('');
});
