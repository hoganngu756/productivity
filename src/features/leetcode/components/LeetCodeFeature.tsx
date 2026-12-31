import { useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { DeletedList } from '../../../components/DeletedList';
import { Menu } from '../../../components/Menu';
import { Notice } from '../../../components/Notice';
import { SaveAlert } from '../../../components/SaveAlert';
import { Segmented } from '../../../components/Segmented';
import { useBackup } from '../../../components/useBackup';
import { useNotice } from '../../../lib/useNotice';
import { useRowKeys } from '../../../lib/useRowKeys';
import { useScreens } from '../../../lib/useScreens';
import { useShortcuts } from '../../../lib/useShortcuts';
import { LIST_HREF, useOpenProblem } from '../hooks/useOpenProblem';
import type { ProblemsData } from '../hooks/useProblems';
import { EMPTY_FILTER, displayTitle, findExisting, type ParsedInput, type ProblemFilter } from '../logic/problem';
import { AddProblemDialog } from './AddProblemDialog';
import { ProblemList } from './ProblemList';
import { ProblemPage } from './ProblemPage';

const GROUPINGS = [
  { value: 'all', label: 'All' },
  { value: 'pattern', label: 'By pattern' },
] as const;

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** Two screens: the list of problems, and one problem's page. The address says which. */
export function LeetCodeFeature({ data }: { data: ProblemsData }) {
  const { problems, deleted, actions, saveFailed, retrySave } = data;
  const { openId, onDeleted, goTo, goToDeleted } = useOpenProblem();
  /** Null is the list. */
  const screen = onDeleted ? 'deleted' : openId;
  const problem = problems.find((p) => p.id === openId);
  const deletedProblem = deleted.find((p) => p.id === openId);
  // Kept here so the list looks the same when you come back to it.
  const [filter, setFilter] = useState<ProblemFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState(data.sort);
  const [grouped, setGrouped] = useState(data.grouped);
  const [closed, setClosed] = useState(data.closed);
  const [adding, setAdding] = useState(false);

  const [notice, setNotice, undoLast] = useNotice(screen);
  const root = useScreens(screen);
  useRowKeys(root);
  useShortcuts({
    root,
    keys: { n: screen === null || problem ? () => setAdding(true) : undefined },
    onUndo: (way, field) => way === 'undo' && !field && undoLast(),
  });

  const add = (fields: ParsedInput) => {
    const existing = findExisting(problems, fields);
    // Adding it afresh would leave its notes behind.
    const before = existing ? undefined : findExisting(deleted, fields);
    if (before) actions.restore(before.id);
    const { id } = existing ?? before ?? actions.add(fields);
    setAdding(false);
    goTo(id);
    if (existing) setNotice(`You already track “${displayTitle(existing)}”, so it was opened instead.`, id);
    if (before) setNotice(`You deleted “${displayTitle(before)}” before, so it was restored with its notes and solutions.`, id);
  };

  const fillIn = () => {
    const { count: filled, undo } = actions.fillIn();
    if (filled === 0) return setNotice('Nothing to fill in from NeetCode 250.', screen);
    setNotice(`Filled in ${count(filled, 'problem')} from NeetCode 250.`, screen, undo);
  };

  /** For when the button that was pressed is gone. */
  const focusHeading = () => root.current?.querySelector('h1')?.focus({ preventScroll: true });

  const { exportBackup } = useBackup((text) => setNotice(text, screen));

  return (
    <div ref={root} className="page" data-width={screen === null ? 'wide' : 'reading'}>
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}
      {/* A problem has its own, with more beside it. */}
      {screen !== null && !problem && <BackLink href={LIST_HREF}>Problems</BackLink>}
      {screen === null && (
        <header className="page-head">
          <h1 tabIndex={-1}>Problems</h1>
          <div className="page-head__actions">
            {problems.length > 0 && (
              <Segmented
                label="Show problems"
                options={GROUPINGS}
                value={grouped ? 'pattern' : 'all'}
                onChange={(next) => {
                  setGrouped(next === 'pattern');
                  actions.rememberGrouped(next === 'pattern');
                }}
              />
            )}
            <button type="button" className="button button--primary" title="Add problem (N)" onClick={() => setAdding(true)}>
              Add problem
            </button>
            <Menu
              label="List options"
              items={[
                { label: 'Fill in from NeetCode 250', onSelect: fillIn },
                { label: 'Recently deleted', onSelect: goToDeleted },
              ]}
            />
          </div>
        </header>
      )}
      <Notice notice={notice} onClose={() => setNotice('')} />

      {screen === null && problems.length > 0 && (
        <ProblemList
          problems={problems}
          filter={filter}
          onFilter={setFilter}
          sort={sort}
          onSort={(next) => {
            setSort(next);
            actions.rememberSort(next);
          }}
          grouped={grouped}
          closed={closed}
          onClosed={(next) => {
            setClosed(next);
            actions.rememberClosed(next);
          }}
          onStatus={(id, status) => actions.update(id, { status })}
        />
      )}
      {screen === null && problems.length === 0 && (
        <div className="page__empty">
          <h2>Track your first problem</h2>
          <p>Add one with its LeetCode link, then keep your notes and solutions on its page.</p>
        </div>
      )}
      {onDeleted && (
        <DeletedList
          what="Problems"
          rows={deleted.map((p) => ({
            item: p,
            name: displayTitle(p),
            detail: count(p.solutions.length, 'solution'),
            text: p.notes.split('\n')[0],
            restore: () => {
              actions.restore(p.id);
              setNotice(`Restored “${displayTitle(p)}”.`, screen);
              focusHeading();
            },
          }))}
          onEmpty={() => {
            actions.emptyDeleted();
            focusHeading();
          }}
        />
      )}
      {problem && (
        <ProblemPage
          key={problem.id}
          problem={problem}
          saved={!saveFailed}
          onChange={(patch) => actions.update(problem.id, patch)}
          onLanguagePicked={actions.rememberLanguage}
          onDelete={() => {
            actions.remove(problem.id);
            goTo(null);
            setNotice(`Deleted “${displayTitle(problem)}”.`, null, () => actions.restore(problem.id));
          }}
        />
      )}
      {openId !== null && !problem && (
        <div className="page__empty">
          <h1 tabIndex={-1}>{deletedProblem ? 'Problem deleted' : 'Problem not found'}</h1>
          <p>{deletedProblem ? `“${displayTitle(deletedProblem)}” was deleted.` : 'This problem is no longer in your list.'}</p>
          {deletedProblem && (
            <button type="button" className="button" onClick={() => actions.restore(deletedProblem.id)}>
              Restore problem
            </button>
          )}
        </div>
      )}
      {adding && <AddProblemDialog onAdd={add} onCancel={() => setAdding(false)} />}
    </div>
  );
}
