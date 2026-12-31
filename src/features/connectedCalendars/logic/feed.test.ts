import { afterAll, beforeAll, expect, it } from 'vitest';
import { plainText, readFeed, type FeedEvent } from './feed';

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
const brief = (events: FeedEvent[]) => events.map((e) => [e.title, e.day, e.start, e.end]);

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
    feed: { allDay: false, first: '2027-01-13', last: '2027-01-13', call: null },
  });
});

it('takes the link of a call', async () => {
  const { events } = await read(
    'UID:a\nSUMMARY:A\nDTSTART:20270113T190000Z\nDTEND:20270113T200000Z\nX-GOOGLE-CONFERENCE:https://meet.feed.com/abc',
    'UID:b\nSUMMARY:B\nDTSTART:20270114T190000Z\nDTEND:20270114T200000Z\nX-GOOGLE-CONFERENCE:javascript:alert(1)',
  );
  expect(events.map((e) => e.feed!.call)).toEqual(['https://meet.feed.com/abc', null]);
});

it('puts an event over several days on each of them', async () => {
  const { events } = await read('UID:a\nSUMMARY:Trip\nDTSTART;VALUE=DATE:20270113\nDTEND;VALUE=DATE:20270116');
  expect(brief(events)).toEqual([
    ['Trip', '2027-01-13', null, null],
    ['Trip', '2027-01-14', null, null],
    ['Trip', '2027-01-15', null, null],
  ]);
  expect(new Set(events.map((e) => e.id)).size).toBe(3);
  expect(events[1]!.feed).toMatchObject({ allDay: true, first: '2027-01-13', last: '2027-01-15' });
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
  expect(new Set(events.map((e) => e.feed!.series)).size).toBe(1);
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

it('reads a feed that isn’t from Google: no name, no ids, a deadline and a page', async () => {
  const events = ['Essay', 'Quiz'].map((title) => vevent(`SUMMARY:${title}\nDTSTART:20270113T190000Z\nDTEND:20270113T190000Z\nURL:https://learn.school.example/${title}`));
  const found = await readFeed(`\n BEGIN:VCALENDAR\n${events.join('\n')}\nEND:VCALENDAR`.trim().replaceAll('\n', '\r\n'), { id: 'c', owner: '', now: +new Date('2027-01-10T12:00:00Z') });
  expect(found.name).toBe('');
  expect(brief(found.events)).toEqual([
    ['Essay', '2027-01-13', '14:00', null],
    ['Quiz', '2027-01-13', '14:00', null],
  ]);
  expect(new Set(found.events.map((e) => e.id)).size).toBe(2);
  expect(new Set(found.events.map((e) => e.feed!.series)).size).toBe(2);
  expect(found.events[0]!.feed!.page).toBe('https://learn.school.example/Essay');
});

// As other services write them. The computer is in New York.
const any = (source: string) => readFeed(source.replaceAll('\n', '\r\n'), { id: 'c', owner: '', now: +new Date('2027-01-10T12:00:00Z') });
const wrap = (...lines: string[]) => `BEGIN:VCALENDAR\n${lines.join('\n')}\nEND:VCALENDAR`;
const at = (title: string, start = 'DTSTART:20270113T190000Z', uid = title) => vevent(`UID:${uid}\nSUMMARY:${title}\n${start}`);

it('skips lines and events it can’t read, and shows the rest', async () => {
  const { name, events } = await any(wrap('X-WR-CALNAME:School', 'some garbage', at('Essay'), vevent('UID:x\nmore garbage\nSUMMARY:Quiz\nDTSTART:20270114T190000Z\nDESCRIPTION:one\n  two'), vevent('UID:y\nSUMMARY:Bad\nDTSTART:soon')));
  expect(name).toBe('School');
  expect(events.map((e) => [e.title, e.day, e.notes])).toEqual([
    ['Essay', '2027-01-13', ''],
    ['Quiz', '2027-01-14', 'one two'],
  ]);
});

it('reads a file with several calendars, and one that was cut off', async () => {
  const { name, events } = await any(`${wrap('X-WR-CALNAME:School', at('A'))}\n${wrap(at('B'))}`);
  expect([name, events.map((e) => e.title).sort()]).toEqual(['School', ['A', 'B']]);
  expect((await any(`BEGIN:VCALENDAR\n${at('A')}\nBEGIN:VEVENT\nUID:b`)).events.map((e) => e.title)).toEqual(['A']);
  await expect(any('<html>Sign in</html>')).rejects.toThrow();
});

it.each([
  ['a zone it doesn’t define', wrap(at('A', 'DTSTART;TZID=America/Los_Angeles:20270113T090000'))],
  ['a zone as Windows calls it', wrap(at('A', 'DTSTART;TZID=Pacific Standard Time:20270113T090000'))],
  ['a zone with a prefix', wrap(at('A', 'DTSTART;TZID=/example.org/2020/America/Los_Angeles:20270113T090000'))],
  ['a zone for the whole calendar', wrap('X-WR-TIMEZONE:America/Los_Angeles', at('A', 'DTSTART:20270113T090000'))],
])('knows the time in %s', async (_, source) => expect((await any(source)).events.map((e) => e.start)).toEqual(['12:00']));

it('keeps to such a zone when the clocks change, and leaves other times alone', async () => {
  // Phoenix has no summer time, so it's two hours behind New York in winter, and three in summer.
  const weekly = at('Class', 'DTSTART;TZID=America/Phoenix:20260105T090000\nDTEND;TZID=America/Phoenix:20260105T100000\nRRULE:FREQ=WEEKLY\nEXDATE;TZID=America/Phoenix:20270118T090000');
  const byDay = new Map((await any(wrap(weekly))).events.map((e) => [e.day, `${e.start}-${e.end}`]));
  expect([byDay.get('2027-01-11'), byDay.get('2027-01-18'), byDay.get('2027-07-12')]).toEqual(['11:00-12:00', undefined, '12:00-13:00']);
  const london = await any(wrap(at('A', 'DTSTART;TZID=Europe/London:20270326T120000'), at('B', 'DTSTART;TZID=Europe/London:20270329T120000')));
  expect(london.events.map((e) => e.start)).toEqual(['08:00', '07:00']);
  const others = await any(wrap('X-WR-TIMEZONE:America/Los_Angeles', at('A', 'DTSTART:20270113T190000Z'), at('B', 'DTSTART;VALUE=DATE:20270113'), at('C', 'DTSTART;TZID=Nowhere:20270113T090000')));
  expect(others.events.map((e) => [e.title, e.start])).toEqual([['B', null], ['C', '09:00'], ['A', '14:00']]);
});

it('shows signs instead of their codes', async () => {
  const { events } = await any(wrap(vevent('UID:a\nSUMMARY:Bio &amp\\; Chem &#39\\;1&#39\\; <b>\nLOCATION:R&amp\\;D\nDESCRIPTION:Q&amp\\;A\nDTSTART:20270113T190000Z'), at('AT&T')));
  expect(events.map((e) => [e.title, e.place, e.notes])).toEqual([
    ['Bio & Chem \'1\' <b>', 'R&D', 'Q&A'],
    ['AT&T', '', ''],
  ]);
});

it('shows to-dos on the day they’re due, unless they’re done or there as an event', async () => {
  const todo = (title: string, more: string) => `BEGIN:VTODO\nUID:${title}\nSUMMARY:${title}\n${more}\nEND:VTODO`;
  const { events } = await any(
    wrap(
      todo('Essay', 'DTSTART:20270101T190000Z\nDUE:20270113T190000Z'),
      todo('Reading', 'DUE;VALUE=DATE:20270114'),
      todo('Finished', 'DUE:20270113T190000Z\nSTATUS:COMPLETED'),
      todo('Someday', 'PRIORITY:1'),
      todo('Quiz', 'DUE:20270115T190000Z'),
      at('Quiz', 'DTSTART:20270115T190000Z'),
    ),
  );
  expect(brief(events)).toEqual([
    ['Essay', '2027-01-13', '14:00', null],
    ['Reading', '2027-01-14', null, null],
    ['Quiz', '2027-01-15', '14:00', null],
  ]);
});

it('keeps different events with the same id apart, and shows the same one once', async () => {
  const { events } = await any(wrap(at('A', undefined, '1'), at('B', undefined, '1'), at('A', undefined, '1'), at('B', undefined, '1')));
  expect(events.map((e) => e.title)).toEqual(['A', 'B']);
  expect(new Set(events.map((e) => e.id)).size).toBe(2);
  expect(new Set(events.map((e) => e.feed.series)).size).toBe(2);
});
