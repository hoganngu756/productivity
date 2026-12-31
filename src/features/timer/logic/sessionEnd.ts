import { PHASE_LABELS, type Phase } from './phases';

export interface SessionEnd {
  phase: Phase;
  next: Phase;
  /** The next one started by itself. */
  started: boolean;
}

/** Says what is over and what comes next. */
export function endText({ phase, next, started }: SessionEnd): string {
  const name = (p: Phase) => (p === 'focus' ? 'focus session' : PHASE_LABELS[p].toLowerCase());
  return `Your ${name(phase)} is over. ${started ? 'Now it’s' : 'Next is'} a ${name(next)}.`;
}
