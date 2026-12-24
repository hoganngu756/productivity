import { useMemo, useRef } from 'react';
import { useSyncedList } from '../../../lib/useSyncedList';
import { applyPatch, createProblem, type Language, type ParsedInput, type Problem, type ProblemPatch } from '../logic/problem';
import type { LeetCodeData, LeetCodeRepository } from '../services/repository';

export interface UseProblemsOptions {
  initial: LeetCodeData;
  repository: LeetCodeRepository;
}

/** The problem list, kept in storage and in step with other tabs. */
export function useProblems({ initial, repository }: UseProblemsOptions) {
  const store = useMemo(
    () => ({
      load: () => repository.loadProblems(),
      save: (problems: Problem[]) => repository.saveProblems(problems),
      subscribe: (listener: () => void) => repository.onProblemsChanged(listener),
    }),
    [repository],
  );
  const { items, latest, change, saveFailed, retrySave } = useSyncedList(initial.problems, store);
  const lastLanguage = useRef(initial.language);

  const actions = useMemo(
    () => ({
      add(fields: ParsedInput): Problem {
        const problem = createProblem(fields, Date.now(), lastLanguage.current);
        change((ps) => [problem, ...ps]);
        return problem;
      },
      update(id: string, patch: ProblemPatch) {
        change((ps) => ps.map((p) => (p.id === id ? applyPatch(p, patch) : p)));
      },
      /** New problems start with the language picked last. */
      rememberLanguage(language: Language) {
        lastLanguage.current = language;
        void repository.saveLanguage(language);
      },
      replaceAll: (next: Problem[]) => change(() => next),
      remove(id: string) {
        change((ps) => ps.filter((p) => p.id !== id));
      },
    }),
    [repository, change],
  );

  return { problems: items, latest, actions, saveFailed, retrySave };
}
