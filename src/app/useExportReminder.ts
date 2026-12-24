import { useEffect, useMemo, useState } from 'react';
import { storage } from '../lib/storage';
import { useNow } from '../lib/useNow';

const EXPORTED = 'backup.exportedAt';
const SNOOZED = 'backup.snoozedAt';
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** For browsers that can't back up on their own. `items` are everything that would be lost. */
export function useExportReminder(items: readonly { createdAt: number; updatedAt: number }[]) {
  const [times, setTimes] = useState<{ exported: number; snoozed: number } | null>(null);
  const now = useNow();
  useEffect(() => {
    void Promise.all([storage.get<number>(EXPORTED), storage.get<number>(SNOOZED)]).then(([exported, snoozed]) =>
      setTimes({ exported: Number(exported) || 0, snoozed: Number(snoozed) || 0 }),
    );
  }, []);
  const actions = useMemo(() => {
    const note = (key: string, field: 'exported' | 'snoozed') => () => {
      const at = Date.now();
      setTimes((old) => ({ exported: 0, snoozed: 0, ...old, [field]: at }));
      void storage.set(key, at);
    };
    return { onExported: note(EXPORTED, 'exported'), snooze: note(SNOOZED, 'snoozed') };
  }, []);

  const isDue = useMemo(() => {
    if (!times || items.length === 0 || now - times.snoozed < WEEK) return false;
    const since = times.exported || items.reduce((oldest, item) => Math.min(oldest, item.createdAt), Infinity);
    return now - since > WEEK && items.some((item) => item.updatedAt > times.exported);
  }, [times, items, now]);
  return { isDue, hasExported: !!times?.exported, ...actions };
}
