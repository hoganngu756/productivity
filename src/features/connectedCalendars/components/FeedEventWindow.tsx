import { useId } from 'react';
import { useModal } from '../../../components/useModal';
import { SERVICES } from '../services/calendars';
import { eventLink, eventName, type CalendarEvent, type FeedInfo } from '../../events';

const DAY = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } as const;
const day = new Intl.DateTimeFormat(undefined, DAY);
const dayAndTime = new Intl.DateTimeFormat(undefined, { ...DAY, hour: 'numeric', minute: '2-digit' });

function whenLabel({ allDay, first, last, starts, ends }: FeedInfo): string {
  if (!allDay) return ends > starts ? dayAndTime.formatRange(starts, ends) : dayAndTime.format(starts);
  const name = (stamp: string) => day.format(new Date(`${stamp}T12:00`));
  return first === last ? `${name(first)}, all day` : `${name(first)} – ${name(last)}`;
}

/** Web addresses in it become links. What follows a sentence isn't part of one. */
const LINK = /(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]'])/;
const linked = (text: string) =>
  text.split(LINK).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <a key={i} href={part} target="_blank" rel="noreferrer">
        {part}
      </a>
    ),
  );

/** An event from a connected calendar, to read. */
export function FeedEventWindow({ event, onClose }: { event: CalendarEvent & { feed: FeedInfo }; onClose: () => void }) {
  const id = useId();
  const link = eventLink(event);
  const { service, calendar } = event.feed;
  const [year, month, date] = event.day.split('-').map(Number);
  const page = service === 'google' ? `https://calendar.google.com/calendar/r/day/${year}/${month}/${date}` : event.feed.page;
  return (
    <dialog {...useModal(onClose)} className="dialog feed-event" aria-labelledby={id}>
      <h2 id={id} className="dialog__title">
        {eventName(event)}
      </h2>
      <p className="feed-event__when">{whenLabel(event.feed)}</p>
      {event.place && <p>{linked(event.place)}</p>}
      {link && (
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            Open link
          </a>
        </p>
      )}
      {event.notes && <p className="feed-event__notes">{linked(event.notes)}</p>}
      <p className="feed-event__source">{service === 'other' ? `From “${calendar}”. You can’t change it here.` : `From “${calendar}” in ${SERVICES[service]}, where you can change it.`}</p>
      <div className="dialog__buttons">
        {page && (
          <a className="button" href={page} target="_blank" rel="noreferrer">
            {service === 'other' ? 'Open its page' : `Open in ${SERVICES[service]}`}
          </a>
        )}
        <button type="button" className="button button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
