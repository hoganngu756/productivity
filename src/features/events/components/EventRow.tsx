import { dueLabel } from '../../../lib/day';
import { useMedia } from '../../../lib/useMedia';
import { eventLink, eventName, startLabel, type CalendarEvent } from '../logic/event';

interface Props {
  /** Those to come, the next one first. */
  events: CalendarEvent[];
  today: string;
  onOpen: (event: CalendarEvent) => void;
  /** To see those that don't fit. */
  onMore: () => void;
}

/** The next events in a row above the board. */
export function EventRow({ events, today, onOpen, onMore }: Props) {
  // So that the date fits, also beside a link.
  const small = useMedia('(max-width: 960px)');
  const medium = useMedia('(max-width: 1240px)');
  // Little room in both directions: the same size as in global.css.
  const oneLine = useMedia('(max-width: 640px) and (max-height: 600px)');
  if (events.length === 0) return null;
  const next = events.slice(0, oneLine ? 1 : small ? 2 : medium ? 3 : 4);
  const more = events.length - next.length;
  return (
    <section className="event-row" aria-label="Coming up">
      <h2>Coming up</h2>
      <ul>
        {next.map((event) => {
          const time = startLabel(event);
          const link = eventLink(event);
          return (
            <li key={event.id} data-today={event.day === today || undefined} data-feed={event.feed?.color}>
              <button type="button" data-event={event.id} data-on={event.day} title={eventName(event)} onClick={() => onOpen(event)}>
                <span className="event-row__time">
                  {dueLabel(event.day, today)}
                  {time && `, ${time}`}
                </span>
                <span className="event-row__name">{eventName(event)}</span>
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
      {more > 0 && (
        <button
          type="button"
          className="link-button event-row__more"
          aria-label={`${more} more event${more === 1 ? '' : 's'}, on the calendar`}
          onClick={onMore}
        >
          +{more} more
        </button>
      )}
    </section>
  );
}
