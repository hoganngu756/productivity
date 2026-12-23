import { useCallback, useEffect, useState } from 'react';

export const LIST_HREF = '#/leetcode';
export const problemHref = (id: string) => `${LIST_HREF}/${encodeURIComponent(id)}`;

/** The problem in the address, null for the list, or undefined when another part of the app is showing. */
function problemInAddress(): string | null | undefined {
  const match = window.location.hash.match(/^#\/leetcode(?:\/([^/]*))?\/?$/);
  if (!match) return undefined;
  try {
    return match[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

/** Which problem is open lives in the address, so Back, reload and bookmarks work. Null is the list. */
export function useOpenProblem() {
  const [openId, setOpenId] = useState(() => problemInAddress() ?? null);
  useEffect(() => {
    const onChange = () => {
      const next = problemInAddress();
      // Keep the problem open while the timer is showing.
      if (next !== undefined) setOpenId(next);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const goTo = useCallback((id: string | null) => {
    window.location.hash = id === null ? LIST_HREF : problemHref(id);
    setOpenId(id);
  }, []);
  return [openId, goTo] as const;
}
