import { describe, expect, it } from 'vitest';
import { createEvent, eventEntries, eventsOn, lastDay, nextDay, isOver, placeLink, sanitizeEvents, shiftedEnd, timeLabel, upcoming, type CalendarEvent } from './event';

const event = (title: string, day: string, start: string | null = null, end: string | null = null): CalendarEvent => ({
  ...createEvent({ title, day, start, end }), id: title,
});
const at = (day: string, time: string) => +new Date(`${day}T${time}`);
const plain = (text: string) => text.replace(/\s/g, ' ');

it('puts the events of a day in order, those for all day first', () => {
  const events = [event('late', '2027-01-13', '16:00'), event('other', '2027-01-14'), event('early', '2027-01-13', '09:30'), event('all', '2027-01-13')];
  expect(eventsOn(events, '2027-01-13').map((e) => e.title)).toEqual(['all', 'early', 'late']);
});

describe('when an event is over', () => {
  it.each([
    ['at its end', event('a', '2027-01-13', '14:00', '15:00'), '14:59', '15:00'],
    ['an hour after its start, without an end', event('a', '2027-01-13', '14:00'), '14:59', '15:00'],
  ])('%s', (_, e, before, after) => {
    expect(isOver(e, at('2027-01-13', before))).toBe(false);
    expect(isOver(e, at('2027-01-13', after))).toBe(true);
  });
  it('at midnight when it is for all day', () => {
    expect(isOver(event('a', '2027-01-13'), at('2027-01-13', '23:59'))).toBe(false);
    expect(isOver(event('a', '2027-01-13'), at('2027-01-14', '00:00'))).toBe(true);
  });
  it('without an end, also when it starts just before midnight', () => {
    expect(isOver(event('a', '2027-01-13', '23:30'), at('2027-01-13', '23:59'))).toBe(false);
    expect(isOver(event('a', '2027-01-13', '23:30'), at('2027-01-14', '00:30'))).toBe(true);
  });
});

it('lists what is still to come, the first one first', () => {
  const events = [event('later', '2027-02-01'), event('over', '2027-01-13', '08:00', '09:00'), event('soon', '2027-01-13', '14:00')];
  expect(upcoming(events, at('2027-01-13', '10:00')).map((e) => e.title)).toEqual(['soon', 'later']);
});

it('says the time', () => {
  expect(plain(timeLabel(event('a', '2027-01-13', '14:00', '15:30')))).toMatch(/^2:00 – 3:30 PM$/);
  expect(plain(timeLabel(event('a', '2027-01-13', '14:00')))).toBe('2:00 PM');
  expect(timeLabel(event('a', '2027-01-13'))).toBe('All day');
});

it('moves the end along with the start, but not past midnight', () => {
  expect(shiftedEnd('14:00', 60)).toBe('15:00');
  expect(shiftedEnd('23:30', 60)).toBe('23:59');
});

it.each([
  ['https://zoom.us/j/1', 'https://zoom.us/j/1'],
  ['zoom.us/j/1', 'https://zoom.us/j/1'],
  ['Zoom: https://zoom.us/j/1', 'https://zoom.us/j/1'],
  ['12 Main St.', null],
  ['St.James', null],
  ['Room 2/3', null],
  ['javascript:alert(1)', null],
  ['', null],
])('finds the link in %j', (place, link) => expect(placeLink(place)).toBe(link));

it('drops what is damaged in storage', () => {
  const [good, odd, ...rest] = sanitizeEvents([
    { ...event('a', '2027-01-13', '14:00', '15:00'), notesDoc: { type: 'doc' } },
    { id: 'b', day: '2027-01-13', title: 5, start: '25:00', end: '15:00' },
    { id: 'c', day: 'soon' },
    { day: '2027-01-13' },
    null,
  ]);
  expect(good).toMatchObject({ title: 'a', start: '14:00', end: '15:00', notesDoc: { type: 'doc' } });
  expect(odd).toMatchObject({ title: '', start: null, end: null, deletedAt: null });
  expect(rest).toEqual([]);
  expect(sanitizeEvents('no')).toEqual([]);
});

it('can be searched by place and notes', () => {
  const [entry] = eventEntries([{ ...event('Interview', '2027-01-13'), id: 'x/y', place: 'Acme HQ', notes: 'Ask about the team' }]);
  expect(entry).toMatchObject({ kind: 'Event', title: 'Interview', href: '#/todo/event/x%2Fy' });
  expect(entry.texts.map((t) => t.text)).toEqual(['Acme HQ', 'Ask about the team']);
});

describe('one that repeats', () => {
  // January 13 is a Wednesday.
  const lecture: CalendarEvent = { ...event('a', '2027-01-13', '09:00', '10:00'), repeat: { days: [1, 3] }, until: '2027-01-27', skipped: ['2027-01-18'] };
  const days = (e: CalendarEvent) => Array.from({ length: 31 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`).filter((day) => eventsOn([e], day).length > 0);

  it('is on each of its days, up to the last, without those left out', () => {
    expect(days(lecture)).toEqual(['2027-01-13', '2027-01-20', '2027-01-25', '2027-01-27']);
    expect(eventsOn([lecture], '2027-01-20')[0]).toMatchObject({ id: 'a', day: '2027-01-20', start: '09:00' });
    expect(days({ ...lecture, repeat: { date: 13 } })).toEqual(['2027-01-13']);
  });

  it('comes up once, the next time that it happens', () => {
    const next = (now: number) => upcoming([lecture], now).map((e) => e.day);
    expect(next(at('2027-01-01', '09:00'))).toEqual(['2027-01-13']);
    expect(next(at('2027-01-13', '09:30'))).toEqual(['2027-01-13']);
    expect(next(at('2027-01-13', '10:30'))).toEqual(['2027-01-20']);
    expect(next(at('2027-01-27', '10:30'))).toEqual([]);
  });

  it('knows its next and its last day', () => {
    expect(nextDay(lecture, '2027-01-14')).toBe('2027-01-20');
    expect(nextDay(lecture, '2027-01-28')).toBeNull();
    expect(lastDay(lecture)).toBe('2027-01-27');
    expect(lastDay({ ...lecture, until: null })).toBeNull();
  });

  it('is kept as it is, without what is damaged', () => {
    expect(sanitizeEvents([lecture])).toEqual([lecture]);
    expect(sanitizeEvents([{ ...lecture, until: 'x', skipped: ['y', 5] }])[0]).toEqual({ ...lecture, until: null, skipped: [] });
    expect(sanitizeEvents([{ ...lecture, repeat: { days: [] } }])[0].repeat).toBeUndefined();
  });
});
