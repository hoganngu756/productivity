import { useId } from 'react';
import { useModal } from '../../../components/useModal';
import { eventLink, eventName, type CalendarEvent, type GoogleInfo } from '../../events';

const DAY = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' } as const;
const day = new Intl.DateTimeFormat(undefined, DAY);
const dayAndTime = new Intl.DateTimeFormat(undefined, { ...DAY, hour: 'numeric', minute: '2-digit' });

function whenLabel({ allDay, first, last, starts, ends }: GoogleInfo): string {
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

/** An event from Google Calendar, to read. */
export function GoogleEventWindow({ event, onClose }: { event: CalendarEvent & { google: GoogleInfo }; onClose: () => void }) {
  const id = useId();
  const link = eventLink(event);
  const [year, month, date] = event.day.split('-').map(Number);
  return (
    <dialog {...useModal(onClose)} className="dialog google-event" aria-labelledby={id}>
      <h2 id={id} className="dialog__title">
        {eventName(event)}
      </h2>
      <p className="google-event__when">{whenLabel(event.google)}</p>
      {event.place && <p>{linked(event.place)}</p>}
      {link && (
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            Open link
          </a>
        </p>
      )}
      {event.notes && <p className="google-event__notes">{linked(event.notes)}</p>}
      <p className="google-event__source">From “{event.google.calendar}” in Google Calendar, where you can change it.</p>
      <div className="dialog__buttons">
        <a className="button" href={`https://calendar.google.com/calendar/r/day/${year}/${month}/${date}`} target="_blank" rel="noreferrer">
          Open in Google Calendar
        </a>
        <button type="button" className="button button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
