import { useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { Menu } from '../../../components/Menu';
import { SaveAlert } from '../../../components/SaveAlert';
import { useFilePicker } from '../../../components/useFilePicker';
import { download } from '../../../lib/download';
import { useNotice } from '../../../lib/useNotice';
import { useScreens } from '../../../lib/useScreens';
import { LIST_HREF, useOpenProblem } from '../hooks/useOpenProblem';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import { backupFileName, createBackup, mergeBackup, readBackup } from '../logic/backup';
import { EMPTY_FILTER, displayTitle, findExisting, type ParsedInput, type ProblemFilter, type Sort } from '../logic/problem';
import { AddProblemDialog } from './AddProblemDialog';
import { ProblemList } from './ProblemList';
import { ProblemPage } from './ProblemPage';

const count = (n: number) => `${n} ${n === 1 ? 'problem' : 'problems'}`;

/** Two screens: the list of problems, and one problem's page. The address says which. */
export function LeetCodeFeature(props: UseProblemsOptions) {
  const { problems, latest, actions, saveFailed, retrySave } = useProblems(props);
  const [openId, goTo] = useOpenProblem();
  const problem = problems.find((p) => p.id === openId);
  // Kept here so the list looks the same when you come back to it.
  const [filter, setFilter] = useState<ProblemFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<Sort>({ column: 'number', descending: false });
  const [adding, setAdding] = useState(false);

  const [notice, setNotice] = useNotice(openId);
  const { root, rememberScroll } = useScreens(openId);

  const add = (fields: ParsedInput) => {
    const existing = findExisting(problems, fields);
    const { id } = existing ?? actions.add(fields);
    setAdding(false);
    rememberScroll();
    goTo(id);
    if (existing) setNotice(`You already track “${displayTitle(existing)}”, so it was opened instead.`, id);
  };

  const exportBackup = () => {
    download(backupFileName(), createBackup(problems));
    setNotice(`Exported ${count(problems.length)} to your downloads.`);
  };

  const filePicker = useFilePicker('Backup file', (text) => {
    const backup = readBackup(text);
    if ('error' in backup) return setNotice(`${backup.error} Nothing was changed.`);

    const merge = mergeBackup(latest(), backup.problems);
    const skipped = backup.skipped > 0 ? ` ${count(backup.skipped)} in the file couldn’t be read.` : '';
    if (merge.added + merge.updated === 0) {
      return setNotice(`Nothing to import: you already have everything in that backup.${skipped}`);
    }
    const summary = `${count(merge.added)} added, ${merge.updated} replaced by a newer copy, ${merge.unchanged} already up to date.`;
    if (merge.updated > 0 && !window.confirm(`Import this backup?\n\n${summary}`)) return;
    actions.replaceAll(merge.problems);
    setNotice(`Imported: ${summary}${skipped}`);
  });

  return (
    <div ref={root} className="page" data-width={openId === null ? 'wide' : 'reading'}>
      {saveFailed && <SaveAlert onExport={exportBackup} onRetry={() => void retrySave()} />}
      {openId !== null && <BackLink href={LIST_HREF}>Problems</BackLink>}
      {openId === null && (
        <header className="page-head">
          <h1 tabIndex={-1}>Problems</h1>
          <div className="page-head__actions">
            <button type="button" className="button button--primary" onClick={() => setAdding(true)}>
              Add problem
            </button>
            <Menu
              label="List options"
              items={[
                { label: 'Export backup', onSelect: exportBackup, disabled: problems.length === 0 },
                { label: 'Import backup', onSelect: () => filePicker.open() },
              ]}
            />
            {filePicker.input}
          </div>
        </header>
      )}
      <p className="page__notice" role="status">
        {notice}
      </p>

      {openId === null && problems.length > 0 && (
        <ProblemList
          problems={problems}
          filter={filter}
          onFilter={setFilter}
          sort={sort}
          onSort={setSort}
          onOpen={rememberScroll}
        />
      )}
      {openId === null && problems.length === 0 && (
        <div className="page__empty">
          <h2>Track your first problem</h2>
          <p>Add one with its LeetCode link, then keep your notes and solutions on its page.</p>
        </div>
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
          }}
        />
      )}
      {openId !== null && !problem && (
        <div className="page__empty">
          <h1 tabIndex={-1}>Problem not found</h1>
          <p>This problem is no longer in your list.</p>
        </div>
      )}
      {adding && <AddProblemDialog onAdd={add} onCancel={() => setAdding(false)} />}
    </div>
  );
}
