import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

const page = (script: string) => `<!doctype html><script type="module" src="${script}"></script>`;
const html = (text: string) => new Response(text, { headers: { 'content-type': 'text/html' } });
const code = () => new Response('1', { headers: { 'content-type': 'application/javascript' } });

// Real ones need a full address here.
class FileRequest {
  constructor(readonly path: string) {}
}

/** Runs the worker with these files on the server and these copies in the browser. */
function setUp(server: Record<string, () => Response>, copies: Record<string, Record<string, Response>> = {}) {
  const stores = new Map(Object.entries(copies).map(([name, files]) => [name, new Map(Object.entries(files))]));
  const open = async (name: string) => {
    const files = stores.get(name) ?? stores.set(name, new Map()).get(name)!;
    return {
      match: async (key: string) => files.get(key)?.clone(),
      addAll: async (requests: FileRequest[]) => {
        const found = requests.map(({ path }) => [path, server[path]()] as const);
        if (found.some(([, response]) => !response.ok)) throw new TypeError('Request failed');
        for (const [path, response] of found) files.set(path, response);
      },
    };
  };
  const listeners: Record<string, (e: { waitUntil: (work: Promise<unknown>) => void }) => void> = {};
  const client = { url: 'https://desk.test/', navigate: vi.fn(async () => null) };
  const self = {
    addEventListener: (type: string, listener: (typeof listeners)[string]) => (listeners[type] = listener),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: async () => {}, matchAll: async () => [client] },
    location: { origin: 'https://desk.test' },
  };
  const source = readFileSync('src/app/serviceWorker.js', 'utf8').replace('__VERSION__', 'new').replace('__FILES__', JSON.stringify(Object.keys(server)));
  const caches = { open, keys: async () => [...stores.keys()], delete: async (name: string) => stores.delete(name) };
  new Function('self', 'caches', 'Request', source)(self, caches, FileRequest);
  const run = async (type: string) => {
    let work: Promise<unknown> = Promise.resolve();
    listeners[type]({ waitUntil: (w) => (work = w) });
    await work;
  };
  return { run, self, client, names: () => [...stores.keys()] };
}
const GOOD = { '/': () => html(page('/assets/b.js')), '/assets/b.js': code };

it('keeps a whole copy, and waits until you update', async () => {
  const { run, self, names } = setUp(GOOD, { 'productivity-app-old': { '/': html(page('/assets/a.js')), '/assets/a.js': code() } });
  await run('install');
  expect(self.skipWaiting).not.toHaveBeenCalled();
  expect(names()).toContain('productivity-app-new');
});

it('takes no copy while the server answers with a page for a file it doesn’t have yet', async () => {
  for (const server of [
    { ...GOOD, '/assets/b.js': () => html(page('/assets/a.js')) },
    { ...GOOD, '/assets/b.js': () => new Response('', { status: 404 }) },
    // The page is still that of the version before.
    { ...GOOD, '/': () => html(page('/assets/a.js')) },
  ]) {
    const { run, names } = setUp(server);
    await expect(run('install')).rejects.toThrow();
    expect(names()).toEqual([]);
  }
});

it('replaces a copy that shows nothing right away', async () => {
  const broken = { '/': html(page('/assets/a.js')), '/assets/a.js': html(page('/assets/a.js')) };
  const { run, self, client, names } = setUp(GOOD, { 'productivity-app-old': broken });
  await run('install');
  expect(self.skipWaiting).toHaveBeenCalled();
  await run('activate');
  expect(client.navigate).toHaveBeenCalledWith(client.url);
  expect(names()).toEqual(['productivity-app-new']);
});

it('reloads nothing after an ordinary update', async () => {
  const { run, client } = setUp(GOOD, { 'productivity-app-old': { '/': html(page('/assets/a.js')), '/assets/a.js': code() }, 'productivity-app-failed': {} });
  await run('install');
  await run('activate');
  expect(client.navigate).not.toHaveBeenCalled();
});
