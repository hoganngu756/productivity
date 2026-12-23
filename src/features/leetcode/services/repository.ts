import type { StorageAdapter } from '../../../lib/storage';
import { sanitizeLanguage, sanitizeProblems, type Language, type Problem } from '../logic/problem';

export interface LeetCodeData {
  problems: Problem[];
  /** The language picked last; new problems start with it. */
  language: Language;
}

export interface LeetCodeRepository {
  load(): Promise<LeetCodeData>;
  saveProblems(problems: Problem[]): Promise<void>;
  saveLanguage(language: Language): Promise<void>;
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
    saveProblems: (problems) => storage.set(KEYS.problems, problems),
    saveLanguage: (language) => storage.set(KEYS.language, language),
  };
}
