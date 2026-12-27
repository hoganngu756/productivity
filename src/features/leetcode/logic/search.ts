import { pageHref, pageKey } from '../../../lib/pages';
import type { SearchEntry } from '../../../lib/search';
import { PATTERN_LABELS } from './pattern';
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
      { text: [problem.pattern ? PATTERN_LABELS[problem.pattern] : '', ...problem.tags].filter(Boolean).join(', ') },
      { text: problem.notes, place: pageKey(pages[i]) },
      ...problem.solutions.flatMap((s) => [
        { text: s.approach && `${s.name}: ${s.approach}`, place: `${pageKey(pages[i])}/${s.id}/approach` },
        { text: s.code, place: `${pageKey(pages[i])}/${s.id}/code` },
      ]),
    ],
    updatedAt: problem.updatedAt,
  }));
}
