import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { storage } from '../../../lib/storage';
import { useMedia } from '../../../lib/useMedia';
import { PHASE_LABELS, type Phase } from '../logic/phases';
import { formatClock } from '../logic/title';

/** How far it is from the right and the bottom of the window, in px. */
interface Place {
  right: number;
  bottom: number;
}

const KEY = 'timer.place';
const START: Place = { right: 16, bottom: 16 };
/** The least space to the edges of the window. */
const EDGE = 8;
/** Moving less than this is a click. */
const DRAG_AFTER = 4;

const isPlace = (value: unknown): value is Place => {
  const place = value as Place | null | undefined;
  return Number.isFinite(place?.right) && Number.isFinite(place?.bottom);
};
const clamp = (n: number, max: number) => Math.round(Math.max(EDGE, Math.min(n, max - EDGE)));

interface Props {
  phase: Phase;
  running: boolean;
  remainingMs: number;
  onToggle: () => void;
  onHide: () => void;
}

/** The timer in a small window over the other views. Drag it out of the way of what you're doing.
    On a phone it's a strip along the bottom, which the page leaves room for. */
export function MiniTimer({ phase, running, remainingMs, onToggle, onHide }: Props) {
  const [place, setPlace] = useState(START);
  const strip = useMedia('(max-width: 640px)');
  useEffect(() => {
    void storage.get<unknown>(KEY).then((stored) => {
      if (isPlace(stored)) setPlace(stored);
    });
  }, []);

  /** Ends the drag that is going on. */
  const stopDrag = useRef(() => {});
  useEffect(() => () => stopDrag.current(), []);
  /** The click that comes with letting go isn't one on the time. */
  const dragged = useRef(false);

  const onPointerDown = (down: PointerEvent<HTMLElement>) => {
    dragged.current = false;
    if (strip || down.button !== 0 || (down.target as Element).closest('button')) return;
    const from = down.currentTarget.getBoundingClientRect();
    let to: Place | null = null;
    const move = (e: globalThis.PointerEvent) => {
      const [dx, dy] = [e.clientX - down.clientX, e.clientY - down.clientY];
      if (!to && Math.hypot(dx, dy) < DRAG_AFTER) return;
      dragged.current = true;
      const { clientWidth } = document.documentElement;
      to = {
        right: clamp(clientWidth - from.right - dx, clientWidth - from.width),
        bottom: clamp(window.innerHeight - from.bottom - dy, window.innerHeight - from.height),
      };
      setPlace(to);
    };
    const end = () => {
      stopDrag.current();
      if (to) void storage.set(KEY, to);
    };
    // On the window, as a quick movement is outside of the timer before it can follow.
    stopDrag.current();
    const listening = new AbortController();
    const { signal } = listening;
    stopDrag.current = () => listening.abort();
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
  };
  const onClickCapture = (e: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const label = PHASE_LABELS[phase];
  const action = running ? 'Pause timer' : 'Resume timer';
  // The timer's own view is hidden while this shows.
  return createPortal(
    <section
      className="mini-timer"
      aria-label="Small timer"
      data-phase={phase}
      data-paused={!running || undefined}
      style={{ '--right': `${place.right}px`, '--bottom': `${place.bottom}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      // Keeps the cursor in the text you were writing, and the browser from dragging the link.
      onMouseDown={(e) => e.preventDefault()}
      onClickCapture={onClickCapture}
    >
      <a className="mini-timer__open" href="#/timer" draggable={false} title="Open timer">
        <span className="visually-hidden">Open timer: </span>
        <span className="mini-timer__clock" role="timer" aria-live="off">
          {formatClock(remainingMs)}
        </span>
        <span className="mini-timer__phase">{running ? label : `${label}, paused`}</span>
      </a>
      <button type="button" className="mini-timer__button" onClick={onToggle} aria-label={action} title={action}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={running ? 'M8 5v14M16 5v14' : 'M7 5l11 7-11 7z'} />
        </svg>
      </button>
      <button
        type="button"
        className="mini-timer__button"
        onClick={onHide}
        aria-label="Hide small timer"
        title="Hide until the next session"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </section>,
    document.body,
  );
}
