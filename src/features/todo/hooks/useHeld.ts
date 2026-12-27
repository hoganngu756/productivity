import { useEffect, useRef, useState } from 'react';

/** How long a finished task stays where it was, to see it checked or take that back, and then takes to go. In ms. */
const HOLD = 700;
const LEAVE = 250;

/**
 * Finished tasks that still show where they were. They go together once you've stopped checking for a moment, so the
 * list doesn't move under the mouse. `onLeave` is called right before.
 */
export function useHeld(onLeave: (ids: string[]) => void) {
  const [held, setHeld] = useState<{ ids: string[]; leaving: boolean }>({ ids: [], leaving: false });
  const timer = useRef(0);
  const latest = useRef(onLeave);
  latest.current = onLeave;
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const hold = (id: string) => {
    window.clearTimeout(timer.current);
    const ids = [...held.ids.filter((other) => other !== id), id];
    setHeld({ ids, leaving: false });
    timer.current = window.setTimeout(() => {
      setHeld({ ids, leaving: true });
      timer.current = window.setTimeout(() => {
        latest.current(ids);
        setHeld({ ids: [], leaving: false });
      }, LEAVE);
    }, HOLD);
  };
  return { ...held, hold };
}
