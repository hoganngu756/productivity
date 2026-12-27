import { NEETCODE_LIST } from './neetcode250';
import { PATTERNS, type Pattern } from './pattern';
import type { Difficulty, Problem } from './problem';

export interface KnownProblem {
  number: number;
  /** Its name in LeetCode's links. */
  slug: string;
  title: string;
  difficulty: Difficulty;
  pattern: Pattern;
}

const DIFFICULTY = { E: 'easy', M: 'medium', H: 'hard' } as const;

export const NEETCODE_250: readonly KnownProblem[] = PATTERNS.flatMap((pattern) =>
  NEETCODE_LIST[pattern].map(([number, slug, title, d]) => ({ number, slug, title, difficulty: DIFFICULTY[d], pattern })),
);

export const problemUrl = (slug: string) => `https://leetcode.com/problems/${slug}/`;
export const slugOf = (url: string) => url.match(/leetcode\.(?:com|cn)\/problems\/([a-z0-9-]+)/i)?.[1].toLowerCase();

/** "Pow(x, n)" → "powxn". */
const plain = (title: string) => title.toLowerCase().replace(/[^a-z0-9]/g, '');

const bySlug = new Map(NEETCODE_250.map((p) => [p.slug, p]));
const byNumber = new Map(NEETCODE_250.map((p) => [p.number, p]));
const byTitle = new Map(NEETCODE_250.map((p) => [plain(p.title), p]));

/** The problem of the NeetCode 250 that is meant. A LeetCode link decides, or else the number, or else the whole title. */
export function knownProblem({ url, number, title }: Pick<Problem, 'url' | 'number' | 'title'>): KnownProblem | undefined {
  const slug = slugOf(url);
  if (slug != null) return bySlug.get(slug);
  return number != null ? byNumber.get(number) : byTitle.get(plain(title));
}

export type Filled = Partial<Pick<Problem, 'number' | 'url' | 'difficulty' | 'pattern'>>;

/** What the NeetCode 250 can add to a problem, or null. Medium counts as not chosen: it is what new problems start as. */
export function fillFromNeetCode(problem: Problem): Filled | null {
  const known = knownProblem(problem);
  if (!known) return null;
  const filled: Filled = {
    ...(problem.number == null && { number: known.number }),
    ...(!problem.url.trim() && { url: problemUrl(known.slug) }),
    ...(problem.difficulty === 'medium' && known.difficulty !== 'medium' && { difficulty: known.difficulty }),
    ...(problem.pattern == null && { pattern: known.pattern }),
  };
  return Object.keys(filled).length > 0 ? filled : null;
}
