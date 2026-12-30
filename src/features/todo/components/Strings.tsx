import { useState, type MutableRefObject } from 'react';
import type { Spot } from '../logic/todo';

/** Moves the strings along with the mouse, without the notes having to be drawn again. */
export interface StringsHandle {
  /** The pin of a note that is being moved or resized. Null when that is over. */
  follow(id: string, pin: Spot | null): void;
  /** A string that is being drawn, to a note or to the mouse. */
  draw(line: { from: string; to: string | Spot } | null): void;
}
interface Props {
  links: [from: string, to: string][];
  /** By the id of the note. */
  pins: ReadonlyMap<string, Spot>;
  /** The note whose strings go over the others. */
  front: string | null;
  handle: MutableRefObject<StringsHandle | null>;
  onRemove: (from: string, to: string) => void;
}

/** It hangs a little, and more when it's longer. */
function curve(a: Spot, b: Spot) {
  const sag = Math.min(40, Math.hypot(a.left - b.left, a.top - b.top) * 0.08);
  const [left, top] = [(a.left + b.left) / 2, (a.top + b.top) / 2];
  return { path: `M${a.left} ${a.top}Q${left} ${top + 2 * sag} ${b.left} ${b.top}`, middle: { left, top: top + sag } };
}

/** How far apart the places on a string are where it's checked for notes over it. */
const STEP = 6;

/** The middle of the part of a string that the mouse is on, from where it goes behind one note to where it goes behind the next. */
function middleInView(line: SVGPathElement, mouse: { clientX: number; clientY: number }): Spot | null {
  const toScreen = line.getScreenCTM?.();
  if (!toScreen) return null;
  const length = line.getTotalLength();
  const places = Array.from({ length: Math.floor(length / STEP) + 1 }, (_, i) => {
    const { x, y } = line.getPointAtLength(i * STEP);
    const [clientX, clientY] = [x * toScreen.a + toScreen.e, y * toScreen.d + toScreen.f];
    const top = document.elementFromPoint(clientX, clientY);
    const inView = Boolean(top?.closest('.board')) && !top!.closest('[data-id]');
    return { left: x, top: y, inView, away: Math.hypot(clientX - mouse.clientX, clientY - mouse.clientY) };
  });
  const nearest = places.reduce((best, place, i) => (place.inView && (best < 0 || place.away < places[best].away) ? i : best), -1);
  if (nearest < 0) return null;
  let [first, last] = [nearest, nearest];
  while (places[first - 1]?.inView) first--;
  while (places[last + 1]?.inView) last++;
  const { left, top } = places[Math.round((first + last) / 2)];
  return { left, top };
}

/** Red string from pin to pin, behind the notes, so that it never covers what they say, except for those of the note you point at. For screen readers, the notes themselves say what they're connected to. */
export function Strings({ links, pins, front, handle, onRemove }: Props) {
  const [moved, setMoved] = useState<{ id: string; pin: Spot } | null>(null);
  const [drawn, setDrawn] = useState<{ from: string; to: string | Spot } | null>(null);
  /** Where the × is on the string you point at. */
  const [cut, setCut] = useState<{ key: string; at: Spot | null } | null>(null);
  handle.current = { follow: (id, pin) => setMoved(pin && { id, pin }), draw: setDrawn };
  const pinOf = (id: string) => (moved?.id === id ? moved.pin : pins.get(id));
  const end = drawn && (typeof drawn.to === 'string' ? pinOf(drawn.to) : drawn.to);
  const start = drawn && pinOf(drawn.from);
  const inFront = links.flatMap(([from, to]) => {
    const [a, b] = [pinOf(from), pinOf(to)];
    return (from === front || to === front) && a && b ? [{ key: `${from} ${to}`, path: curve(a, b).path }] : [];
  });
  return (
    <>
      <li className="strings" aria-hidden="true">
        <svg>
          {links.map(([from, to]) => {
            const [a, b] = [pinOf(from), pinOf(to)];
            if (!a || !b) return null;
            const { path, middle } = curve(a, b);
            const key = `${from} ${to}`;
            const at = (cut?.key === key && cut.at) || middle;
            return (
              <g key={key} className="string" onMouseEnter={(e) => setCut({ key, at: middleInView(e.currentTarget.querySelector('path')!, e) })}>
                <path className="string__reach" d={path} />
                <path className="string__line" d={path} />
                <g
                  className="string__remove"
                  transform={`translate(${at.left} ${at.top})`}
                  // Keeps the focus where it is, such as in a note you're writing.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onRemove(from, to)}
                >
                  <title>Remove the string</title>
                  <circle r="12" />
                  <path d="m-4-4 8 8m0-8-8 8" />
                </g>
              </g>
            );
          })}
        </svg>
      </li>
      {inFront.length > 0 && (
        <li className="strings strings--front" aria-hidden="true">
          <svg>
            {inFront.map(({ key, path }) => (
              <path key={key} className="string__line" d={path} />
            ))}
          </svg>
        </li>
      )}
      {start && end && (
        <li className="strings strings--drawn" aria-hidden="true">
          <svg>
            <path className="string__line" d={curve(start, end).path} />
          </svg>
        </li>
      )}
    </>
  );
}
