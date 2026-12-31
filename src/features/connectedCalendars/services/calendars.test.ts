import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { memoryRecords } from '../../../lib/records';
import { CalendarError, createConnectedCalendars, type CalendarRecord } from './calendars';

const address = (who = 'me') => `https://calendar.google.com/calendar/ical/${who}%40example.com/private-0a1b2c/basic.ics`;
const feed = (name: string, ...titles: string[]) =>
  ['BEGIN:VCALENDAR', `X-WR-CALNAME:${name}`, ...titles.flatMap((t) => ['BEGIN:VEVENT', `UID:${t}`, `SUMMARY:${t}`, 'DTSTART;VALUE=DATE:20270113', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');

let answers: Record<string, () => Promise<string>>;
const get = vi.fn((url: string) => answers[url]!());
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: new Date('2027-01-10T12:00:00') });
  answers = { [address()]: async () => feed('Personal', 'Exam'), [address('class')]: async () => feed('Classes', 'Lab') };
  get.mockClear();
});
afterEach(() => vi.useRealTimers());

const make = (records = memoryRecords<CalendarRecord>()) => ({ records, calendars: createConnectedCalendars({ records, get }) });
const titles = ({ calendars }: ReturnType<typeof make>) => calendars.state().events.map((e) => e.title);
const settle = () => new Promise((r) => setTimeout(r, 30));

it('connects calendars, and still has them the next time, without the internet', async () => {
  const app = make();
  expect(await app.calendars.connect(` ${address()} `)).toBe('');
  expect(await app.calendars.connect(address('class'))).toBe('');
  expect(app.calendars.state().calendars).toMatchObject([
    { name: 'Personal', updatedAt: Date.now(), problem: '' },
    { name: 'Classes', updatedAt: Date.now(), problem: '' },
  ]);
  expect(titles(app).sort()).toEqual(['Exam', 'Lab']);
  expect(JSON.stringify(app.calendars.state())).not.toContain('private-');

  const again = make(app.records);
  await again.calendars.load();
  expect(titles(again).sort()).toEqual(['Exam', 'Lab']);
  expect(get).toHaveBeenCalledTimes(2);
});

it.each([
  ['gone', /doesn’t know this address/],
  ['offline', /Check your internet connection/],
  ['failed', /Try again in a few minutes/],
  ['large', /too big/],
  ['denied', /sign in/],
  ['page', /web page, not a calendar/],
] as const)('says why it can’t connect: %s', async (code, text) => {
  answers[address()] = () => Promise.reject(new CalendarError(code));
  const app = make();
  expect(await app.calendars.connect(address())).toMatch(text);
  expect(app.calendars.state().calendars).toEqual([]);
  expect(await app.records.ids()).toEqual([]);
});

it('doesn’t ask for a wrong address, or one it has', async () => {
  const app = make();
  expect(await app.calendars.connect('hello', 'google')).toMatch(/isn’t a Google Calendar address/);
  expect(get).not.toHaveBeenCalled();
  await app.calendars.connect(address());
  expect(await app.calendars.connect(address().replace('0a1b2c', 'other'))).toBe('“Personal” is already connected.');
});

it('says when it can’t be saved', async () => {
  const app = make({ ...memoryRecords<CalendarRecord>(), set: () => Promise.reject(new Error('full')) });
  expect(await app.calendars.connect(address())).toMatch(/couldn’t save/);
  expect(titles(app)).toEqual([]);
});

it('replaces the events on a refresh, and keeps them when it fails', async () => {
  const app = make();
  await app.calendars.connect(address());
  const connected = Date.now();
  vi.setSystemTime(connected + 60_000);
  answers[address()] = () => Promise.reject(new CalendarError('gone'));
  await app.calendars.refresh();
  expect(titles(app)).toEqual(['Exam']);
  expect(app.calendars.state().calendars[0]).toMatchObject({ updatedAt: connected, problem: expect.stringMatching(/was reset/) });

  answers[address()] = async () => feed('Private', 'Quiz');
  await app.calendars.refresh();
  expect(titles(app)).toEqual(['Quiz']);
  expect(app.calendars.state().calendars[0]).toMatchObject({ name: 'Private', updatedAt: Date.now(), problem: '' });
});

it('removes a calendar for good, also during a refresh', async () => {
  const app = make();
  await app.calendars.connect(address());
  let answer = (_: string) => {};
  answers[address()] = () => new Promise((resolve) => (answer = resolve));
  const refreshing = app.calendars.refresh();
  await settle();
  await app.calendars.remove(app.calendars.state().calendars[0]!.id);
  expect(titles(app)).toEqual([]);
  answer(feed('Personal', 'Exam'));
  await refreshing;
  expect(titles(app)).toEqual([]);
  expect(await app.records.ids()).toEqual([]);
});

it('refreshes when it opens, when you come back, and every 15 minutes', async () => {
  const app = make();
  const wait = async (ms: number) => {
    vi.advanceTimersByTime(ms);
    await settle();
  };
  await app.calendars.connect(address());
  get.mockClear();
  await wait(5 * 60_000);
  const stop = app.calendars.start();
  await settle();
  expect(get).toHaveBeenCalledTimes(1);
  // Not again and again when you go back and forth.
  window.dispatchEvent(new Event('focus'));
  await settle();
  expect(get).toHaveBeenCalledTimes(1);
  await wait(2 * 60_000);
  window.dispatchEvent(new Event('focus'));
  await settle();
  expect(get).toHaveBeenCalledTimes(2);
  await wait(15 * 60_000);
  expect(get).toHaveBeenCalledTimes(3);
  stop();
  await wait(60 * 60_000);
  window.dispatchEvent(new Event('focus'));
  await settle();
  expect(get).toHaveBeenCalledTimes(3);
});

it('asks for nothing without a calendar', async () => {
  const app = make();
  const stop = app.calendars.start();
  await settle();
  window.dispatchEvent(new Event('focus'));
  await settle();
  expect(get).not.toHaveBeenCalled();
  stop();
});

const CLASS = 'https://learn.school.example/feed.ics?token=a1';
const feeds = ({ calendars }: ReturnType<typeof make>) => calendars.state().events.map((e) => e.feed);

it('connects others beside Google’s, each in a color of its own', async () => {
  answers[CLASS] = async () => feed('', 'Essay');
  const app = make();
  await app.calendars.connect(address());
  expect(await app.calendars.connect(CLASS, 'brightspace')).toBe('');
  expect(await app.calendars.connect(CLASS, 'brightspace')).toBe('“Brightspace” is already connected.');
  const [google, school] = app.calendars.state().calendars;
  expect(school).toMatchObject({ name: 'Brightspace', service: 'brightspace', shown: true });
  expect(school!.color).not.toBe(google!.color);
  expect(feeds(app)).toMatchObject([
    { calendar: 'Personal', service: 'google', color: google!.color },
    { calendar: 'Brightspace', service: 'brightspace', color: school!.color },
  ]);
  expect(JSON.stringify(app.calendars.state())).not.toContain('token');
});

it('keeps your name, color and choice to hide it, also when it refreshes meanwhile', async () => {
  const app = make();
  await app.calendars.connect(address());
  const { id } = app.calendars.state().calendars[0]!;
  let answer = (_: string) => {};
  answers[address()] = () => new Promise((resolve) => (answer = resolve));
  const refreshing = app.calendars.refresh();
  await settle();
  await app.calendars.change(id, { name: ' Mine ', color: 'pink' });
  expect(feeds(app)).toMatchObject([{ calendar: 'Mine', color: 'pink' }]);
  await app.calendars.change(id, { shown: false });
  answer(feed('Personal', 'Quiz'));
  await refreshing;
  expect(titles(app)).toEqual([]);

  const again = make(app.records);
  await again.calendars.load();
  expect(again.calendars.state().calendars).toMatchObject([{ name: 'Mine', color: 'pink', shown: false }]);
  await again.calendars.change(id, { shown: true });
  expect(titles(again)).toEqual(['Quiz']);
  // Without a name of your own, it has its usual one.
  await again.calendars.change(id, { name: ' ' });
  expect(again.calendars.state().calendars[0]!.name).toBe('Personal');
});

it('still has a calendar from before there were others', async () => {
  const records = memoryRecords<CalendarRecord>();
  const info = { calendar: 'Personal', series: 's', allDay: true, first: '2027-01-13', last: '2027-01-13', starts: 1, ends: 2, call: null };
  const event = { id: 'google:c:x', title: 'Exam', day: '2027-01-13', google: info };
  await records.set('c', { address: address(), name: 'Personal', events: [event], connectedAt: 1, updatedAt: 1, problem: '' } as never);
  const app = make(records);
  await app.calendars.load();
  expect(app.calendars.state().calendars).toMatchObject([{ name: 'Personal', service: 'google', color: 'green', shown: true }]);
  expect(feeds(app)).toMatchObject([{ ...info, service: 'google', color: 'green' }]);
});

it('tells calendars with the same name apart', async () => {
  const links = [CLASS, `${CLASS}&course=2`, `${CLASS}&course=3`];
  for (const link of links) answers[link] = async () => feed('', 'Essay');
  const app = make();
  for (const link of links) await app.calendars.connect(link, 'brightspace');
  expect(app.calendars.state().calendars.map((c) => c.name)).toEqual(['Brightspace', 'Brightspace 2', 'Brightspace 3']);
  await app.calendars.refresh();
  expect(app.calendars.state().calendars.map((c) => c.name)).toEqual(['Brightspace', 'Brightspace 2', 'Brightspace 3']);
});
