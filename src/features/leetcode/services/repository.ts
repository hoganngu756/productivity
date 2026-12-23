import type { StorageAdapter } from '../../../lib/storage';
import { sanitizeProblems, type Problem } from '../logic/problem';

export interface LeetCodeData {
  problems: Problem[];
}

export interface LeetCodeRepository {
  load(): Promise<LeetCodeData>;
  saveProblems(problems: Problem[]): Promise<void>;
}

const KEY = 'leetcode.problems';

export function createLeetCodeRepository(storage: StorageAdapter): LeetCodeRepository {
  return {
    async load() {
      return { problems: sanitizeProblems(await storage.get<unknown>(KEY)) };
    },
    saveProblems: (problems) => storage.set(KEY, problems),
  };
}
