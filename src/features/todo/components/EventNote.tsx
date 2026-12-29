import { eventName, placeLink, startLabel, type CalendarEvent } from '../../events';
import { useNoteDrag, type NoteProps } from '../hooks/useNoteDrag';
import { dueLabel } from '../logic/todo';

interface Props extends NoteProps {
  event: CalendarEvent;
  today: string;
  onOpen: () => void;
}

/** An event on the board. Drag it anywhere, or move it with the arrow keys from its title. Click it to change it. */
export function EventNote({ event, today, size, home, onMove, onRaise, onOpen }: Props) {
  const drag = useNoteDrag({
    id: event.id,
    z: event.z,
    size,
    home,
    onMove,
    onClick: (e) => {
      onRaise();
      // Where the focus comes back to.
      e.currentTarget.querySelector('button')!.focus({ preventScroll: true });
      onOpen();
    },
  });
  const time = startLabel(event);
  const link = placeLink(event.place);
  return (
    <li {...drag} data-id={event.id} className="note-card event-note">
      <p className="event-note__time">
        {dueLabel(event.day, today)}
        {time && `, ${time}`}
      </p>
      <button type="button" onClick={onOpen}>
        {eventName(event)}
      </button>
      {link ? (
        <a href={link} target="_blank" rel="noreferrer" draggable={false}>
          Open link
        </a>
      ) : (
        event.place && <p className="event-note__place">{event.place}</p>
      )}
    </li>
  );
}
