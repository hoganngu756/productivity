import type { Status } from '../logic/problem';

/** An empty, half-filled or checked circle, or a loop for "Needs review". Always shown next to the status in words. */
export function StatusIcon({ status }: { status: Status }) {
  return (
    <svg className="status-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {status === 'review' ? (
        <path d="M13.5 8a5.5 5.5 0 1 1-1.7-4M13.5 1.5v3.2h-3.2" />
      ) : (
        <circle cx="8" cy="8" r="6" className={status === 'solved' ? 'status-icon__fill' : undefined} />
      )}
      {status === 'attempted' && <path d="M8 2a6 6 0 0 1 0 12z" className="status-icon__fill" />}
      {status === 'solved' && <path d="M5.2 8.2l2 2 3.7-4.2" className="status-icon__check" />}
    </svg>
  );
}
