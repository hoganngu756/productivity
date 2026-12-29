import { useEffect, useState } from 'react';
import { eventHref, eventName, startLabel, upcoming, type CalendarEvent } from '../features/events';
import { dayStamp } from '../lib/backup';
import { addDays } from '../lib/day';
import { storage } from '../lib/storage';
import { useNow } from '../lib/useNow';

const KEY = 'calendar.dismissed';
interface Dismissed {
  /** They show again on another day. */
  day: string;
  ids: string[];
}

/** A line under the header when an event is today or tomorrow. The board and the calendar show it themselves. */
export function EventBanner({ events }: { events: CalendarEvent[] }) {
  const now = Math.max(useNow(), Date.now());
  const today = dayStamp(now);
  const [dismissed, setDismissed] = useState<Dismissed | null>(null);
  useEffect(() => {
    const read = () =>
      void storage.get<Partial<Dismissed>>(KEY).then((stored) =>
        setDismissed({ day: String(stored?.day), ids: Array.isArray(stored?.ids) ? stored.ids : [] }),
      );
    read();
    return storage.subscribe(KEY, read);
  }, []);
  if (!dismissed) return null;

  const gone = dismissed.day === today ? dismissed.ids : [];
  const soon = upcoming(events, now).filter((e) => e.day <= addDays(today, 1) && !gone.includes(e.id));
  const [next, ...more] = soon;
  if (!next) return null;
  const time = startLabel(next);
  return (
    <section className="event-line" aria-label="Next event">
      <p>
        {next.day === today ? 'Today' : 'Tomorrow'}
        {time && `, ${time}`}: <a href={eventHref(next)}>{eventName(next)}</a>
        {more.length > 0 && `, and ${more.length} more`}
      </p>
      <button
        type="button"
        aria-label="Dismiss"
        title="Dismiss for today"
        onClick={() => {
          const all = { day: today, ids: [...gone, ...soon.map((e) => e.id)] };
          setDismissed(all);
          void storage.set(KEY, all);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </section>
  );
}
