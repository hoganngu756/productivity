export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export const STATUSES = ['todo', 'attempted', 'solved', 'review'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  todo: 'To do',
  attempted: 'Attempted',
  solved: 'Solved',
  review: 'Needs review',
};

export const LANGUAGES = ['python', 'java', 'cpp', 'javascript', 'typescript'] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_LABELS: Record<Language, string> = {
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
};
export const DEFAULT_LANGUAGE: Language = 'python';

/** One way to solve a problem. */
export interface Solution {
  id: string;
  name: string;
  /** Complexity as typed, e.g. "O(n log n)". */
  time: string;
  space: string;
  /** The idea behind it, in a line or two. */
  approach: string;
  code: string;
  /** Decides the syntax highlighting. */
  language: Language;
}

export interface Problem {
  id: string;
  /** LeetCode's problem number, if known. */
  number: number | null;
  title: string;
  url: string;
  difficulty: Difficulty;
  status: Status;
  tags: string[];
  /** Free-form notes on the whole problem: insights, mistakes. */
  notes: string;
  /** In tab order. Never empty. */
  solutions: Solution[];
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

export type ProblemPatch = Partial<Omit<Problem, 'id' | 'createdAt' | 'updatedAt'>>;

const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty);
const isLanguage = (v: unknown): v is Language => LANGUAGES.includes(v as Language);
export const sanitizeLanguage = (v: unknown): Language => (isLanguage(v) ? v : DEFAULT_LANGUAGE);
const isStatus = (v: unknown): v is Status => STATUSES.includes(v as Status);

/** Words LeetCode leaves lowercase in titles (except as the first word). */
const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with']);
const ROMAN = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/;

/** "best-time-to-buy-and-sell-stock-ii" → "Best Time to Buy and Sell Stock II". */
export function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word, i) => {
      if (ROMAN.test(word)) return word.toUpperCase();
      if (i > 0 && SMALL_WORDS.has(word)) return word;
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export interface ParsedInput {
  title: string;
  url: string;
  number: number | null;
}

/**
 * Turns what you paste into the "add" box into problem fields. Accepts:
 * - a LeetCode URL (any page of the problem): https://leetcode.com/problems/two-sum/description/
 * - "1. Two Sum" as LeetCode shows it
 * - any plain title
 */
export function parseProblemInput(input: string): ParsedInput | null {
  const text = input.trim();
  if (!text) return null;

  const urlMatch = text.match(/leetcode\.(?:com|cn)\/problems\/([a-z0-9-]+)/i);
  if (urlMatch) {
    const slug = urlMatch[1].toLowerCase();
    return { title: titleFromSlug(slug), url: `https://leetcode.com/problems/${slug}/`, number: null };
  }

  const numbered = text.match(/^(\d+)\.\s*(.+)$/);
  if (numbered) return { title: numbered[2].trim(), url: '', number: Number(numbered[1]) };

  return { title: text, url: '', number: null };
}

/**
 * Cleans up a typed link: adds https:// when there's no scheme. Empty stays empty; anything that isn't a
 * web address (plain words, javascript:, mailto:) gives null.
 */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return '';
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
    return isWeb && url.hostname.includes('.') && !url.username ? url.href : null;
  } catch {
    return null;
  }
}

const slugOf = (url: string) => url.match(/leetcode\.(?:com|cn)\/problems\/([a-z0-9-]+)/i)?.[1].toLowerCase();

/** The problem already tracked under the same LeetCode link or number, if any. Titles alone may repeat. */
export function findExisting(problems: readonly Problem[], fields: ParsedInput): Problem | undefined {
  const slug = slugOf(fields.url);
  return problems.find(
    (p) => (slug != null && slugOf(p.url) === slug) || (fields.number != null && p.number === fields.number),
  );
}

/** What to call a problem in the UI, even when its title has been cleared. */
export const displayTitle = (problem: Problem) => problem.title.trim() || 'Untitled';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Names suggested for new solutions, in order. */
const SOLUTION_NAMES = ['Brute force', 'Better', 'Optimal'];

export function nextSolutionName(solutions: readonly Solution[]): string {
  const used = new Set(solutions.map((s) => s.name.trim().toLowerCase()));
  const numbered = Array.from({ length: solutions.length + 1 }, (_, i) => `Solution ${solutions.length + 1 + i}`);
  return [...SOLUTION_NAMES, ...numbered].find((name) => !used.has(name.toLowerCase()))!;
}

/** The same solutions with the one at `from` moved to position `to`. */
export function moveSolution(solutions: readonly Solution[], from: number, to: number): Solution[] {
  const moved = [...solutions];
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** What to call a solution in the UI, even when its name has been cleared. */
export const solutionName = (solution: Solution) => solution.name.trim() || 'Untitled';

export function createSolution(name: string, language: Language, code = ''): Solution {
  return { id: newId(), name, time: '', space: '', approach: '', code, language };
}

export function createProblem(fields: ParsedInput, now = Date.now(), language = DEFAULT_LANGUAGE): Problem {
  return {
    id: newId(),
    number: fields.number,
    title: fields.title,
    url: fields.url,
    difficulty: 'medium',
    status: 'todo',
    tags: [],
    notes: '',
    solutions: [createSolution(SOLUTION_NAMES[0], language)],
    createdAt: now,
    updatedAt: now,
  };
}

export function applyPatch(problem: Problem, patch: ProblemPatch, now = Date.now()): Problem {
  return { ...problem, ...patch, updatedAt: now };
}

/** "Two pointers, DP ,, dp" → ["two pointers", "dp"]: lowercase, trimmed, no duplicates. */
export function parseTags(text: string): string[] {
  const tags = text
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)];
}

const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** Problems saved before there were several solutions have one `solution` string and its `language`. */
function sanitizeSolutions(p: { solutions?: unknown; solution?: unknown; language?: unknown }): Solution[] {
  const saved = (Array.isArray(p.solutions) ? p.solutions : [])
    .filter((s): s is Partial<Solution> => typeof s === 'object' && s !== null)
    .map((s) => ({
      id: text(s.id) || newId(),
      name: text(s.name),
      time: text(s.time),
      space: text(s.space),
      approach: text(s.approach),
      code: text(s.code),
      language: sanitizeLanguage(s.language),
    }));
  if (saved.length > 0) return saved;

  const code = text(p.solution);
  return [createSolution(code.trim() ? 'Solution' : SOLUTION_NAMES[0], sanitizeLanguage(p.language), code)];
}

/** Drops anything in storage that isn't a well-formed problem, and fills fields added in later versions. */
export function sanitizeProblems(raw: unknown): Problem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value): Problem[] => {
    const p = value as Partial<Problem>;
    if (!p || typeof p.id !== 'string' || typeof p.title !== 'string') return [];
    const createdAt = typeof p.createdAt === 'number' ? p.createdAt : 0;
    return [
      {
        id: p.id,
        number: typeof p.number === 'number' && Number.isFinite(p.number) ? p.number : null,
        title: p.title,
        url: typeof p.url === 'string' ? p.url : '',
        difficulty: isDifficulty(p.difficulty) ? p.difficulty : 'medium',
        status: isStatus(p.status) ? p.status : 'todo',
        tags: Array.isArray(p.tags) ? p.tags.filter((t): t is string => typeof t === 'string') : [],
        notes: typeof p.notes === 'string' ? p.notes : '',
        solutions: sanitizeSolutions(p),
        createdAt,
        updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : createdAt,
      },
    ];
  });
}

export interface ProblemFilter {
  query: string;
  difficulty: Difficulty | 'all';
  status: Status | 'all';
}

export const EMPTY_FILTER: ProblemFilter = { query: '', difficulty: 'all', status: 'all' };

export const SORT_ORDERS = ['number', 'recent'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];
export const SORT_LABELS: Record<SortOrder, string> = { number: 'Number', recent: 'Last edited' };

/** Search matches title, number, tags, notes and each solution's approach. */
export function filterProblems(problems: readonly Problem[], filter: ProblemFilter): Problem[] {
  const q = filter.query.trim().toLowerCase();
  return problems
    .filter((p) => filter.difficulty === 'all' || p.difficulty === filter.difficulty)
    .filter((p) => filter.status === 'all' || p.status === filter.status)
    .filter(
      (p) =>
        !q ||
        p.title.toLowerCase().includes(q) ||
        String(p.number ?? '') === q ||
        p.tags.some((t) => t.includes(q)) ||
        p.notes.toLowerCase().includes(q) ||
        p.solutions.some((s) => s.approach.toLowerCase().includes(q)),
    );
}

/**
 * "number": lowest number first; problems without one go last, by title.
 * "recent": most recently edited first, ranked by `editedAt` (id → epoch ms) when given, so the caller can
 * pass edit times from an earlier moment and keep the problem being typed in from jumping to the top.
 */
export function sortProblems(problems: readonly Problem[], order: SortOrder, editedAt?: ReadonlyMap<string, number>): Problem[] {
  const byTitle = (a: Problem, b: Problem) => a.title.localeCompare(b.title);
  if (order === 'number') {
    return [...problems].sort((a, b) => {
      if (a.number != null && b.number != null) return a.number - b.number || byTitle(a, b);
      if (a.number != null) return -1;
      if (b.number != null) return 1;
      return byTitle(a, b);
    });
  }
  const time = (p: Problem) => editedAt?.get(p.id) ?? p.updatedAt;
  return [...problems].sort((a, b) => time(b) - time(a));
}

export function countSolved(problems: readonly Problem[]): Record<Difficulty, number> & { total: number } {
  const counts = { easy: 0, medium: 0, hard: 0, total: 0 };
  for (const p of problems) {
    if (p.status !== 'solved') continue;
    counts[p.difficulty] += 1;
    counts.total += 1;
  }
  return counts;
}
