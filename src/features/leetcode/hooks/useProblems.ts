import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyPatch, createProblem, type Language, type ParsedInput, type Problem, type ProblemPatch } from '../logic/problem';
import { mergeTabs, sameProblems } from '../logic/sync';
import type { LeetCodeData, LeetCodeRepository } from '../services/repository';

export interface UseProblemsOptions {
  initial: LeetCodeData;
  repository: LeetCodeRepository;
}

/** Holds the problem list, saves every change, and takes over changes saved by other tabs. */
export function useProblems({ initial, repository }: UseProblemsOptions) {
  const [problems, setProblems] = useState<Problem[]>(initial.problems);
  const [saveFailed, setSaveFailed] = useState(false);
  const lastLanguage = useRef(initial.language);

  /** The newest list, ahead of `problems` until the next render. */
  const current = useRef(initial.problems);
  /** What was in storage when this tab last looked. */
  const stored = useRef(initial.problems);
  /** One sync at a time, in order. */
  const queue = useRef(Promise.resolve());

  const show = useCallback((next: Problem[]) => {
    current.current = next;
    setProblems(next);
  }, []);

  /** Merges with what's in storage, then stores the result if that is any different. */
  const sync = useCallback(
    (reason: 'edited' | 'other tab') => {
      const run = async () => {
        const found = await repository.loadProblems();
        // Storage was cleared or can't be read. That isn't a deletion: keep the list, and store it on the next edit.
        if (!found && reason === 'other tab') return;
        const theirs = found ?? stored.current;
        const mine = current.current;
        const merged = mergeTabs(stored.current, mine, theirs);
        const ok = found && sameProblems(merged, found) ? true : await repository.saveProblems(merged);
        stored.current = ok ? merged : theirs;
        // Something may have been typed while this was saving.
        const next = mergeTabs(mine, current.current, merged);
        if (next !== current.current) show(next);
        setSaveFailed(!ok);
      };
      queue.current = queue.current.then(run);
      return queue.current;
    },
    [repository, show],
  );

  useEffect(() => repository.onProblemsChanged(() => void sync('other tab')), [repository, sync]);

  // While the only copy is in memory, make the browser ask before closing the page.
  useEffect(() => {
    if (!saveFailed) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveFailed]);

  const actions = useMemo(() => {
    const change = (next: Problem[]) => {
      show(next);
      void sync('edited');
    };
    return {
      add(fields: ParsedInput): Problem {
        const problem = createProblem(fields, Date.now(), lastLanguage.current);
        change([problem, ...current.current]);
        return problem;
      },
      update(id: string, patch: ProblemPatch) {
        change(current.current.map((p) => (p.id === id ? applyPatch(p, patch) : p)));
      },
      /** New problems start with the language picked last. */
      rememberLanguage(language: Language) {
        lastLanguage.current = language;
        void repository.saveLanguage(language);
      },
      replaceAll: change,
      remove(id: string) {
        change(current.current.filter((p) => p.id !== id));
      },
    };
  }, [repository, show, sync]);

  return { problems, actions, saveFailed, retrySave: () => sync('edited') };
}
