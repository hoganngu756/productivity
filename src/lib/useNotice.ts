import { useState } from 'react';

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
  const show = (text: string, on: string | null = null, undo?: () => void, brief = false) =>
    setNotice(text ? { text, undo, brief, screen: on } : null);
  return [notice, show] as const;
}
