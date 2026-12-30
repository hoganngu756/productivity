// Also used on the server, by functions/api/calendar.ts, so without anything from the browser.

const HOST = 'calendar.google.com';
const PATH = /^\/calendar\/ical\/([^/]+)\/(?:private-[\w-]+|public)\/basic\.ics$/;

const parse = (text: string): URL | null => {
  try {
    return new URL(text.trim().replace(/^webcal:/i, 'https:'));
  } catch {
    return null;
  }
};

/** The address of a Google calendar's feed, cleaned up. Null for anything else. */
export function calendarAddress(text: string): string | null {
  const url = parse(text);
  if (!url || url.protocol !== 'https:' || url.host !== HOST || url.username || url.password || !PATH.test(url.pathname)) return null;
  return `https://${HOST}${url.pathname}`;
}

/** Whose calendar it is: for your main one, your email address. */
export function ownerOf(address: string): string {
  const owner = PATH.exec(new URL(address).pathname)![1]!;
  try {
    return decodeURIComponent(owner);
  } catch {
    return owner;
  }
}

/** What is wrong with what was pasted, or nothing. */
export function addressProblem(text: string): string {
  if (!text.trim()) return 'Paste the address first.';
  if (calendarAddress(text)) return '';
  if (parse(text)?.host === HOST) return 'That’s the address of a page. Copy the one under “Secret address in iCal format”, which ends in basic.ics.';
  return 'That isn’t a Google Calendar address. It starts with https://calendar.google.com/calendar/ical/ and ends in basic.ics.';
}
