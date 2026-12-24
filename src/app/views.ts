import { useEffect, useState } from 'react';

export type View = 'timer' | 'leetcode' | 'notes';
export const VIEWS: readonly View[] = ['timer', 'leetcode', 'notes'];
export const VIEW_LABELS: Record<View, string> = { timer: 'Timer', leetcode: 'LeetCode', notes: 'Notes' };

/** "#/leetcode" and "#/leetcode/anything" → "leetcode". Anything unknown shows the timer. */
export function viewFromHash(hash: string): View {
  const name = hash.replace(/^#\/?/, '').split('/')[0];
  return VIEWS.includes(name as View) ? (name as View) : 'timer';
}

const START: Record<View, string> = { timer: '#/timer', leetcode: '#/leetcode', notes: '#/notes' };

/**
 * The current view lives in the URL hash, so it survives reloads and can be bookmarked. `links` go back to
 * where you were in the other view, e.g. the open problem, and to the start of the current one.
 */
export function useView(): { view: View; links: Record<View, string> } {
  const [hash, setHash] = useState(() => window.location.hash);
  const view = viewFromHash(hash);
  const [visited, setVisited] = useState(START);
  if (visited[view] !== hash && hash.startsWith(START[view])) {
    setVisited({ ...visited, [view]: hash });
  }
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return { view, links: { ...visited, [view]: START[view] } };
}
