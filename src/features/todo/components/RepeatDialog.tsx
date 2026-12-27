import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import { EVERY_DAY, WEEK, WEEKDAYS, repeatLabel, sameRepeat, weekday, weekdayOf, type Repeat } from '../logic/repeat';
import type { Todo } from '../logic/todo';

type Choice = 'none' | 'daily' | 'weekdays' | 'days' | 'month';

const choiceOf = (repeat: Repeat | null): Choice =>
  repeat === null ? 'none' : 'date' in repeat ? 'month' : sameRepeat(repeat, EVERY_DAY) ? 'daily' : sameRepeat(repeat, WEEKDAYS) ? 'weekdays' : 'days';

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
  const option = (value: Choice, label: string) => (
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
        {choice === 'days' && (
          <div className="repeat__days" role="group" aria-label="Days">
            {WEEK.map((day) => (
              <label key={day}>
                <input
                  type="checkbox"
                  aria-label={weekday(day, 'long')}
                  checked={days.includes(day)}
                  onChange={(e) => setDays(e.target.checked ? [...days, day].sort() : days.filter((d) => d !== day))}
                />
                <span aria-hidden="true">{weekday(day, 'short')}</span>
              </label>
            ))}
          </div>
        )}
        {option('month', repeatLabel(monthly).replace(/^e/, 'E'))}
      </div>
      <p className="repeat__hint">When you check it off, it comes back on its next day.</p>
    </Dialog>
  );
}
