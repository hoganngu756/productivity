/** A newer version of the app, once the browser has all of it. */
export interface AppUpdate {
  subscribe: (listener: () => void) => () => void;
  isReady: () => boolean;
  /** Switches every open window to it. */
  install: () => void;
}

/** Browsers only look for a new version when the app is opened, and it can stay open for days. */
const LOOK_AGAIN = 10 * 60_000;
const HOUR = 60 * 60_000;

/**
 * Keeps a copy of the app in the browser, so that it opens without the server. The copy is made by serviceWorker.js.
 * Without a `container`, as in development, it does nothing.
 */
export function createAppUpdate(container: ServiceWorkerContainer | undefined, reload: () => void): AppUpdate {
  const listeners = new Set<() => void>();
  let ready: ServiceWorker | null = null;
  const setReady = (worker: ServiceWorker | null) => {
    ready = worker;
    listeners.forEach((listener) => listener());
  };

  // On the first visit the page already is the newest version.
  if (container?.controller) {
    container.addEventListener('controllerchange', reload, { once: true });
  }
  container
    ?.register('/sw.js')
    .then((registration) => {
      if (!container.controller) return;
      if (registration.waiting) setReady(registration.waiting);
      const watch = () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') setReady(worker);
          else if (worker === ready) setReady(null);
        });
      };
      watch();
      registration.addEventListener('updatefound', watch);

      let looked = Date.now();
      const look = () => {
        if (document.hidden || Date.now() - looked < LOOK_AGAIN) return;
        looked = Date.now();
        // Fails without internet, and then there is a next time.
        registration.update().catch(() => {});
      };
      window.addEventListener('focus', look);
      document.addEventListener('visibilitychange', look);
      setInterval(look, HOUR);
    })
    // The app still works, but only with the server.
    .catch((error) => console.warn('The app couldn’t be kept for use without the server.', error));

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    isReady: () => ready !== null,
    install: () => ready?.postMessage('update'),
  };
}
