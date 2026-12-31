import { WEEK, weekday } from '../lib/repeat';

/** Days of the week to pick for something that repeats. */
export function WeekdayPicker({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="repeat__days" role="group" aria-label="Days">
      {WEEK.map((day) => (
        <label key={day}>
          <input
            type="checkbox"
            aria-label={weekday(day, 'long')}
            checked={days.includes(day)}
            onChange={(e) => onChange(e.target.checked ? [...days, day].sort() : days.filter((d) => d !== day))}
          />
          <span aria-hidden="true">{weekday(day, 'short')}</span>
        </label>
      ))}
    </div>
  );
}
