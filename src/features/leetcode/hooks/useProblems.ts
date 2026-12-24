import { useCallback, useEffect, useMemo, useRef } from 'react';
import { withEdit } from '../../../lib/sync';
import { dropExpired, isLive, mergeLive } from '../../../lib/trash';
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
  const { items, latest: latestAll, change, saveFailed, retrySave } = useSyncedList(initial.problems, store);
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
      /** Adds those from a backup. */
      merge: (problems: Problem[]) => change((mine) => mergeLive(mine, problems)),
      remove(id: string) {
        change((ps) => ps.map((p) => (p.id === id ? withEdit(p, { deletedAt: Date.now() }) : p)));
      },
      restore(id: string) {
        change((ps) => ps.map((p) => (p.id === id ? withEdit(p, { deletedAt: null }) : p)));
      },
      /** Erases everything that was deleted. */
      emptyDeleted: () => change((ps) => ps.filter(isLive)),
    }),
    [repository, change],
  );

  useEffect(() => {
    if (dropExpired(latestAll()) !== latestAll()) change((ps) => dropExpired(ps));
  }, [latestAll, change]);

  /** Without what was deleted. */
  const latest = useCallback(() => latestAll().filter(isLive), [latestAll]);
  const problems = useMemo(() => items.filter(isLive), [items]);
  const deleted = useMemo(() => items.filter((p) => !isLive(p)), [items]);

  return useMemo(
    () => ({ problems, deleted, latest, actions, saveFailed, retrySave }),
    [problems, deleted, latest, actions, saveFailed, retrySave],
  );
}

export type ProblemsData = ReturnType<typeof useProblems>;
