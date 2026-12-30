// Keeps a whole copy of the built app in the browser, so that it opens without the server. Your notes aren't in here.
// The build fills in the two values below and puts this at /sw.js: see vite.config.ts.
const VERSION = '__VERSION__';
const FILES = __FILES__;

const PREFIX = 'productivity-app-';
const CACHE = PREFIX + VERSION;

const isPage = (response) => (response.headers.get('content-type') ?? '').includes('text/html');
const scriptsOf = (page) => [...page.matchAll(/<script[^>]* src="([^"]+)"/g)].map(([, file]) => file);

/**
 * While a new version goes online, the server may not have all of it yet, and answer with a page instead of the file,
 * or with the page of the version before.
 */
async function check(cache) {
  for (const file of FILES) {
    if (file !== '/' && isPage(await cache.match(file, { ignoreVary: true }))) throw new Error(`${file} isn't there yet.`);
  }
  const scripts = scriptsOf(await (await cache.match('/')).text());
  if (!scripts.every((file) => FILES.includes(file))) throw new Error('The page is of another version.');
}

/** Whether a copy from before this one has a page where its script should be, and so shows nothing. */
async function hasBrokenCopy() {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX) || name === CACHE) continue;
    const cache = await caches.open(name);
    const page = await cache.match('/');
    if (!page) continue;
    for (const file of scriptsOf(await page.text())) {
      const script = await cache.match(file, { ignoreVary: true });
      if (!script || isPage(script)) return true;
    }
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const broken = await hasBrokenCopy();
      const cache = await caches.open(CACHE);
      try {
        // All or nothing: when a file fails, the version before it stays.
        await cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })));
        await check(cache);
      } catch (error) {
        await caches.delete(CACHE);
        throw error;
      }
      // That one can't ask you to update.
      if (broken) await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const broken = await hasBrokenCopy();
      const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
      if (!broken) return;
      // Not waited for: the page only opens once this is done.
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => {});
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const kept = await cache.match(request.mode === 'navigate' ? '/' : request, {
        ignoreSearch: true,
        // The server says its answers depend on who asks, which would leave out scripts and styles.
        ignoreVary: true,
      });
      return kept ?? fetch(request);
    })(),
  );
});
