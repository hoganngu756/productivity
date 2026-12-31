import type { Service } from '../../events/logic/event';

// Also used on the server, by functions/api/calendar.ts, so without anything from the browser.

const GOOGLE = 'calendar.google.com';
const GOOGLE_PATH = /^\/calendar\/ical\/([^/]+)\/(?:private-[\w-]+|public)\/basic\.ics$/;
/** Names that only mean something on one computer or network. */
const PRIVATE_NAME = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|private|home\.arpa)$/;

const parse = (text: string): URL | null => {
  try {
    // Never without encryption, as whoever has the address can see the calendar.
    return new URL(text.trim().replace(/^(webcals?|http):/i, 'https:'));
  } catch {
    return null;
  }
};

/** A name with a dot that doesn't end in a number, which would be an IP address however it was written. */
const isPublicName = (host: string) => /\.[a-z][a-z0-9-]*$/.test(host) && !PRIVATE_NAME.test(host);

/** The address of a calendar's feed, cleaned up. Null for what isn't one, or isn't on the public internet. */
export function calendarAddress(text: string): string | null {
  const url = parse(text);
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password || !isPublicName(url.hostname)) return null;
  if (url.hostname === GOOGLE) return GOOGLE_PATH.test(url.pathname) ? `https://${GOOGLE}${url.pathname}` : null;
  url.hash = '';
  return url.href;
}

/** Where a calendar is from: as its address says, or else as you chose. */
export function serviceOf(address: string, chosen: Service): Service {
  const { hostname, pathname } = new URL(address);
  if (hostname === GOOGLE) return 'google';
  if (pathname.startsWith('/d2l/')) return 'brightspace';
  if (pathname.startsWith('/feeds/calendars/')) return 'canvas';
  return chosen === 'google' ? 'other' : chosen;
}

/** Whose Google calendar it is: for your main one, your email address. Other addresses don't say. */
export function ownerOf(address: string): string {
  const { hostname, pathname } = new URL(address);
  const owner = hostname === GOOGLE ? GOOGLE_PATH.exec(pathname)?.[1] : undefined;
  if (!owner) return '';
  try {
    return decodeURIComponent(owner);
  } catch {
    return owner;
  }
}

/** What is wrong with what was pasted, or nothing. */
export function addressProblem(text: string, chosen: Service = 'other'): string {
  if (!text.trim()) return 'Paste the address first.';
  // Also when it's of another service than you chose.
  if (calendarAddress(text)) return '';
  if (parse(text)?.hostname === GOOGLE) return 'That’s the address of a page. Copy the one under “Secret address in iCal format”, which ends in basic.ics.';
  if (chosen !== 'google') return 'That isn’t a link to a calendar on the internet. It starts with https:// or webcal://.';
  return 'That isn’t a Google Calendar address. It starts with https://calendar.google.com/calendar/ical/ and ends in basic.ics.';
}
