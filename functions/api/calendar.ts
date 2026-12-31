import { calendarAddress } from '../../src/features/connectedCalendars/logic/address.ts';

// Runs on Cloudflare, at /api/calendar. Calendar services don't let web pages read calendars, so this gets them for the
// app. It keeps and logs nothing, only asks public addresses, and only passes calendars on. In development,
// vite.config.ts runs it.

export const MAX_SIZE = 10 * 1024 * 1024;
const MAX_ASKED = 4096;
const PATIENCE = 20_000;
const MAX_MOVES = 3;

/** `gone`: nothing there. `denied`: needs a sign-in. `page`: not a calendar. `failed`: no good answer from there. */
type Problem = 'origin' | 'address' | 'gone' | 'denied' | 'page' | 'failed' | 'large';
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

/** What is at the address, or where it moved to. Null when that isn't public. */
async function open(address: string, isPublic: (host: string) => Promise<boolean>): Promise<Response | null> {
  const signal = AbortSignal.timeout(PATIENCE);
  let at = address;
  for (let moves = 0; moves <= MAX_MOVES; moves += 1) {
    if (!(await isPublic(new URL(at).hostname))) return null;
    // Followed by hand, as it could lead anywhere.
    const answer = await fetch(at, { redirect: 'manual', signal, headers: { Accept: 'text/calendar, */*', 'User-Agent': 'Mozilla/5.0 (compatible; calendar reader)' } });
    const to = answer.status >= 300 && answer.status < 400 && answer.headers.get('Location');
    if (!to) return answer;
    await answer.body?.cancel();
    const next = calendarAddress(new URL(to, at).href);
    if (!next) return null;
    at = next;
  }
  return null;
}

/** `isPublic` is for a server that can reach a network of its own. Cloudflare's can't. */
export async function getCalendar(request: Request, isPublic: (host: string) => Promise<boolean> = async () => true): Promise<Response> {
  // Not for other websites.
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail(403, 'origin');
  const address = await addressIn(request);
  if (!address) return fail(400, 'address');
  try {
    const answer = await open(address, isPublic);
    if (answer?.status === 404 || answer?.status === 410) return fail(404, 'gone');
    if (answer?.status === 401 || answer?.status === 403) return fail(403, 'denied');
    if (answer?.status !== 200) return fail(502, 'failed');
    const calendar = await readAll(answer);
    if (!calendar) return fail(413, 'large');
    if (!/^\s*BEGIN:VCALENDAR/i.test(new TextDecoder().decode(calendar.slice(0, 100)))) return fail(422, 'page');
    return new Response(calendar, {
      headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return fail(502, 'failed');
  }
}

export const onRequestPost = ({ request }: { request: Request }) => getCalendar(request);
