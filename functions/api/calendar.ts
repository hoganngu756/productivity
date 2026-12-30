import { calendarAddress } from '../../src/features/googleCalendar/logic/address.ts';

// Runs on Cloudflare, at /api/calendar. Google doesn't let web pages read calendars, so this gets them for the app. It
// keeps and logs nothing, and only gets Google calendars. In development, vite.config.ts runs it.

export const MAX_SIZE = 10 * 1024 * 1024;
const MAX_ASKED = 4096;
const PATIENCE = 20_000;

/** `address`: not a Google calendar. `gone`: Google doesn't know it. `google`: no good answer from there. */
type Problem = 'origin' | 'address' | 'gone' | 'google' | 'large';
const fail = (status: number, error: Problem) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

async function addressIn(request: Request): Promise<string | null> {
  const text = await request.text();
  if (text.length > MAX_ASKED) return null;
  try {
    const { url } = JSON.parse(text);
    return typeof url === 'string' ? calendarAddress(url) : null;
  } catch {
    return null;
  }
}

/** Null when it's too big. */
async function readAll(response: Response): Promise<Uint8Array<ArrayBuffer> | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = response.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader!.read()) {
    size += next.value.length;
    if (size > MAX_SIZE) {
      await reader!.cancel();
      return null;
    }
    parts.push(next.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

export async function getCalendar(request: Request): Promise<Response> {
  // Not for other websites.
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail(403, 'origin');
  const address = await addressIn(request);
  if (!address) return fail(400, 'address');
  try {
    // A redirect could lead anywhere.
    const answer = await fetch(address, { redirect: 'manual', signal: AbortSignal.timeout(PATIENCE) });
    if (answer.status === 404) return fail(404, 'gone');
    if (answer.status !== 200) return fail(502, 'google');
    const calendar = await readAll(answer);
    if (!calendar) return fail(413, 'large');
    if (new TextDecoder().decode(calendar.slice(0, 15)) !== 'BEGIN:VCALENDAR') return fail(502, 'google');
    return new Response(calendar, {
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return fail(502, 'google');
  }
}

export const onRequestPost = ({ request }: { request: Request }) => getCalendar(request);
