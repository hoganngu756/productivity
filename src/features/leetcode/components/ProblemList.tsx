import { useMemo, useState, type CSSProperties } from 'react';
import { Menu } from '../../../components/Menu';
import { formatEdited } from '../../../lib/edited';
import { useNow } from '../../../lib/useNow';
import { problemHref } from '../hooks/useOpenProblem';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  EMPTY_FILTER,
  SORT_COLUMNS,
  SORT_LABELS,
  STATUSES,
  STATUS_LABELS,
  countSolved,
  displayTitle,
  filterProblems,
  progressText,
  sortProblems,
  type Problem,
  type ProblemFilter,
  type Sort,
  type Status,
} from '../logic/problem';
import { PATTERN_LABELS, groupByPattern } from '../logic/pattern';
import { StatusIcon } from './StatusIcon';

interface Props {
  problems: Problem[];
  filter: ProblemFilter;
  onFilter: (filter: ProblemFilter) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  /** By pattern. */
  grouped: boolean;
  /** Keys of the groups you closed. */
  closed: string[];
  onClosed: (closed: string[]) => void;
  onStatus: (id: string, status: Status) => void;
}

/** Search and filters over a table with one row per problem. */
export function ProblemList({ problems, filter, onFilter, sort, onSort, grouped, closed, onClosed, onStatus }: Props) {
  const now = useNow();
  /** Problems as they were before you changed their status here. They keep their place until you filter or sort. */
  const [held, setHeld] = useState<ReadonlyMap<string, Problem>>(new Map());
  const visible = useMemo(() => {
    const current = new Map(problems.map((p) => [p.id, p]));
    const asBefore = problems.map((p) => held.get(p.id) ?? p);
    return sortProblems(filterProblems(asBefore, filter), sort).map((p) => current.get(p.id)!);
  }, [problems, held, filter, sort]);
  const changeFilter = (next: ProblemFilter) => {
    setHeld(new Map());
    onFilter(next);
  };
  const isFiltered = filter.query.trim() !== '' || filter.difficulty !== 'all' || filter.status !== 'all';

  // The groups say it already.
  const columns = SORT_COLUMNS.filter((column) => !grouped || column !== 'pattern');
  const groups = grouped ? groupByPattern(visible) : [];
  const allClosed = groups.every((g) => closed.includes(g.key));

  const row = (p: Problem) => (
    <tr key={p.id}>
      <td data-column="number">{p.number}</td>
      <td data-column="title">
        {/* Its click area covers the whole row. */}
        <a href={problemHref(p.id)} data-item={p.id}>
          {displayTitle(p)}
        </a>
        <span className="problems__meta">
          <span data-difficulty={p.difficulty}>{DIFFICULTY_LABELS[p.difficulty]}</span>
          <span className="problems__status">
            <StatusIcon status={p.status} />
            {STATUS_LABELS[p.status]}
          </span>
        </span>
      </td>
      {!grouped && <td data-column="pattern">{p.pattern && PATTERN_LABELS[p.pattern]}</td>}
      <td data-column="difficulty" data-difficulty={p.difficulty}>
        {DIFFICULTY_LABELS[p.difficulty]}
      </td>
      <td data-column="status">
        <Menu
          label={`Status of ${displayTitle(p)}: ${STATUS_LABELS[p.status]}`}
          buttonClass="problems__status"
          icon={
            <>
              <StatusIcon status={p.status} />
              {STATUS_LABELS[p.status]}
            </>
          }
          items={STATUSES.map((status) => ({
            label: STATUS_LABELS[status],
            checked: status === p.status,
            onSelect: () => {
              if (status === p.status) return;
              if (!held.has(p.id)) setHeld(new Map(held).set(p.id, p));
              onStatus(p.id, status);
            },
          }))}
        />
      </td>
      <td data-column="edited">{formatEdited(p.updatedAt, Math.max(now, p.updatedAt))}</td>
    </tr>
  );

  return (
    <>
      <div className="problems__toolbar">
        <input
          type="search"
          aria-label="Search problems"
          placeholder="Search titles, patterns, tags and notes"
          value={filter.query}
          onChange={(e) => changeFilter({ ...filter, query: e.target.value })}
        />
        <select
          aria-label="Filter by difficulty"
          value={filter.difficulty}
          onChange={(e) => changeFilter({ ...filter, difficulty: e.target.value as ProblemFilter['difficulty'] })}
        >
          <option value="all">All difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABELS[d]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={filter.status}
          onChange={(e) => changeFilter({ ...filter, status: e.target.value as ProblemFilter['status'] })}
        >
          <option value="all">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="problems__count">
        <span>
          {isFiltered
            ? `Showing ${visible.length} of ${problems.length}`
            : progressText(problems)}
        </span>
        {isFiltered && (
          <button type="button" className="link-button" onClick={() => changeFilter(EMPTY_FILTER)}>
            Clear filters
          </button>
        )}
        {grouped && !isFiltered && (
          <button type="button" className="link-button problems__close-all" onClick={() => onClosed(allClosed ? [] : groups.map((g) => g.key))}>
            {allClosed ? 'Open all' : 'Close all'}
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="page__empty">No problems match these filters.</p>
      ) : (
        <table className="problems">
          <thead>
            <tr>
              {columns.map((column) => {
                const active = sort.column === column;
                return (
                  <th
                    key={column}
                    scope="col"
                    data-column={column}
                    aria-label={SORT_LABELS[column]}
                    aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : undefined}
                  >
                    <button
                      type="button"
                      aria-label={SORT_LABELS[column]}
                      onClick={() => {
                        setHeld(new Map());
                        // Newest edits first; everything else starts from the low end.
                        onSort({ column, descending: active ? !sort.descending : column === 'edited' });
                      }}
                    >
                      {column === 'number' ? '#' : SORT_LABELS[column]}
                      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                        <path d="M2 6.5 5 3.5l3 3" />
                      </svg>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          {grouped ? (
            groups.map(({ key, pattern, label, problems: shown }) => {
              const all = problems.filter((p) => p.pattern === pattern);
              const solved = countSolved(all).total;
              const toReview = all.filter((p) => p.status === 'review').length;
              // What you look for shows wherever it is.
              const open = isFiltered || !closed.includes(key);
              return (
                <tbody key={key}>
                  <tr className="problems__group">
                    <th colSpan={columns.length} scope="rowgroup">
                      <button
                        type="button"
                        aria-expanded={open}
                        disabled={isFiltered}
                        onClick={() => onClosed(open ? [...closed, key] : closed.filter((c) => c !== key))}
                      >
                        <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
                          <path d="M3.5 2l3 3-3 3" />
                        </svg>
                        <span className="problems__pattern">{label}</span>
                        <progress
                          max={all.length}
                          value={solved}
                          aria-hidden="true"
                          style={{ '--seen': `${((solved + toReview) / all.length) * 100}%` } as CSSProperties}
                        />
                        <span>{progressText(all)}</span>
                      </button>
                    </th>
                  </tr>
                  {open && shown.map(row)}
                </tbody>
              );
            })
          ) : (
            <tbody>{visible.map(row)}</tbody>
          )}
        </table>
      )}
    </>
  );
}
