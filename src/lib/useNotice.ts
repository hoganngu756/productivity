import { useState } from 'react';

export interface NoticeState {
  text: string;
  undo?: () => void;
}

/** A message for one screen; it is gone once you leave that screen. An empty text takes it away. */
export function useNotice(screen: string | null) {
  const [notice, setNotice] = useState<(NoticeState & { screen: string | null }) | null>(null);
  if (notice && notice.screen !== screen) setNotice(null);
  const show = (text: string, on: string | null = null, undo?: () => void) =>
    setNotice(text ? { text, undo, screen: on } : null);
  return [notice, show] as const;
}
