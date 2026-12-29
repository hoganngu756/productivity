import type { Jump } from './jump';

export interface SearchText {
  text: string;
  /** Where it is, to jump to; see `Jump`. Without it, the page just opens. */
  place?: string;
}

/** Something the search box can open. */
export interface SearchEntry {
  key: string;
  title: string;
  kind: 'Note' | 'Problem' | 'Topic' | 'Task' | 'Event';
  /** What it's in, e.g. a note's topic. Shown, not searched. */
  where?: string;
  href: string;
  /** Everything in it that can be searched, besides the title. */
  texts: SearchText[];
  /** Epoch ms. */
  updatedAt: number;
}

export interface SearchResult {
  entry: SearchEntry;
  /** The line that matched. Null when the title says it all. */
  snippet: string | null;
  /** To that line. Null when there is nothing to jump to. */
  jump: Jump | null;
}

const NO_MATCH = { snippet: null, jump: null };
const MAX_RESULTS = 20;
const MAX_RECENT = 8;
/** Characters of a snippet before the match, and in all. */
const BEFORE = 40;
const LENGTH = 160;

export const searchWords = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Whether every word is somewhere in `texts`, in any order. */
export function hasWords(texts: readonly string[], words: readonly string[]) {
  const lower = texts.map((text) => text.toLowerCase());
  return words.every((word) => lower.some((text) => text.includes(word)));
}

/** Best match first: a problem's exact number, then the start of a title, any title, and last the text. */
function rank(title: string, query: string, words: string[]): number {
  if (title.startsWith(`${query}.`)) return 0;
  if (title.startsWith(query) || title.replace(/^\d+\. /, '').startsWith(query)) return 1;
  if (words.every((word) => title.includes(word))) return 2;
  return words.some((word) => title.includes(word)) ? 3 : 4;
}

/** Which line has the most of `words`, the first one if several do. -1 when none has any. */
export function bestLine(lines: readonly string[], words: readonly string[]): number {
  let best = -1;
  let most = 0;
  lines.forEach((line, i) => {
    const lower = line.toLowerCase();
    const found = words.filter((word) => lower.includes(word)).length;
    if (found > most) [best, most] = [i, found];
  });
  return best;
}

/** The line with the most of `words`, cut to fit around the first of them, and the way there. */
export function matchIn(texts: SearchText[], words: string[]): Omit<SearchResult, 'entry'> {
  const lines = texts.flatMap(({ text, place }) => text.split('\n').map((line) => ({ line: line.trim(), place })));
  const match = lines[bestLine(lines.map(({ line }) => line), words)];
  if (!match) return NO_MATCH;
  const { line: best, place } = match;
  const lower = best.toLowerCase();
  const at = Math.min(...words.map((word) => lower.indexOf(word)).filter((i) => i >= 0));
  const start = at > BEFORE ? at - BEFORE : 0;
  const end = start + LENGTH;
  return {
    snippet: `${start > 0 ? '…' : ''}${best.slice(start, end)}${end < best.length ? '…' : ''}`,
    jump: place ? { place, words } : null,
  };
}

/** Entries with every word of `query`, wherever in them it is. */
export function search(entries: readonly SearchEntry[], query: string): SearchResult[] {
  const words = searchWords(query);
  if (words.length === 0) return [];
  const phrase = words.join(' ');
  return entries
    .flatMap((entry) => {
      const title = entry.title.toLowerCase();
      const inText = words.filter((word) => !title.includes(word));
      if (!hasWords(entry.texts.map(({ text }) => text), inText)) return [];
      return [{ entry, inText, rank: rank(title, phrase, words) }];
    })
    .sort((a, b) => a.rank - b.rank || b.entry.updatedAt - a.entry.updatedAt)
    .slice(0, MAX_RESULTS)
    .map(({ entry, inText }) => ({ entry, ...(inText.length > 0 ? matchIn(entry.texts, inText) : NO_MATCH) }));
}

/** The notes and problems edited last. */
export const recent = (entries: readonly SearchEntry[]): SearchResult[] =>
  entries
    .filter((entry) => !['Topic', 'Task', 'Event'].includes(entry.kind))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENT)
    .map((entry) => ({ entry, ...NO_MATCH }));
