import { startLabel, eventName, timeLabel, type CalendarEvent } from '../logic/event';

interface Props {
  event: CalendarEvent;
  over: boolean;
  /** Can't be dragged. */
  fixed: boolean;
  dragging: boolean;
  onDrag: (drag: boolean) => void;
  onOpen: () => void;
}

/** An event on its day. Click it to change it, or drag it to another day. Those from Google Calendar stay as they are. */
export function EventItem({ event, over, fixed, dragging, onDrag, onOpen }: Props) {
  const name = eventName(event);
  const draggable = !fixed && !event.google;
  return (
    <li
      className="cal-event"
      data-google={event.google && ''}
      data-past={over || undefined}
      data-dragging={dragging || undefined}
      draggable={draggable}
      onDragStart={(e) => {
        if (!draggable) return;
        e.dataTransfer.setData('application/x-event', event.id);
        e.dataTransfer.effectAllowed = 'move';
        onDrag(true);
      }}
      onDragEnd={() => onDrag(false)}
    >
      <button type="button" data-event={event.id} title={`${timeLabel(event)}: ${name}`} onClick={onOpen}>
        {event.start && <span className="cal-event__time">{startLabel(event)}</span>} <span>{name}</span>
      </button>
    </li>
  );
}
