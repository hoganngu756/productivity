import { useMemo, useState, type FormEvent } from 'react';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  EMPTY_FILTER,
  STATUSES,
  STATUS_LABELS,
  countSolved,
  filterProblems,
  parseProblemInput,
  type ProblemFilter,
} from '../logic/problem';
import { ProblemEditor } from './ProblemEditor';

export function LeetCodeFeature(props: UseProblemsOptions) {
  const { problems, actions } = useProblems(props);
  const [selectedId, setSelectedId] = useState<string | null>(problems[0]?.id ?? null);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<ProblemFilter>(EMPTY_FILTER);

  const visible = useMemo(() => filterProblems(problems, filter), [problems, filter]);
  const solved = useMemo(() => countSolved(problems), [problems]);
  const selected = problems.find((p) => p.id === selectedId) ?? null;

  const add = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseProblemInput(draft);
    if (!parsed) return;
    const problem = actions.add(parsed);
    setSelectedId(problem.id);
    setFilter(EMPTY_FILTER);
    setDraft('');
  };

  return (
    <div className="leetcode">
      <aside className="leetcode__sidebar">
        <form className="leetcode__add" onSubmit={add}>
          <input
            aria-label="Add a problem"
            placeholder="Paste a LeetCode link or type a title"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="small-button" disabled={!draft.trim()}>
            Add
          </button>
        </form>

        <div className="leetcode__filters">
          <input
            type="search"
            aria-label="Search problems"
            placeholder="Search title, #, tag, notes"
            value={filter.query}
            onChange={(e) => setFilter({ ...filter, query: e.target.value })}
          />
          <div className="leetcode__selects">
            <select
              aria-label="Filter by difficulty"
              value={filter.difficulty}
              onChange={(e) => setFilter({ ...filter, difficulty: e.target.value as ProblemFilter['difficulty'] })}
            >
              <option value="all">Any difficulty</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={filter.status}
              onChange={(e) => setFilter({ ...filter, status: e.target.value as ProblemFilter['status'] })}
            >
              <option value="all">Any status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="leetcode__stats">
          {solved.total} of {problems.length} solved
          {solved.total > 0 && (
            <>
              {' · '}
              <span data-difficulty="easy">{solved.easy} E</span> <span data-difficulty="medium">{solved.medium} M</span>{' '}
              <span data-difficulty="hard">{solved.hard} H</span>
            </>
          )}
        </p>

        {visible.length > 0 ? (
          <ul className="problem-list" aria-label="Problems">
            {visible.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="problem-list__item"
                  aria-current={p.id === selectedId}
                  onClick={() => setSelectedId(p.id)}
                >
                  <span className="problem-list__title">
                    {p.number != null && <span className="problem-list__number">{p.number}.</span>} {p.title}
                  </span>
                  <span className="problem-list__meta">
                    <span data-difficulty={p.difficulty}>{DIFFICULTY_LABELS[p.difficulty]}</span>
                    <span className="status-pill" data-status={p.status}>
                      {STATUS_LABELS[p.status]}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="leetcode__empty">
            {problems.length === 0 ? 'No problems yet. Add one above.' : 'Nothing matches these filters.'}
          </p>
        )}
      </aside>

      <section className="leetcode__detail">
        {selected ? (
          <ProblemEditor
            key={selected.id}
            problem={selected}
            onChange={(patch) => actions.update(selected.id, patch)}
            onDelete={() => {
              actions.remove(selected.id);
              setSelectedId(null);
            }}
          />
        ) : (
          <p className="leetcode__empty leetcode__empty--detail">Pick a problem to see its notes.</p>
        )}
      </section>
    </div>
  );
}
