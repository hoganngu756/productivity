import { PHASE_LABELS, type SessionEnd } from '../features/timer';

interface Props {
  /** Null while there is nothing to say. */
  end: SessionEnd | null;
  onStart: () => void;
  onClose: () => void;
}

/** Says in the other views that the timer went off. It stays, as you may have been away. */
export function SessionEndNotice({ end, onStart, onClose }: Props) {
  const next = end && PHASE_LABELS[end.next].toLowerCase();
  const over = end && (end.phase === 'focus' ? 'focus session' : PHASE_LABELS[end.phase].toLowerCase());
  const aNext = end?.next === 'focus' ? 'a focus session' : `a ${next}`;
  return (
    <div className="notice session-end" data-open={end !== null || undefined}>
      {/* Stays in the page while empty, so screen readers announce what appears in it. */}
      <p aria-live="polite">{end && `Your ${over} is over. ${end.started ? `Now it’s ${aNext}.` : `Next is ${aNext}.`}`}</p>
      {end && !end.started && (
        <button type="button" className="link-button" onClick={onStart}>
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
