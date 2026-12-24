import { createListStore } from '../../../lib/listStore';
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
  const problemStore = createListStore(storage, KEYS.problems, sanitizeProblems);
  return {
    async load() {
      const [problems, language] = await Promise.all([
        problemStore.load(),
        storage.get<unknown>(KEYS.language),
      ]);
      return { problems: problems ?? [], language: sanitizeLanguage(language) };
    },
    loadProblems: problemStore.load,
    onProblemsChanged: problemStore.subscribe,
    saveProblems: problemStore.save,
    saveLanguage: (language) => storage.set(KEYS.language, language),
  };
}
