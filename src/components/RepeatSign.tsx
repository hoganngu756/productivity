import { repeatLabel, type Repeat } from '../lib/repeat';

/** Two arrows, for what repeats. */
export function RepeatSign({ repeat, className }: { repeat: Repeat; className: string }) {
  const label = `Repeats ${repeatLabel(repeat)}`;
  return (
    <span className={className} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7.5V7a2.5 2.5 0 0 1 2.5-2.5H13M11 2.5l2 2-2 2M13 8.5V9a2.5 2.5 0 0 1-2.5 2.5H3M5 13.5l-2-2 2-2" />
      </svg>
    </span>
  );
}
