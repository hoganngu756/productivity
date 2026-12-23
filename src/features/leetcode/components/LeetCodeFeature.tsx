import { useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { LIST_HREF, useOpenProblem } from '../hooks/useOpenProblem';
import { useProblems, type UseProblemsOptions } from '../hooks/useProblems';
import { backupFileName, createBackup, mergeBackup, readBackup } from '../logic/backup';
import { EMPTY_FILTER, displayTitle, findExisting, type ParsedInput, type ProblemFilter, type Sort } from '../logic/problem';
import { AddProblemDialog } from './AddProblemDialog';
import { Menu } from './Menu';
import { ProblemList } from './ProblemList';
import { ProblemPage } from './ProblemPage';

const count = (n: number) => `${n} ${n === 1 ? 'problem' : 'problems'}`;

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Later, so the browser has started reading it.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Two screens: the list of problems, and one problem's page. The address says which. */
export function LeetCodeFeature(props: UseProblemsOptions) {
  const { problems, actions, saveFailed, retrySave } = useProblems(props);
  const [openId, goTo] = useOpenProblem();
  const problem = problems.find((p) => p.id === openId);
  // Kept here so the list looks the same when you come back to it.
  const [filter, setFilter] = useState<ProblemFilter>(EMPTY_FILTER);
  const [sort, setSort] = useState<Sort>({ column: 'number', descending: false });
  const [adding, setAdding] = useState(false);

  /** A message for one screen; it is gone once you leave that screen. */
  const [notice, setNoticeFor] = useState<{ text: string; screen: string | null } | null>(null);
  const setNotice = (text: string, screen: string | null = null) => setNoticeFor({ text, screen });
  if (notice && notice.screen !== openId) setNoticeFor(null);

  // Changing screens works like changing pages: a problem starts at its top, the list where you left it.
  const root = useRef<HTMLDivElement>(null);
  const listScrollY = useRef(0);
  const rememberScroll = () => {
    listScrollY.current = window.scrollY;
  };
  const shownId = useRef(openId);
  useLayoutEffect(() => {
    const previous = shownId.current;
    if (previous === openId) return;
    shownId.current = openId;
    window.scrollTo(0, openId === null ? listScrollY.current : 0);
    const links = [...(root.current?.querySelectorAll<HTMLElement>('[data-problem]') ?? [])];
    const cameFrom = openId === null ? links.find((a) => a.dataset.problem === previous) : undefined;
    (cameFrom ?? root.current?.querySelector<HTMLElement>('h1'))?.focus({ preventScroll: true });
  }, [openId]);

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

  const filePicker = useRef<HTMLInputElement>(null);
  // Reading the file takes a moment; merge into the problems as they are by then.
  const latest = useRef(problems);
  latest.current = problems;

  const importBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So picking the same file again still counts as a change.
    e.target.value = '';
    if (!file) return;
    const backup = readBackup(await file.text().catch(() => ''));
    if ('error' in backup) return setNotice(`${backup.error} Nothing was changed.`);

    const merge = mergeBackup(latest.current, backup.problems);
    const skipped = backup.skipped > 0 ? ` ${count(backup.skipped)} in the file couldn’t be read.` : '';
    if (merge.added + merge.updated === 0) {
      return setNotice(`Nothing to import: you already have everything in that backup.${skipped}`);
    }
    const summary = `${count(merge.added)} added, ${merge.updated} replaced by a newer copy, ${merge.unchanged} already up to date.`;
    if (merge.updated > 0 && !window.confirm(`Import this backup?\n\n${summary}`)) return;
    actions.replaceAll(merge.problems);
    setNotice(`Imported: ${summary}${skipped}`);
  };

  return (
    <div ref={root} className="leetcode" data-screen={openId === null ? 'list' : 'problem'}>
      {saveFailed && (
        <div className="leetcode__alert" role="alert">
          <p>
            <strong>Your latest changes aren’t saved.</strong> The browser refused to store them; its storage may be
            full or blocked. Export a backup before you close this page.
          </p>
          <button type="button" className="link-button" onClick={exportBackup}>
            Export backup now
          </button>
          <button type="button" className="link-button" onClick={() => void retrySave()}>
            Try again
          </button>
        </div>
      )}
      {openId !== null && (
        <a className="leetcode__back" href={LIST_HREF}>
          <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
            <path d="M6.5 2 3.5 5l3 3" />
          </svg>
          Problems
        </a>
      )}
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
                { label: 'Import backup', onSelect: () => filePicker.current?.click() },
              ]}
            />
            <input
              ref={filePicker}
              type="file"
              accept=".json,application/json"
              aria-label="Backup file"
              hidden
              onChange={(e) => void importBackup(e)}
            />
          </div>
        </header>
      )}
      <p className="leetcode__notice" role="status">
        {notice?.text}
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
        <div className="leetcode__empty">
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
        <div className="leetcode__empty">
          <h1 tabIndex={-1}>Problem not found</h1>
          <p>This problem is no longer in your list.</p>
        </div>
      )}
      {adding && <AddProblemDialog onAdd={add} onCancel={() => setAdding(false)} />}
    </div>
  );
}
