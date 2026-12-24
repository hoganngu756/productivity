import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListStore } from './listStore';
import { mergeTabs, sameItems, type Synced } from './sync';

/** Holds a list, saves every change, and takes over changes saved by other tabs. `store` must stay the same object. */
export function useSyncedList<T extends Synced>(initial: T[], store: ListStore<T>) {
  const [items, setItems] = useState(initial);
  const [saveFailed, setSaveFailed] = useState(false);

  /** The newest list, ahead of `items` until the next render. */
  const current = useRef(initial);
  /** What was in storage when this tab last looked. */
  const stored = useRef(initial);
  /** One sync at a time, in order. */
  const queue = useRef(Promise.resolve());

  const show = useCallback((next: T[]) => {
    current.current = next;
    setItems(next);
  }, []);

  /** Merges with what's in storage, then stores the result if that is any different. */
  const sync = useCallback(
    (reason: 'edited' | 'other tab') => {
      const run = async () => {
        const found = await store.load();
        // Storage was cleared or can't be read. That isn't a deletion: keep the list, and store it on the next edit.
        if (!found && reason === 'other tab') return;
        const theirs = found ?? stored.current;
        const mine = current.current;
        const merged = mergeTabs(stored.current, mine, theirs);
        const ok = found && sameItems(merged, found) ? true : await store.save(merged);
        stored.current = ok ? merged : theirs;
        // Something may have been typed while this was saving.
        const next = mergeTabs(mine, current.current, merged);
        if (next !== current.current) show(next);
        setSaveFailed(!ok);
      };
      queue.current = queue.current.then(run);
      return queue.current;
    },
    [store, show],
  );

  useEffect(() => store.subscribe(() => void sync('other tab')), [store, sync]);

  // While the only copy is in memory, make the browser ask before closing the page.
  useEffect(() => {
    if (!saveFailed) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveFailed]);

  /** Changes the newest list and saves it. */
  const change = useCallback(
    (edit: (items: T[]) => T[]) => {
      show(edit(current.current));
      void sync('edited');
    },
    [show, sync],
  );
  const latest = useCallback(() => current.current, []);
  const retrySave = useCallback(() => sync('edited'), [sync]);

  return { items, latest, change, saveFailed, retrySave };
}
