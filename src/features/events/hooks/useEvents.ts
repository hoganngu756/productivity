import { useCallback, useEffect, useMemo } from 'react';
import type { ListStore } from '../../../lib/listStore';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
import { useSyncedList } from '../../../lib/useSyncedList';
import { createEvent, type CalendarEvent, type EventFields } from '../logic/event';

export interface EventData {
  initial: CalendarEvent[];
  store: ListStore<CalendarEvent>;
}

/** The events, kept in storage and in step with other tabs. */
export function useEvents({ initial, store }: EventData) {
  const { items, latest: latestAll, change, saveFailed, retrySave } = useSyncedList(initial, store);

  const actions = useMemo(() => {
    const edit = (id: string, patch: Partial<CalendarEvent>) =>
      change((events) => events.map((e) => (e.id === id ? withEdit(e, patch) : e)));
    return {
      add(fields: EventFields): CalendarEvent {
        const event = createEvent(fields);
        change((events) => [...events, event]);
        return event;
      },
      update: (id: string, patch: Partial<EventFields>) => edit(id, patch),
      remove: (id: string) => edit(id, { deletedAt: Date.now() }),
      restore: (id: string) => edit(id, { deletedAt: null }),
      /** Erases everything that was deleted. */
      emptyDeleted: () => change((events) => events.filter(isLive)),
      /** Adds those from a backup. */
      merge: (events: CalendarEvent[]) => change((mine) => mergeLive(mine, events)),
    };
  }, [change]);

  // Deleted ones can be restored for a while.
  useEffect(() => {
    if (dropExpired(latestAll()) !== latestAll()) change((events) => dropExpired(events));
  }, [latestAll, change]);

  /** Without what was deleted. */
  const latest = useCallback(() => latestAll().filter(isLive), [latestAll]);
  const events = useMemo(() => items.filter(isLive), [items]);
  const deleted = useMemo(() => items.filter((e) => !isLive(e)), [items]);
  return useMemo(
    () => ({ events, deleted, all: items, latest, newest: latestAll, rewrite: change, actions, saveFailed, retrySave }),
    [events, deleted, items, latest, latestAll, change, actions, saveFailed, retrySave],
  );
}

export type EventsState = ReturnType<typeof useEvents>;
