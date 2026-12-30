import { afterEach, expect, it, vi } from 'vitest';
import { getCalendar, MAX_SIZE } from '../../../functions/api/calendar';

const ADDRESS = 'https://calendar.google.com/calendar/ical/me%40example.com/private-0a1b2c/basic.ics';
const ask = (body: unknown = { url: ADDRESS }, headers: Record<string, string> = { Origin: 'https://desk.example' }) =>
  getCalendar(new Request('https://desk.example/api/calendar', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }));
const google = (answer: () => Promise<Response> | Response) => {
  const get = vi.fn((_url: string, _options: RequestInit) => Promise.resolve(answer()));
  vi.stubGlobal('fetch', get);
  return get;
};
const problem = async (response: Response) => [response.status, ((await response.json()) as { error: string }).error];
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('passes the calendar on, without letting anything keep it', async () => {
  const log = vi.spyOn(console, 'log');
  const get = google(() => new Response('BEGIN:VCALENDAR\r\nEND:VCALENDAR'));
  const response = await ask();
  expect(response.status).toBe(200);
  expect(await response.text()).toBe('BEGIN:VCALENDAR\r\nEND:VCALENDAR');
  expect(response.headers.get('Content-Type')).toBe('text/calendar; charset=utf-8');
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(get.mock.calls[0]![0]).toBe(ADDRESS);
  expect(get.mock.calls[0]![1]).toMatchObject({ redirect: 'manual' });
  expect(log).not.toHaveBeenCalled();
});

it('only answers this website', async () => {
  const get = google(() => new Response('BEGIN:VCALENDAR'));
  expect(await problem(await ask(undefined, {}))).toEqual([403, 'origin']);
  expect(await problem(await ask(undefined, { Origin: 'https://other.example' }))).toEqual([403, 'origin']);
  expect(get).not.toHaveBeenCalled();
});

it('gets nothing but Google calendars', async () => {
  const get = google(() => new Response('BEGIN:VCALENDAR'));
  for (const body of ['no json', 'null', {}, { url: 5 }, { url: 'http://169.254.169.254/' }, { url: `${ADDRESS}${'x'.repeat(5000)}` }]) {
    expect(await problem(await ask(body))).toEqual([400, 'address']);
  }
  expect(get).not.toHaveBeenCalled();
});

it('says why it didn’t work', async () => {
  google(() => new Response('', { status: 404 }));
  expect(await problem(await ask())).toEqual([404, 'gone']);
  google(() => new Response('', { status: 500 }));
  expect(await problem(await ask())).toEqual([502, 'google']);
  google(() => new Response(null, { status: 302, headers: { Location: 'http://169.254.169.254/' } }));
  expect(await problem(await ask())).toEqual([502, 'google']);
  google(() => new Response('<html>Sign in</html>'));
  expect(await problem(await ask())).toEqual([502, 'google']);
  google(() => Promise.reject(new DOMException('', 'TimeoutError')));
  expect(await problem(await ask())).toEqual([502, 'google']);
});

it('stops reading what is too big', async () => {
  let read = 0;
  const cancel = vi.fn();
  google(
    () =>
      new Response(
        new ReadableStream({
          pull: (c) => {
            read += 1;
            c.enqueue(new Uint8Array(1024 * 1024));
          },
          cancel,
        }),
      ),
  );
  expect(await problem(await ask())).toEqual([413, 'large']);
  expect(read).toBeLessThan(MAX_SIZE / 1024 / 1024 + 4);
  expect(cancel).toHaveBeenCalled();
});
