import { useEffect, useMemo, useRef, useState } from 'react';
import { applyPatch, createProblem, type Language, type ParsedInput, type Problem, type ProblemPatch } from '../logic/problem';
import type { LeetCodeData, LeetCodeRepository } from '../services/repository';

export interface UseProblemsOptions {
  initial: LeetCodeData;
  repository: LeetCodeRepository;
}

/** Holds the problem list and saves every change. */
export function useProblems({ initial, repository }: UseProblemsOptions) {
  const [problems, setProblems] = useState<Problem[]>(initial.problems);

  const lastLanguage = useRef(initial.language);
  const loaded = useRef(problems);
  useEffect(() => {
    // Don't write back what was just loaded.
    if (problems === loaded.current) return;
    void repository.saveProblems(problems);
  }, [problems, repository]);

  const actions = useMemo(
    () => ({
      add(fields: ParsedInput): Problem {
        const problem = createProblem(fields, Date.now(), lastLanguage.current);
        setProblems((ps) => [problem, ...ps]);
        return problem;
      },
      update(id: string, patch: ProblemPatch) {
        setProblems((ps) => ps.map((p) => (p.id === id ? applyPatch(p, patch) : p)));
      },
      /** New problems start with the language picked last. */
      rememberLanguage(language: Language) {
        lastLanguage.current = language;
        void repository.saveLanguage(language);
      },
      remove(id: string) {
        setProblems((ps) => ps.filter((p) => p.id !== id));
      },
    }),
    [repository],
  );

  return { problems, actions };
}
