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

export interface Problem {
  id: string;
  /** LeetCode's problem number, if known. */
  number: number | null;
  title: string;
  url: string;
  difficulty: Difficulty;
  status: Status;
  tags: string[];
  /** Free-form notes: approach, insights, mistakes. */
  notes: string;
  /** Your code, kept separate from the notes. */
  solution: string;
  /** Epoch ms. */
  createdAt: number;
  updatedAt: number;
}

export type ProblemPatch = Partial<Omit<Problem, 'id' | 'createdAt' | 'updatedAt'>>;

const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty);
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

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createProblem(fields: ParsedInput, now = Date.now()): Problem {
  return {
    id: newId(),
    number: fields.number,
    title: fields.title,
    url: fields.url,
    difficulty: 'medium',
    status: 'todo',
    tags: [],
    notes: '',
    solution: '',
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
        solution: typeof p.solution === 'string' ? p.solution : '',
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

/** Search matches title, number, tags and notes. Most recently edited first. */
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
        p.notes.toLowerCase().includes(q),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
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
