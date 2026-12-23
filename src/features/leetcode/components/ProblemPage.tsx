import { useState, type KeyboardEvent } from 'react';
import { useNow } from '../hooks/useNow';
import { formatEdited } from '../logic/edited';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  STATUSES,
  STATUS_LABELS,
  displayTitle,
  normalizeUrl,
  parseTags,
  type Difficulty,
  type Language,
  type Problem,
  type ProblemPatch,
  type Status,
} from '../logic/problem';
import { EditProblemDialog } from './EditProblemDialog';
import { Menu } from './Menu';
import { SolutionsField } from './SolutionsField';

interface Props {
  problem: Problem;
  /** False when the browser refused to store the latest changes. */
  saved: boolean;
  onChange: (patch: ProblemPatch) => void;
  onLanguagePicked: (language: Language) => void;
  onDelete: () => void;
}

const TABS = ['notes', 'solutions'] as const;
type Tab = (typeof TABS)[number];

/** One problem: its properties, then notes or solutions. Render with key={problem.id}. */
export function ProblemPage({ problem, saved, onChange, onLanguagePicked, onDelete }: Props) {
  const [tab, setTab] = useState<Tab>('notes');
  // Mounted on first visit and then kept, so the chosen solution and its undo history survive a look at the notes.
  const [solutionsVisited, setSolutionsVisited] = useState(false);
  const [editing, setEditing] = useState(false);
  const show = (next: Tab) => {
    setTab(next);
    if (next === 'solutions') setSolutionsVisited(true);
  };
  const onTabKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 'notes' : e.key === 'End' ? 'solutions' : tab === 'notes' ? 'solutions' : 'notes';
    show(next);
    e.currentTarget.querySelector<HTMLElement>(`#problem-tab-${next}`)?.focus();
  };

  // Typed as text so "dp, " keeps its trailing comma while you type.
  const [tagDraft, setTagDraft] = useState(problem.tags.join(', '));
  const [seenTags, setSeenTags] = useState(problem.tags);
  if (seenTags !== problem.tags) {
    setSeenTags(problem.tags);
    // Changed by an import or another tab, not by typing here.
    if (parseTags(tagDraft).join() !== problem.tags.join()) setTagDraft(problem.tags.join(', '));
  }

  // Re-render on edits too, so "just now" shows straight after typing.
  const now = Math.max(useNow(), problem.updatedAt);
  const href = normalizeUrl(problem.url);
  const isLeetCode = /^https?:\/\/([\w-]+\.)*leetcode\.(com|cn)\//.test(href ?? '');

  return (
    <article className="problem">
      <header className="page-head">
        <h1 tabIndex={-1}>
          {problem.number != null && `${problem.number}. `}
          {displayTitle(problem)}
        </h1>
        <div className="page-head__actions">
          {href && (
            <a className="button" href={href} target="_blank" rel="noreferrer">
              {isLeetCode ? 'Open on LeetCode' : 'Open link'}
            </a>
          )}
          <Menu
            label="Problem options"
            items={[
              { label: 'Edit title and link', onSelect: () => setEditing(true) },
              {
                label: 'Delete problem',
                danger: true,
                onSelect: () => {
                  if (window.confirm(`Delete "${displayTitle(problem)}" with its notes and solutions?`)) onDelete();
                },
              },
            ]}
          />
        </div>
      </header>

      <div className="problem__properties">
        <label className="field">
          <span className="field__label">Difficulty</span>
          <select value={problem.difficulty} onChange={(e) => onChange({ difficulty: e.target.value as Difficulty })}>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABELS[d]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Status</span>
          <select value={problem.status} onChange={(e) => onChange({ status: e.target.value as Status })}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Tags</span>
          <input
            placeholder="two pointers, hash map"
            value={tagDraft}
            onChange={(e) => {
              setTagDraft(e.target.value);
              onChange({ tags: parseTags(e.target.value) });
            }}
          />
        </label>
      </div>

      <div className="tabs" role="tablist" aria-label="Problem" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`problem-tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`problem-panel-${t}`}
            tabIndex={tab === t ? 0 : -1}
            className="tabs__tab"
            onClick={() => show(t)}
          >
            {t === 'notes' ? 'Notes' : 'Solutions'}
            {t === 'solutions' && (
              <>
                {' '}
                <span className="tabs__count">{problem.solutions.length}</span>
              </>
            )}
          </button>
        ))}
      </div>

      <div id="problem-panel-notes" role="tabpanel" aria-labelledby="problem-tab-notes" hidden={tab !== 'notes'}>
        <textarea
          className="problem__notes"
          aria-label="Notes"
          placeholder="The key insight, what tripped you up, what to remember"
          value={problem.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </div>
      <div
        id="problem-panel-solutions"
        role="tabpanel"
        aria-labelledby="problem-tab-solutions"
        hidden={tab !== 'solutions'}
      >
        {solutionsVisited && (
          <SolutionsField
            solutions={problem.solutions}
            onChange={(solutions) => onChange({ solutions })}
            onLanguagePicked={onLanguagePicked}
          />
        )}
      </div>

      <p className="problem__saved">
        {saved ? 'Saved' : 'Not saved'}, last edited {formatEdited(problem.updatedAt, now)}
      </p>

      {editing && (
        <EditProblemDialog
          problem={problem}
          onCancel={() => setEditing(false)}
          onSave={(patch) => {
            onChange(patch);
            setEditing(false);
          }}
        />
      )}
    </article>
  );
}
