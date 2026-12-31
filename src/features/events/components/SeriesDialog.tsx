import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import { dayName } from '../../../lib/day';
import { eventName, type CalendarEvent } from '../logic/event';

interface Props {
  /** The time you chose of one that repeats. */
  event: CalendarEvent;
  action: 'Save' | 'Delete';
  onSubmit: (all: boolean) => void;
  onCancel: () => void;
}

/** Asks whether a change is for one time of an event that repeats, or for all of them. */
export function SeriesDialog({ event, action, onSubmit, onCancel }: Props) {
  const [all, setAll] = useState(false);
  const option = (value: boolean, label: string) => (
    <label className="repeat__option">
      <input type="radio" name="which" checked={all === value} onChange={() => setAll(value)} />
      {label}
    </label>
  );
  return (
    <Dialog
      title={action === 'Delete' ? `Delete “${eventName(event)}”` : `Save changes to “${eventName(event)}”`}
      submitLabel={action}
      onSubmit={() => onSubmit(all)}
      onCancel={onCancel}
    >
      <div className="repeat" role="radiogroup" aria-label="Which ones">
        {option(false, `Only this one, on ${dayName(event.day)}`)}
        {option(true, 'All of them')}
      </div>
    </Dialog>
  );
}
