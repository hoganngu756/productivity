// Keeps a whole copy of the built app in the browser, so that it opens without the server. Your notes aren't in here.
// The build fills in the two values below and puts this at /sw.js: see vite.config.ts.
const VERSION = '__VERSION__';
const FILES = __FILES__;

const PREFIX = 'productivity-app-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  // All or nothing: when a file fails, the version before it stays.
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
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
