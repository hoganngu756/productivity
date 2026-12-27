import { useSyncExternalStore } from 'react';
import type { AppUpdate } from './appUpdate';

/** Offers a new version of the app. It isn't switched on its own, as that would interrupt a timer or a drawing. */
export function UpdateBanner({ update }: { update: AppUpdate }) {
  if (!useSyncExternalStore(update.subscribe, update.isReady)) return null;
  return (
    <section className="backup-banner" aria-label="Update">
      <p>A new version of the app is ready.</p>
      <button type="button" className="link-button" onClick={update.install}>
        Update now
      </button>
    </section>
  );
}
