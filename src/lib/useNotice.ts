import { useEffect, useRef, useState } from 'react';

export interface NoticeState {
  text: string;
  undo?: () => void;
  /** It goes away by itself, as one with something to undo does. */
  brief?: boolean;
}

/** A message for one screen; it is gone once you leave that screen. An empty text takes it away. */
export function useNotice(screen: string | null) {
  const [notice, setNotice] = useState<(NoticeState & { screen: string | null }) | null>(null);
  if (notice && notice.screen !== screen) setNotice(null);
  /** What it can undo, also once the message has gone by itself. */
  const last = useRef<{ text: string; undo: () => void; screen: string | null } | null>(null);
  useEffect(() => {
    if (last.current && last.current.screen !== screen) last.current = null;
  }, [screen]);
  const show = (text: string, on: string | null = null, undo?: () => void, brief = false) => {
    if (text) last.current = undo ? { text, undo, screen: on } : null;
    const undoOnce = undo && (() => {
      last.current = null;
      undo();
    });
    setNotice(text ? { text, undo: undoOnce, brief, screen: on } : null);
  };
  /** Undoes the last thing a message here was about. False when there is nothing. */
  const undoLast = () => {
    const done = last.current;
    if (!done || done.screen !== screen) return false;
    show(`Undone: ${done.text}`, screen, undefined, true);
    done.undo();
    return true;
  };
  return [notice, show, undoLast] as const;
}
