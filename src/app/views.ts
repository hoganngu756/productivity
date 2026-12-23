import { useEffect, useState } from 'react';

export type View = 'timer' | 'leetcode';
export const VIEWS: readonly View[] = ['timer', 'leetcode'];
export const VIEW_LABELS: Record<View, string> = { timer: 'Timer', leetcode: 'LeetCode' };

/** "#/leetcode" → "leetcode". Anything unknown shows the timer. */
export function viewFromHash(hash: string): View {
  const name = hash.replace(/^#\/?/, '');
  return VIEWS.includes(name as View) ? (name as View) : 'timer';
}

/** The current view lives in the URL hash, so it survives reloads and can be bookmarked. */
export function useView(): View {
  const [view, setView] = useState(() => viewFromHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setView(viewFromHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return view;
}
