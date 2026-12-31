/** jCal, the form in which ical.js has a component: its name, properties and parts. */
export type JProperty = [name: string, params: Record<string, string | string[]>, type: string, ...values: unknown[]];
export type JComponent = [name: string, properties: JProperty[], parts: JComponent[]];

const DAY = 24 * 60 * 60_000;
/** Each way from now, which is more than what is shown. */
const RANGE = 2 * 365 * DAY;
const STEP = 7 * DAY;

/** Outlook has names of its own. */
const WINDOWS: Record<string, string> = {
  'Hawaiian Standard Time': 'Pacific/Honolulu',
  'Alaskan Standard Time': 'America/Anchorage',
  'Pacific Standard Time': 'America/Los_Angeles',
  'US Mountain Standard Time': 'America/Phoenix',
  'Mountain Standard Time': 'America/Denver',
  'Central Standard Time': 'America/Chicago',
  'Canada Central Standard Time': 'America/Regina',
  'Eastern Standard Time': 'America/New_York',
  'US Eastern Standard Time': 'America/Indiana/Indianapolis',
  'Atlantic Standard Time': 'America/Halifax',
  'Newfoundland Standard Time': 'America/St_Johns',
  'E. South America Standard Time': 'America/Sao_Paulo',
  'GMT Standard Time': 'Europe/London',
  'Greenwich Standard Time': 'Atlantic/Reykjavik',
  'W. Europe Standard Time': 'Europe/Berlin',
  'Romance Standard Time': 'Europe/Paris',
  'Central Europe Standard Time': 'Europe/Budapest',
  'Central European Standard Time': 'Europe/Warsaw',
  'GTB Standard Time': 'Europe/Bucharest',
  'FLE Standard Time': 'Europe/Kiev',
  'E. Europe Standard Time': 'Europe/Chisinau',
  'Turkey Standard Time': 'Europe/Istanbul',
  'Israel Standard Time': 'Asia/Jerusalem',
  'South Africa Standard Time': 'Africa/Johannesburg',
  'Russian Standard Time': 'Europe/Moscow',
  'Arabian Standard Time': 'Asia/Dubai',
  'Pakistan Standard Time': 'Asia/Karachi',
  'India Standard Time': 'Asia/Kolkata',
  'SE Asia Standard Time': 'Asia/Bangkok',
  'China Standard Time': 'Asia/Shanghai',
  'Singapore Standard Time': 'Asia/Singapore',
  'W. Australia Standard Time': 'Australia/Perth',
  'Tokyo Standard Time': 'Asia/Tokyo',
  'Korea Standard Time': 'Asia/Seoul',
  'Cen. Australia Standard Time': 'Australia/Adelaide',
  'E. Australia Standard Time': 'Australia/Brisbane',
  'AUS Eastern Standard Time': 'Australia/Sydney',
  'New Zealand Standard Time': 'Pacific/Auckland',
};

/** Gives the time there, for a zone that the browser knows. */
function clockIn(id: string): Intl.DateTimeFormat | null {
  // Some put something before it, as in "/example.org/America/New_York".
  const parts = id.split('/');
  for (const name of [WINDOWS[id], id, parts.slice(-3).join('/'), parts.slice(-2).join('/')]) {
    if (!name) continue;
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    } catch {
      // Not a name of a zone.
    }
  }
  return null;
}

/** How far ahead of UTC it is there, in ms. */
function offsetAt(clock: Intl.DateTimeFormat, at: number): number {
  const part = Object.fromEntries(clock.formatToParts(at).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(part.year!, part.month! - 1, part.day, part.hour, part.minute, part.second) - Math.floor(at / 1000) * 1000;
}

const two = (n: number) => String(n).padStart(2, '0');
function offsetText(offset: number): string {
  const minutes = Math.abs(Math.round(offset / 60_000));
  return `${offset < 0 ? '-' : '+'}${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}

/** The definition of a time zone that a calendar names without one. Null when nobody knows it. */
export function defineZone(id: string, now: number): JComponent | null {
  const clock = clockIn(id);
  if (!clock) return null;
  const change = (local: string, before: number, after: number): JComponent => [
    'standard',
    [
      ['dtstart', {}, 'date-time', local],
      ['tzoffsetfrom', {}, 'utc-offset', offsetText(before)],
      ['tzoffsetto', {}, 'utc-offset', offsetText(after)],
    ],
    [],
  ];
  let from = Math.floor((now - RANGE) / 60_000) * 60_000;
  let before = offsetAt(clock, from);
  const changes = [change('1970-01-01T00:00:00', before, before)];
  for (; from < now + RANGE; from += STEP) {
    const after = offsetAt(clock, from + STEP);
    if (after === before) continue;
    // To the minute.
    let [low, high] = [from, from + STEP];
    while (high - low > 60_000) {
      const middle = low + Math.floor((high - low) / 120_000) * 60_000;
      if (offsetAt(clock, middle) === before) low = middle;
      else high = middle;
    }
    changes.push(change(new Date(high + before).toISOString().slice(0, 19), before, after));
    before = after;
  }
  return ['vtimezone', [['tzid', {}, 'text', id]], changes];
}
