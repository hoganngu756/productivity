import { createListStore } from '../../../lib/listStore';
import type { StorageAdapter } from '../../../lib/storage';
import { sanitizeLanguage, sanitizeProblems, sanitizeSort, type Language, type Problem, type Sort } from '../logic/problem';

export interface LeetCodeData {
  problems: Problem[];
  /** The language picked last; new problems start with it. */
  language: Language;
  /** Whether the list is grouped by pattern. */
  grouped: boolean;
  /** The patterns whose problems are hidden in it, as the keys of their groups. */
  closed: string[];
  sort: Sort;
}

/** Saves resolve to false when the data could not be stored. */
export interface LeetCodeRepository {
  load(): Promise<LeetCodeData>;
  /** What is stored right now, or undefined when nothing readable is. */
  loadProblems(): Promise<Problem[] | undefined>;
  /** Calls back when another tab saves problems. Returns a function that stops it. */
  onProblemsChanged(listener: () => void): () => void;
  saveProblems(problems: Problem[]): Promise<boolean>;
  saveLanguage(language: Language): Promise<boolean>;
  saveGrouped(grouped: boolean): Promise<boolean>;
  saveClosed(closed: string[]): Promise<boolean>;
  saveSort(sort: Sort): Promise<boolean>;
}

const KEYS = {
  problems: 'leetcode.problems',
  language: 'leetcode.language',
  grouped: 'leetcode.grouped',
  closed: 'leetcode.closed',
  sort: 'leetcode.sort',
} as const;

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

export function createLeetCodeRepository(storage: StorageAdapter): LeetCodeRepository {
  const problemStore = createListStore(storage, KEYS.problems, sanitizeProblems);
  return {
    async load() {
      const [problems, language, grouped, closed, sort] = await Promise.all([
        problemStore.load(),
        storage.get<unknown>(KEYS.language),
        storage.get<unknown>(KEYS.grouped),
        storage.get<unknown>(KEYS.closed),
        storage.get<unknown>(KEYS.sort),
      ]);
      return {
        problems: problems ?? [],
        language: sanitizeLanguage(language),
        grouped: grouped === true,
        closed: strings(closed),
        sort: sanitizeSort(sort),
      };
    },
    loadProblems: problemStore.load,
    onProblemsChanged: problemStore.subscribe,
    saveProblems: problemStore.save,
    saveLanguage: (language) => storage.set(KEYS.language, language),
    saveGrouped: (grouped) => storage.set(KEYS.grouped, grouped),
    saveClosed: (closed) => storage.set(KEYS.closed, closed),
    saveSort: (sort) => storage.set(KEYS.sort, sort),
  };
}
