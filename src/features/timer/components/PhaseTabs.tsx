import { useRef, type KeyboardEvent } from 'react';
import { PHASES, PHASE_LABELS, type Phase } from '../logic/phases';

interface Props {
  current: Phase;
  onSelect: (phase: Phase) => void;
}

/** The arrow keys only go there. Switching takes Enter or Space, as it stops the session you're in. */
export function PhaseTabs({ current, onSelect }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent, at: number) => {
    const last = PHASES.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    root.current!.querySelectorAll('button')[to].focus();
  };
  return (
    <div ref={root} className="phase-tabs" role="tablist" aria-label="Timer phase">
      {PHASES.map((phase, i) => (
        <button
          key={phase}
          type="button"
          role="tab"
          aria-selected={phase === current}
          tabIndex={phase === current ? 0 : -1}
          onKeyDown={(e) => onKeyDown(e, i)}
          className="phase-tabs__tab"
          onClick={() => onSelect(phase)}
        >
          {PHASE_LABELS[phase]}
        </button>
      ))}
    </div>
  );
}
