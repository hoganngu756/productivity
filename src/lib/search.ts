/** Something the search box can open. */
export interface SearchEntry {
  key: string;
  title: string;
  kind: 'Note' | 'Problem' | 'Topic';
  /** What it's in, e.g. a note's topic. Shown, not searched. */
  where?: string;
  href: string;
  /** Everything in it that can be searched, besides the title. */
  texts: string[];
  /** Epoch ms. */
  updatedAt: number;
}

export interface SearchResult {
  entry: SearchEntry;
  /** The line that matched. Null when the title says it all. */
  snippet: string | null;
}

const MAX_RESULTS = 20;
const MAX_RECENT = 8;
/** Characters of a snippet before the match, and in all. */
const BEFORE = 40;
const LENGTH = 160;

export const searchWords = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

/** Best match first: a problem's exact number, then the start of a title, any title, and last the text. */
function rank(title: string, query: string, words: string[]): number {
  if (title.startsWith(`${query}.`)) return 0;
  if (title.startsWith(query) || title.replace(/^\d+\. /, '').startsWith(query)) return 1;
  if (words.every((word) => title.includes(word))) return 2;
  return words.some((word) => title.includes(word)) ? 3 : 4;
}

/** The line with the most of `words`, cut to fit around the first of them. */
function snippetOf(texts: string[], words: string[]): string | null {
  let best = '';
  let most = 0;
  for (const line of texts.flatMap((text) => text.split('\n'))) {
    const lower = line.toLowerCase();
    const found = words.filter((word) => lower.includes(word)).length;
    if (found > most) [best, most] = [line.trim(), found];
  }
  if (!best) return null;
  const lower = best.toLowerCase();
  const at = Math.min(...words.map((word) => lower.indexOf(word)).filter((i) => i >= 0));
  const start = at > BEFORE ? at - BEFORE : 0;
  const end = start + LENGTH;
  return `${start > 0 ? '…' : ''}${best.slice(start, end)}${end < best.length ? '…' : ''}`;
}

/** Entries with every word of `query`, wherever in them it is. */
export function search(entries: readonly SearchEntry[], query: string): SearchResult[] {
  const words = searchWords(query);
  if (words.length === 0) return [];
  const phrase = words.join(' ');
  return entries
    .flatMap((entry) => {
      const title = entry.title.toLowerCase();
      const texts = entry.texts.map((text) => text.toLowerCase());
      const inText = words.filter((word) => !title.includes(word));
      if (!inText.every((word) => texts.some((text) => text.includes(word)))) return [];
      return [{ entry, inText, rank: rank(title, phrase, words) }];
    })
    .sort((a, b) => a.rank - b.rank || b.entry.updatedAt - a.entry.updatedAt)
    .slice(0, MAX_RESULTS)
    .map(({ entry, inText }) => ({ entry, snippet: inText.length > 0 ? snippetOf(entry.texts, inText) : null }));
}

/** The notes and problems edited last. */
export const recent = (entries: readonly SearchEntry[]): SearchResult[] =>
  entries
    .filter((entry) => entry.kind !== 'Topic')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_RECENT)
    .map((entry) => ({ entry, snippet: null }));
