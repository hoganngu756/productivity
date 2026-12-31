import { PHASE_LABELS, endText, type SessionEnd } from '../features/timer';

interface Props {
  /** Null while there is nothing to say. */
  end: SessionEnd | null;
  onStart: () => void;
  onClose: () => void;
}

/** Says in the other views that the timer went off. It stays, as you may have been away. */
export function SessionEndNotice({ end, onStart, onClose }: Props) {
  const next = end && PHASE_LABELS[end.next].toLowerCase();
  return (
    <div className="notice session-end" data-open={end !== null || undefined} data-next={end?.next}>
      {/* Stays in the page while empty, so screen readers announce what appears in it. */}
      <p aria-live="polite">{end && endText(end)}</p>
      {end && !end.started && (
        <button type="button" className="button button--primary" onClick={onStart}>
          Start {next}
        </button>
      )}
      {end && (
        <button type="button" className="link-button" onClick={onClose}>
          Dismiss
        </button>
      )}
    </div>
  );
}
