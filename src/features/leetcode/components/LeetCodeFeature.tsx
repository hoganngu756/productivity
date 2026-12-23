import { useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  EMPTY_FILTER,
  SORT_LABELS,
  SORT_ORDERS,
  STATUSES,
  STATUS_LABELS,
  countSolved,
  displayTitle,
  filterProblems,
  findExisting,
  parseProblemInput,
  sortProblems,
  type Problem,
  type ProblemFilter,
  type SortOrder,
} from '../logic/problem';
import { ProblemEditor } from './ProblemEditor';

const editTimes = (problems: readonly Problem[]) => new Map(problems.map((p) => [p.id, p.updatedAt]));

/**
 * Layout: a summary line and an add bar on top, then a list card (find) beside an editor card (work).
 * On narrow screens only one card shows at a time; `pane` says which.
 */
export function LeetCodeFeature(props: UseProblemsOptions) {
  const { problems, actions } = useProblems(props);
  const [selectedId, setSelectedId] = useState<string | null>(problems[0]?.id ?? null);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<ProblemFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<SortOrder>('number');
  const [pane, setPane] = useState<'list' | 'editor'>('list');
  const [notice, setNotice] = useState('');

  const listRef = useRef<HTMLUListElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const listScrollY = useRef(0);
  /** What to do with scroll and focus once the next render is on screen. */
  const afterRender = useRef<'open' | 'back' | 'reveal' | null>(null);

  useLayoutEffect(() => {
    const step = afterRender.current;
    afterRender.current = null;
    if (!step) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');

    if (step === 'open') {
      // The back button is only displayed when the panes take turns; side by side, nothing should move.
      if (!backRef.current?.offsetParent) return;
      detailRef.current?.scrollIntoView({ block: 'start' });
      backRef.current.focus({ preventScroll: true });
    } else if (step === 'back') {
      window.scrollTo(0, listScrollY.current);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    } else if (list && row) {
      // Scroll inside the list only, so the page (and the add box) stays put.
      const box = list.getBoundingClientRect();
      const { top, bottom } = row.getBoundingClientRect();
      if (top < box.top) list.scrollTop -= box.top - top;
      else if (bottom > box.bottom) list.scrollTop += bottom - box.bottom;
    }
  });

  // "Recently edited" ranks by edit times taken when the sort, the selection or the set of problems last
  // changed, not live: otherwise every keystroke moves the problem you're typing in to the top.
  const rankKey = `${sort}|${selectedId}|${problems.map((p) => p.id).join(',')}`;
  const [rank, setRank] = useState(() => ({ key: rankKey, editedAt: editTimes(problems) }));
  if (rank.key !== rankKey) setRank({ key: rankKey, editedAt: editTimes(problems) });

  const visible = useMemo(
    () => sortProblems(filterProblems(problems, filter), sort, rank.editedAt),
    [problems, filter, sort, rank.editedAt],
  );
  const solved = useMemo(() => countSolved(problems), [problems]);
  const selected = problems.find((p) => p.id === selectedId) ?? null;
  const selectedIsHidden = selected != null && !visible.includes(selected);
  const hasProblems = problems.length > 0;
  const isFiltered = filter.query.trim() !== '' || filter.difficulty !== 'all' || filter.status !== 'all';

  const add = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseProblemInput(draft);
    if (!parsed) return;
    const existing = findExisting(problems, parsed);
    const problem = existing ?? actions.add(parsed);
    setNotice(existing ? `You already track “${displayTitle(existing)}”, so it was opened instead.` : '');
    if (pane === 'list') listScrollY.current = window.scrollY;
    afterRender.current = 'reveal';
    setSelectedId(problem.id);
    setFilter(EMPTY_FILTER);
    setDraft('');
    setPane('editor');
  };

  const open = (id: string) => {
    if (pane === 'list') listScrollY.current = window.scrollY;
    afterRender.current = 'open';
    setNotice('');
    setSelectedId(id);
    setPane('editor');
  };

  const back = () => {
    afterRender.current = 'back';
    setPane('list');
  };

  return (
    <div className="leetcode" data-pane={pane}>
      <div className="leetcode__top">
        {hasProblems && (
          <p className="leetcode__summary">
            {solved.total} solved of {problems.length}
            {' · '}
            <span data-difficulty="easy">Easy {solved.easy}</span>
            {' · '}
            <span data-difficulty="medium">Medium {solved.medium}</span>
            {' · '}
            <span data-difficulty="hard">Hard {solved.hard}</span>
          </p>
        )}
        <form className="leetcode__add" onSubmit={add}>
          <input
            aria-label="Add a problem"
            placeholder="Paste a LeetCode link or a title"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setNotice('');
            }}
          />
          <button type="submit" className="small-button" disabled={!draft.trim()}>
            Add
          </button>
        </form>
        <p className="leetcode__added" role="status">
          {notice}
        </p>
      </div>

      {!hasProblems ? (
        <div className="leetcode__welcome">
          <h2 className="leetcode__welcome-title">Track your first problem</h2>
          <p>
            Paste a LeetCode link into the box above, like <code>leetcode.com/problems/two-sum</code>, or type a title
            such as <code>1. Two Sum</code>. A link fills in the title for you.
          </p>
        </div>
      ) : (
        <div className="leetcode__body">
          <section className="leetcode__list-card" aria-label="Find problems">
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
                  <option value="all">Difficulty</option>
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
                  <option value="all">Status</option>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="leetcode__list-head">
              <h2 className="leetcode__list-title">
                Problems{' '}
                <span className="leetcode__count">
                  {isFiltered ? `${visible.length} of ${problems.length}` : problems.length}
                </span>
              </h2>
              <label className="leetcode__sort">
                <span>Sort</span>
                <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as SortOrder)}>
                  {SORT_ORDERS.map((o) => (
                    <option key={o} value={o}>
                      {SORT_LABELS[o]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {isFiltered && (
              <button type="button" className="link-button leetcode__clear" onClick={() => setFilter(EMPTY_FILTER)}>
                Clear filters
              </button>
            )}

            {visible.length > 0 ? (
              <ul ref={listRef} className="problem-list" aria-label="Problems">
                {visible.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="problem-list__item"
                      aria-current={p.id === selectedId}
                      title={displayTitle(p)}
                      onClick={() => open(p.id)}
                    >
                      <span className="problem-list__number">{p.number != null ? `${p.number}.` : ''}</span>
                      <span className="problem-list__title">{displayTitle(p)}</span>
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
              <p className="leetcode__empty">Nothing matches these filters.</p>
            )}
          </section>

          <section ref={detailRef} className="leetcode__detail" aria-label="Selected problem">
            <button ref={backRef} type="button" className="link-button leetcode__back" onClick={back}>
              ← Problems
            </button>
            {selectedIsHidden && (
              <p className="leetcode__notice">
                This problem is hidden by your filters.{' '}
                <button type="button" className="link-button" onClick={() => setFilter(EMPTY_FILTER)}>
                  Show all problems
                </button>
              </p>
            )}
            {selected ? (
              <ProblemEditor
                key={selected.id}
                problem={selected}
                onChange={(patch) => actions.update(selected.id, patch)}
                onLanguagePicked={actions.rememberLanguage}
                onDelete={() => {
                  actions.remove(selected.id);
                  setSelectedId(null);
                  setPane('list');
                }}
              />
            ) : (
              <p className="leetcode__placeholder">Pick a problem from the list to see its notes.</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
