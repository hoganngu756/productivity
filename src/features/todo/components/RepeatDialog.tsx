import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import { WeekdayPicker } from '../../../components/WeekdayPicker';
import { EVERY_DAY, WEEKDAYS, choiceOf, repeatLabel, weekdayOf, type Repeat, type RepeatChoice } from '../../../lib/repeat';
import type { Todo } from '../logic/todo';

interface Props {
  todo: Todo;
  today: string;
  onSubmit: (repeat: Repeat | null) => void;
  onCancel: () => void;
}

export function RepeatDialog({ todo: { repeat, due }, today, onSubmit, onCancel }: Props) {
  const from = due ?? today;
  const [choice, setChoice] = useState(choiceOf(repeat));
  const [days, setDays] = useState(repeat && 'days' in repeat && choice === 'days' ? repeat.days : [weekdayOf(from)]);
  const monthly: Repeat = repeat && 'date' in repeat ? repeat : { date: Number(from.slice(8)) };
  const chosen = { none: null, daily: EVERY_DAY, weekdays: WEEKDAYS, days: { days }, month: monthly }[choice];
  const option = (value: RepeatChoice, label: string) => (
    <label className="repeat__option">
      <input type="radio" name="repeat" checked={choice === value} onChange={() => setChoice(value)} />
      {label}
    </label>
  );
  return (
    <Dialog title="Repeat" submitLabel="Save" submitDisabled={choice === 'days' && days.length === 0} onSubmit={() => onSubmit(chosen)} onCancel={onCancel}>
      <div className="repeat" role="radiogroup" aria-label="How often">
        {option('none', 'Doesn’t repeat')}
        {option('daily', 'Every day')}
        {option('weekdays', 'Every weekday')}
        {option('days', 'Every week on')}
        {choice === 'days' && <WeekdayPicker days={days} onChange={setDays} />}
        {option('month', repeatLabel(monthly).replace(/^e/, 'E'))}
      </div>
      <p className="repeat__hint">When you check it off, it comes back on its next day.</p>
    </Dialog>
  );
}
