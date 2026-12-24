import { pageHref, pageKey } from '../../../lib/pages';
import type { SearchEntry } from '../../../lib/search';
import { problemPages, type Problem } from './problem';

/** What the app-wide search can find in the LeetCode tracker. */
export function problemEntries(problems: readonly Problem[]): SearchEntry[] {
  const pages = problemPages(problems);
  return problems.map((problem, i) => ({
    key: pageKey(pages[i]),
    title: pages[i].title || 'Untitled',
    kind: 'Problem',
    href: pageHref(pages[i]),
    texts: [
      problem.tags.join(', '),
      problem.notes,
      ...problem.solutions.flatMap((s) => [s.approach && `${s.name}: ${s.approach}`, s.code]),
    ],
    updatedAt: problem.updatedAt,
  }));
}
