import { useEffect, useRef, useState } from 'react';
import { PHASE_LABELS, type Phase } from '../logic/phases';
import { DURATION_LIMITS } from '../logic/settings';
import { formatClock } from '../logic/title';

const { min, max } = DURATION_LIMITS;
/** Null for what isn't allowed. */
const parse = (text: string) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
};

interface Props {
  phase: Phase;
  status: 'idle' | 'running' | 'paused';
  remainingMs: number;
  /** How long this phase takes. */
  minutes: number;
  onLength: (minutes: number) => void;
}

/** The time that is left. Before you start, click it to change how long the phase takes. */
export function Clock({ phase, status, remainingMs, minutes, onLength }: Props) {
  const [editing, setEditing] = useState<Phase | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const isEditing = editing === phase && status === 'idle';
  if (editing && !isEditing) setEditing(null);
  /** After Enter or Escape. After a click elsewhere, the focus is there. */
  const comesBack = useRef(false);
  useEffect(() => {
    if (isEditing || !comesBack.current) return;
    comesBack.current = false;
    root.current!.querySelector('button')?.focus({ preventScroll: true });
  }, [isEditing]);
  const close = (length: number | null, back: boolean) => {
    comesBack.current = back;
    setEditing(null);
    if (length !== null && length !== minutes) onLength(length);
  };

  return (
    <div ref={root} className="timer__clock" role={isEditing ? undefined : 'timer'} aria-live="off" data-paused={status === 'paused' || undefined} data-testid="clock">
      {isEditing ? (
        <LengthField phase={phase} minutes={minutes} onClose={close} />
      ) : status === 'idle' ? (
        <button
          type="button"
          aria-label={`Change the length of ${PHASE_LABELS[phase]}, now ${minutes} minute${minutes === 1 ? '' : 's'}`}
          title="Change the length"
          onClick={() => setEditing(phase)}
        >
          {formatClock(remainingMs)}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
          </svg>
        </button>
      ) : (
        formatClock(remainingMs)
      )}
    </div>
  );
}

function LengthField({ phase, minutes, onClose }: { phase: Phase; minutes: number; onClose: (length: number | null, back: boolean) => void }) {
  const [draft, setDraft] = useState(String(minutes));
  const [tried, setTried] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current!.focus({ preventScroll: true });
    field.current!.select();
  }, []);
  const wrong = tried && parse(draft) === null;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (parse(draft) === null) setTried(true);
        else onClose(parse(draft), true);
      }}
    >
      <input
        ref={field}
        type="text"
        inputMode="numeric"
        maxLength={3}
        autoComplete="off"
        aria-label={`Length of ${PHASE_LABELS[phase]} in minutes`}
        aria-invalid={wrong || undefined}
        aria-describedby="timer-length-error"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => onClose(parse(draft), false)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          onClose(null, true);
        }}
      />
      <span aria-hidden="true">min</span>
      <p id="timer-length-error" className="field__error" aria-live="polite">
        {wrong && `Use a whole number from ${min} to ${max}.`}
      </p>
    </form>
  );
}
