import { dueLabel } from '../../../lib/day';
import { eventLink, eventName, timeLabel, untilLabel, type CalendarEvent } from '../logic/event';

const SHOWN = 5;

/** The next events, beside the calendar. */
export function ComingUp({ events, today, onOpen }: { events: CalendarEvent[]; today: string; onOpen: (event: CalendarEvent) => void }) {
  if (events.length === 0) return null;
  return (
    <section aria-label="Coming up">
      <h3>Coming up</h3>
      <ul className="coming-up">
        {events.slice(0, SHOWN).map((event) => {
          const link = eventLink(event);
          const until = untilLabel(event, today);
          return (
            <li key={event.id} data-feed={event.feed?.color}>
              <button type="button" data-event={event.id} data-on={event.day} onClick={() => onOpen(event)}>
                <span className="coming-up__name">{eventName(event)}</span>
                <span className="coming-up__time">
                  {dueLabel(event.day, today)}
                  {event.start && (
                    <>
                      , <span>{timeLabel(event)}</span>
                    </>
                  )}
                  {until && `, ${until}`}
                </span>
              </button>
              {link && (
                <a href={link} target="_blank" rel="noreferrer" aria-label={`Open link of ${eventName(event)}`}>
                  Open link
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
