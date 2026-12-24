import { useState } from 'react';

/** A message for one screen; it is gone once you leave that screen. */
export function useNotice(screen: string | null) {
  const [notice, setNotice] = useState<{ text: string; screen: string | null } | null>(null);
  if (notice && notice.screen !== screen) setNotice(null);
  return [notice?.text ?? '', (text: string, on: string | null = null) => setNotice({ text, screen: on })] as const;
}
