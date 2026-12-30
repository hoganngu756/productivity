import { afterAll, beforeAll, expect, it } from 'vitest';
import type { CalendarEvent } from '../../events';
import { plainText, readFeed } from './feed';

const before = process.env.TZ;
beforeAll(() => void (process.env.TZ = 'America/New_York'));
afterAll(() => {
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
});

const ZONES = `BEGIN:VTIMEZONE
TZID:America/Los_Angeles
BEGIN:DAYLIGHT
TZOFFSETFROM:-0800
TZOFFSETTO:-0700
TZNAME:PDT
DTSTART:19700308T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0700
TZOFFSETTO:-0800
TZNAME:PST
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`;
const vevent = (lines: string) => `BEGIN:VEVENT\n${lines.trim()}\nEND:VEVENT`;
const read = (...events: string[]) =>
  readFeed(`BEGIN:VCALENDAR\nVERSION:2.0\nX-WR-CALNAME:Personal\n${ZONES}\n${events.map(vevent).join('\n')}\nEND:VCALENDAR`.replaceAll('\n', '\r\n'), {
    id: 'c',
    owner: 'me@example.com',
    now: +new Date('2027-01-10T12:00:00Z'),
  });
const brief = (events: CalendarEvent[]) => events.map((e) => [e.title, e.day, e.start, e.end]);

it('reads one event, in the time of this computer', async () => {
  const { name, events } = await read(`UID:a
SUMMARY:Interview\\, round 2
DTSTART:20270113T190000Z
DTEND:20270113T200000Z
LOCATION:Room 4
DESCRIPTION:Bring <b>ID</b><br>See you
LAST-MODIFIED:20270101T000000Z`);
  expect(name).toBe('Personal');
  expect(brief(events)).toEqual([['Interview, round 2', '2027-01-13', '14:00', '15:00']]);
  expect(events[0]).toMatchObject({
    place: 'Room 4',
    notes: 'Bring ID\nSee you',
    notesDoc: null,
    deletedAt: null,
    updatedAt: +new Date('2027-01-01T00:00:00Z'),
    google: { calendar: 'Personal', allDay: false, first: '2027-01-13', last: '2027-01-13', call: null },
  });
});

it('takes the link of a call', async () => {
  const { events } = await read(
    'UID:a\nSUMMARY:A\nDTSTART:20270113T190000Z\nDTEND:20270113T200000Z\nX-GOOGLE-CONFERENCE:https://meet.google.com/abc',
    'UID:b\nSUMMARY:B\nDTSTART:20270114T190000Z\nDTEND:20270114T200000Z\nX-GOOGLE-CONFERENCE:javascript:alert(1)',
  );
  expect(events.map((e) => e.google!.call)).toEqual(['https://meet.google.com/abc', null]);
});

it('puts an event over several days on each of them', async () => {
  const { events } = await read('UID:a\nSUMMARY:Trip\nDTSTART;VALUE=DATE:20270113\nDTEND;VALUE=DATE:20270116');
  expect(brief(events)).toEqual([
    ['Trip', '2027-01-13', null, null],
    ['Trip', '2027-01-14', null, null],
    ['Trip', '2027-01-15', null, null],
  ]);
  expect(new Set(events.map((e) => e.id)).size).toBe(3);
  expect(events[1]!.google).toMatchObject({ allDay: true, first: '2027-01-13', last: '2027-01-15' });
});

it('reads all-day events without an end, and with a duration', async () => {
  const { events } = await read(
    'UID:a\nSUMMARY:A\nDTSTART;VALUE=DATE:20270113',
    'UID:b\nSUMMARY:B\nDTSTART;VALUE=DATE:20270120\nDURATION:P2D',
    'UID:c\nSUMMARY:C\nDTSTART:20270125T190000Z\nDURATION:PT90M',
    'UID:d\nSUMMARY:D\nDTSTART:20270126T190000Z',
  );
  expect(brief(events)).toEqual([
    ['A', '2027-01-13', null, null],
    ['B', '2027-01-20', null, null],
    ['B', '2027-01-21', null, null],
    ['C', '2027-01-25', '14:00', '15:30'],
    ['D', '2027-01-26', '14:00', null],
  ]);
});

it('keeps a night on its first day, and longer ones on every day', async () => {
  const { events } = await read(
    'UID:a\nSUMMARY:Party\nDTSTART:20270114T030000Z\nDTEND:20270114T070000Z',
    'UID:b\nSUMMARY:Retreat\nDTSTART:20270120T200000Z\nDTEND:20270122T150000Z',
    'UID:c\nSUMMARY:Till midnight\nDTSTART:20270126T000000Z\nDTEND:20270126T050000Z',
  );
  expect(brief(events)).toEqual([
    ['Party', '2027-01-13', '22:00', '02:00'],
    ['Retreat', '2027-01-20', '15:00', null],
    ['Retreat', '2027-01-21', null, null],
    ['Retreat', '2027-01-22', null, null],
    ['Till midnight', '2027-01-25', '19:00', '00:00'],
  ]);
});

it('repeats, with changed, moved, cancelled and left out ones', async () => {
  const { events } = await read(
    `UID:a
SUMMARY:Class
DTSTART;TZID=America/Los_Angeles:20270111T090000
DTEND;TZID=America/Los_Angeles:20270111T100000
RRULE:FREQ=WEEKLY;COUNT=6
EXDATE;TZID=America/Los_Angeles:20270118T090000`,
    `UID:a
SUMMARY:Class in the lab
RECURRENCE-ID;TZID=America/Los_Angeles:20270125T090000
DTSTART;TZID=America/Los_Angeles:20270126T110000
DTEND;TZID=America/Los_Angeles:20270126T120000`,
    `UID:a
SUMMARY:Class
STATUS:CANCELLED
RECURRENCE-ID:20270201T170000Z
DTSTART:20270201T170000Z
DTEND:20270201T180000Z`,
  );
  expect(brief(events)).toEqual([
    ['Class', '2027-01-11', '12:00', '13:00'],
    ['Class in the lab', '2027-01-26', '14:00', '15:00'],
    ['Class', '2027-02-08', '12:00', '13:00'],
    ['Class', '2027-02-15', '12:00', '13:00'],
  ]);
  expect(new Set(events.map((e) => e.google!.series)).size).toBe(1);
  expect(new Set(events.map((e) => e.id)).size).toBe(4);
});

it('follows the clock of where it is through daylight saving', async () => {
  const { events } = await read(`UID:a
SUMMARY:Call
DTSTART;TZID=America/Los_Angeles:20270307T090000
DTEND;TZID=America/Los_Angeles:20270307T100000
RRULE:FREQ=WEEKLY;COUNT=2`,
  `UID:b
SUMMARY:UTC
DTSTART:20270307T170000Z
DTEND:20270307T180000Z
RRULE:FREQ=WEEKLY;COUNT=2`);
  expect(brief(events)).toEqual([
    ['Call', '2027-03-07', '12:00', '13:00'],
    ['UTC', '2027-03-07', '12:00', '13:00'],
    ['Call', '2027-03-14', '12:00', '13:00'],
    ['UTC', '2027-03-14', '13:00', '14:00'],
  ]);
});

it('goes from a year ago to a year ahead', async () => {
  const { events } = await read('UID:a\nSUMMARY:Daily\nDTSTART;VALUE=DATE:20200101\nRRULE:FREQ=DAILY', 'UID:b\nSUMMARY:Old\nDTSTART;VALUE=DATE:20200101');
  expect(events[0]!.day).toBe('2026-01-10');
  expect(events.at(-1)!.day).toBe('2028-01-10');
  expect(events.some((e) => e.title === 'Old')).toBe(false);
});

it('leaves out what was cancelled, and what you declined', async () => {
  const guest = (who: string, answer: string) => `ATTENDEE;CUTYPE=INDIVIDUAL;PARTSTAT=${answer};CN=x:mailto:${who}`;
  const at = 'DTSTART:20270113T190000Z\nDTEND:20270113T200000Z';
  const { events } = await read(
    `UID:a\nSUMMARY:Cancelled\nSTATUS:CANCELLED\n${at}`,
    `UID:b\nSUMMARY:Declined\n${at}\n${guest('Me@example.com', 'DECLINED')}`,
    `UID:c\nSUMMARY:Someone else declined\n${at}\n${guest('me@example.com', 'ACCEPTED')}\n${guest('you@example.com', 'DECLINED')}`,
  );
  expect(events.map((e) => e.title)).toEqual(['Someone else declined']);
});

it('reads one day of a series that you were invited to alone', async () => {
  const { events } = await read('UID:a\nSUMMARY:Guest\nRECURRENCE-ID:20270113T190000Z\nDTSTART:20270113T190000Z\nDTEND:20270113T200000Z');
  expect(brief(events)).toEqual([['Guest', '2027-01-13', '14:00', '15:00']]);
});

it('goes on after an event it can’t read, but not without a calendar', async () => {
  const { events } = await read('UID:a\nSUMMARY:Broken', 'UID:b\nSUMMARY:Bad rule\nDTSTART:20270113T190000Z\nRRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30', 'UID:c\nSUMMARY:Fine\nDTSTART:20270114T190000Z');
  expect(events.map((e) => e.title)).toContain('Fine');
  await expect(readFeed('<html>', { id: 'c', owner: 'x', now: 0 })).rejects.toThrow();
});

it('keeps the same ids when it is read again', async () => {
  const once = () => read('UID:a\nSUMMARY:Class\nDTSTART:20270111T190000Z\nRRULE:FREQ=WEEKLY;COUNT=3');
  expect((await once()).events.map((e) => e.id)).toEqual((await once()).events.map((e) => e.id));
});

it('makes plain text of a description', () => {
  expect(plainText('a < b\nand c > d')).toBe('a < b\nand c > d');
  expect(plainText('<p>One</p><p>Two &amp; three</p><ul><li>x</li><li>y</li></ul>')).toBe('One\nTwo & three\nx\ny');
  expect(plainText('<a href="https://x.example/a">Agenda</a> and <a href="https://y.example/">https://y.example/</a>')).toBe('Agenda (https://x.example/a) and https://y.example/');
  expect(plainText('<img src=x onerror=alert(1)>Hi<script>alert(1)</script>')).toBe('Hi');
});
