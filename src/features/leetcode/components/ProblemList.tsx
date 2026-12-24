import { useMemo } from 'react';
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
  sortProblems,
  type Problem,
  type ProblemFilter,
  type Sort,
} from '../logic/problem';
import { StatusIcon } from './StatusIcon';

interface Props {
  problems: Problem[];
  filter: ProblemFilter;
  onFilter: (filter: ProblemFilter) => void;
  sort: Sort;
  onSort: (sort: Sort) => void;
  /** Called as a problem's link is followed. */
  onOpen: () => void;
}

/** Search and filters over a table with one row per problem. */
export function ProblemList({ problems, filter, onFilter, sort, onSort, onOpen }: Props) {
  const now = useNow();
  const visible = useMemo(() => sortProblems(filterProblems(problems, filter), sort), [problems, filter, sort]);
  const isFiltered = filter.query.trim() !== '' || filter.difficulty !== 'all' || filter.status !== 'all';

  return (
    <>
      <div className="problems__toolbar">
        <input
          type="search"
          aria-label="Search problems"
          placeholder="Search titles, tags and notes"
          value={filter.query}
          onChange={(e) => onFilter({ ...filter, query: e.target.value })}
        />
        <select
          aria-label="Filter by difficulty"
          value={filter.difficulty}
          onChange={(e) => onFilter({ ...filter, difficulty: e.target.value as ProblemFilter['difficulty'] })}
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
          onChange={(e) => onFilter({ ...filter, status: e.target.value as ProblemFilter['status'] })}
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
            : `${countSolved(problems).total} of ${problems.length} solved`}
        </span>
        {isFiltered && (
          <button type="button" className="link-button" onClick={() => onFilter(EMPTY_FILTER)}>
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="page__empty">No problems match these filters.</p>
      ) : (
        <table className="problems">
          <thead>
            <tr>
              {SORT_COLUMNS.map((column) => {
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
                      onClick={() =>
                        // Newest edits first; everything else starts from the low end.
                        onSort({ column, descending: active ? !sort.descending : column === 'edited' })
                      }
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
          <tbody>
            {visible.map((p) => (
              <tr key={p.id}>
                <td data-column="number">{p.number}</td>
                <td data-column="title">
                  {/* Its click area covers the whole row. */}
                  <a href={problemHref(p.id)} data-item={p.id} onClick={onOpen}>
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
                <td data-column="difficulty" data-difficulty={p.difficulty}>
                  {DIFFICULTY_LABELS[p.difficulty]}
                </td>
                <td data-column="status">
                  <span className="problems__status">
                    <StatusIcon status={p.status} />
                    {STATUS_LABELS[p.status]}
                  </span>
                </td>
                <td data-column="edited">{formatEdited(p.updatedAt, Math.max(now, p.updatedAt))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
