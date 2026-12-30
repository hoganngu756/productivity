import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

const KEY = 'board-places';

function stored(): Record<string, number> {
  try {
    return (JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, number> | null) ?? {};
  } catch {
    return {};
  }
}
function store(id: string, middle: number) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...stored(), [id]: middle }));
  } catch {
    // Only costs the place after a reload.
  }
}

interface Options {
  /** Which board it is. */
  id: string;
  /** The board, in a frame that is as wide as the window. */
  board: RefObject<HTMLElement | null>;
  zoom: number;
  /** It has its size, and is in view. */
  ready: boolean;
  /** Something else says where to go, such as a search. */
  busy: boolean;
}

/** Keeps the same part of a wide board in the middle of the window when you zoom, and when you come back to it. */
export function useSideways({ id, board, zoom, ready, busy }: Options) {
  /** The middle of what you look at, in pixels of the board, and how far the page is scrolled for that, or as near to it as it goes. */
  const place = useRef<{ middle: number; scroll: number } | null>(null);
  const latest = useRef({ zoom, ready });

  /** The middle of the window, from the left of the board. */
  const middleOfWindow = () => window.innerWidth / 2 - (board.current!.parentElement!.getBoundingClientRect().left + window.scrollX);
  const goTo = (middle: number, scale: number) => {
    window.scrollTo({ left: middle * scale - middleOfWindow(), behavior: 'instant' });
    place.current = { middle, scroll: window.scrollX };
  };

  useLayoutEffect(() => {
    const before = latest.current.zoom;
    latest.current = { zoom, ready };
    if (!ready || before === zoom) return;
    goTo(place.current?.middle ?? middleOfWindow() / before, zoom);
  }, [zoom, ready]);

  useLayoutEffect(() => {
    if (!ready || busy) return;
    const middle = stored()[id];
    if (middle !== undefined) goTo(middle, latest.current.zoom);
    // Only when it comes into view.
  }, [ready, id]);

  useEffect(() => {
    const onScroll = () => {
      // Hidden, there is nothing to scroll.
      if (!latest.current.ready || board.current!.parentElement!.clientWidth === 0) return;
      if (Math.abs(window.scrollX - (place.current?.scroll ?? 0)) <= 1) return;
      place.current = { middle: (window.scrollX + middleOfWindow()) / latest.current.zoom, scroll: window.scrollX };
      store(id, place.current.middle);
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, [id]);
}
