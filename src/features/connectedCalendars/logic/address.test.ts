import { expect, it } from 'vitest';
import { addressProblem, calendarAddress, ownerOf, serviceOf } from './address';

const CLASS = 'https://learn.school.example/d2l/le/calendar/feed/user/feed.ics?token=a1';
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
  'https://me:pw@calendar.google.com/calendar/ical/a/public/basic.ics',
  'https://calendar.google.com:8080/calendar/ical/a/public/basic.ics',
  'https://calendar.google.com/calendar/ical/a/public/basic.ics/more',
  'https://calendar.google.com/calendar/ical/a/../../x/public/basic.ics',
  'https://calendar.google.com/calendar/ical/a/other/basic.ics',
])('takes nothing else: %s', (text) => expect(calendarAddress(text)).toBeNull());

it('knows whose calendar it is', () => {
  expect(ownerOf(SECRET)).toBe('me@example.com');
  expect(ownerOf('https://calendar.google.com/calendar/ical/%E0%A4%A/public/basic.ics')).toBe('%E0%A4%A');
  expect(ownerOf(CLASS)).toBe('');
});

it('says what is wrong with something else', () => {
  expect(addressProblem(' ')).toBe('Paste the address first.');
  expect(addressProblem('https://calendar.google.com/calendar/u/0?cid=abc')).toMatch(/address of a page/);
  expect(addressProblem('https://calendar.google.com/calendar/embed?src=me%40example.com')).toMatch(/address of a page/);
  expect(addressProblem('hello', 'google')).toMatch(/isn’t a Google Calendar address/);
  // Another calendar's link works whatever you chose.
  expect(addressProblem('https://outlook.live.com/x.ics', 'google')).toBe('');
  expect(addressProblem('https://outlook.live.com/x.ics')).toBe('');
  expect(addressProblem('hello')).toMatch(/isn’t a link to a calendar/);
  expect(addressProblem('https://192.168.1.4/feed.ics')).toMatch(/isn’t a link to a calendar/);
  expect(addressProblem(SECRET)).toBe('');
});

it('takes the link of any other calendar, with what is in it to let you in', () => {
  expect(calendarAddress(` ${CLASS}#x `)).toBe(CLASS);
  expect(calendarAddress(CLASS.replace('https', 'webcal'))).toBe(CLASS);
  // Never without encryption, as the link is a secret.
  expect(calendarAddress(CLASS.replace('https', 'http'))).toBe(CLASS);
  expect(calendarAddress('https://LEARN.school.example/a b.ics')).toBe('https://learn.school.example/a%20b.ics');
});

it.each([
  'https://localhost/a.ics',
  'https://app.localhost/a.ics',
  'https://router/a.ics',
  'https://printer.local/a.ics',
  'https://db.internal/a.ics',
  'https://nas.home.arpa/a.ics',
  'https://nas.lan/a.ics',
  'https://127.0.0.1/a.ics',
  'https://2130706433/a.ics',
  'https://0x7f.1/a.ics',
  'https://169.254.169.254/latest',
  'https://8.8.8.8/a.ics',
  'https://[::1]/a.ics',
  'https://localhost./a.ics',
  'https://127.0.0.1./a.ics',
  'https://school.example:8443/a.ics',
  'https://me:pw@school.example/a.ics',
  'file:///etc/passwd',
  'javascript:alert(1)',
])('takes nothing on this computer or network, or hidden: %s', (text) => expect(calendarAddress(text)).toBeNull());

it('knows a calendar by its address, or else by what you chose', () => {
  expect(serviceOf(SECRET, 'canvas')).toBe('google');
  expect(serviceOf(CLASS, 'other')).toBe('brightspace');
  expect(serviceOf('https://canvas.school.example/feeds/calendars/user_x.ics', 'other')).toBe('canvas');
  expect(serviceOf('https://school.example/a.ics', 'canvas')).toBe('canvas');
  expect(serviceOf('https://school.example/a.ics', 'other')).toBe('other');
});
