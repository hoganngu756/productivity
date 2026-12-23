import type { StorageAdapter } from '../../../lib/storage';
import { sanitizeLanguage, sanitizeProblems, type Language, type Problem } from '../logic/problem';

export interface LeetCodeData {
  problems: Problem[];
  /** The language picked last; new problems start with it. */
  language: Language;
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
}

const KEYS = { problems: 'leetcode.problems', language: 'leetcode.language' } as const;

export function createLeetCodeRepository(storage: StorageAdapter): LeetCodeRepository {
  return {
    async load() {
      const [problems, language] = await Promise.all([
        storage.get<unknown>(KEYS.problems),
        storage.get<unknown>(KEYS.language),
      ]);
      return { problems: sanitizeProblems(problems), language: sanitizeLanguage(language) };
    },
    async loadProblems() {
      const problems = await storage.get<unknown>(KEYS.problems);
      return Array.isArray(problems) ? sanitizeProblems(problems) : undefined;
    },
    onProblemsChanged: (listener) => storage.subscribe(KEYS.problems, listener),
    saveProblems: (problems) => storage.set(KEYS.problems, problems),
    saveLanguage: (language) => storage.set(KEYS.language, language),
  };
}
