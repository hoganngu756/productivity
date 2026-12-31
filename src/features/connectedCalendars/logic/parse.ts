import type ICALModule from 'ical.js';
import { defineZone, type JComponent } from './timeZones';

type ICAL = typeof ICALModule;
type Component = InstanceType<ICAL['Component']>;

/** One calendar at a time, or all that is in the file. */
function parseAll(ical: ICAL, source: string): JComponent[] {
  const parsed = ical.parse(source) as unknown as JComponent | JComponent[];
  return typeof parsed[0] === 'string' ? [parsed as JComponent] : (parsed as JComponent[]);
}

/** What can be read of a file with mistakes in it: each part by itself, without lines that mean nothing. */
function salvage(ical: ICAL, source: string): JComponent[] {
  if (!/^BEGIN:VCALENDAR/i.test(source)) throw new Error('Not a calendar.');
  // A long line goes on after a space.
  const lines = source.replace(/\r?\n[ \t]/g, '').split(/\r?\n/).filter((line) => /^[\w-]+[;:]/.test(line));
  const calendar: JComponent = ['vcalendar', [], []];
  const read = (part: string[]) => parseAll(ical, ['BEGIN:VCALENDAR', ...part, 'END:VCALENDAR'].join('\r\n'))[0]!;
  let part: string[] | null = null;
  let end = '';
  for (const line of lines) {
    const begins = /^BEGIN:(VEVENT|VTODO|VTIMEZONE)\s*$/i.exec(line);
    if (begins) {
      // If the one before never ended, it's left out.
      part = [];
      end = `END:${begins[1]!.toUpperCase()}`;
    }
    try {
      if (!part) {
        if (/^X-WR-/i.test(line)) calendar[1].push(...read([line])[1]);
        continue;
      }
      part.push(line);
      if (line.trim().toUpperCase() !== end) continue;
      const whole = part;
      part = null;
      calendar[2].push(...read(whole)[2]);
    } catch (error) {
      console.warn('Something in a connected calendar couldn’t be read.', error);
    }
  }
  return [calendar];
}

/** Gives every time a zone that is defined, where the calendar only names one. */
function completeZones([, properties, parts]: JComponent, now: number) {
  const usual = properties.find(([name]) => name === 'x-wr-timezone')?.[3];
  const defined = new Set(parts.filter(([name]) => name === 'vtimezone').map(([, own]) => own.find(([name]) => name === 'tzid')?.[3]));
  const zones = new Map<string, JComponent | null>();
  const known = (id: string) => {
    if (defined.has(id)) return true;
    if (!zones.has(id)) zones.set(id, defineZone(id, now));
    return zones.get(id) !== null;
  };
  for (const [name, own] of parts) {
    if (name !== 'vevent' && name !== 'vtodo') continue;
    for (const [, params, type, ...values] of own) {
      if (type !== 'date-time') continue;
      if (typeof params.tzid === 'string') known(params.tzid);
      else if (typeof usual === 'string' && !values.some((value) => String(value).endsWith('Z')) && known(usual)) params.tzid = usual;
    }
  }
  for (const zone of zones.values()) if (zone) parts.push(zone);
}

/** The calendars in a file, as well as they can be read. */
export function readCalendars(ical: ICAL, text: string, now: number): Component[] {
  const source = text.trim();
  let found: JComponent[];
  try {
    found = parseAll(ical, source);
  } catch {
    found = salvage(ical, source);
  }
  found = found.filter(([name]) => name === 'vcalendar');
  if (found.length === 0) throw new Error('Not a calendar.');
  return found.map((calendar) => {
    completeZones(calendar, now);
    return new ical.Component(calendar as unknown as unknown[]);
  });
}
