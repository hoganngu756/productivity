import { useEffect, useState } from 'react';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  STATUSES,
  STATUS_LABELS,
  displayTitle,
  parseTags,
  type Problem,
  type ProblemPatch,
} from '../logic/problem';
import { LinkField } from './LinkField';

interface Props {
  problem: Problem;
  onChange: (patch: ProblemPatch) => void;
  onDelete: () => void;
}

function formatDate(epochMs: number) {
  return new Date(epochMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "just now", "5 min ago", "3 h ago", then the date. */
export function formatEdited(epochMs: number, now: number): string {
  const minutes = Math.floor((now - epochMs) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  return formatDate(epochMs);
}

/** The current time, refreshed every 30 s, so "edited 5 min ago" stays true while the page sits open. */
function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** Render with key={problem.id} so the tag draft resets when you switch problems. */
export function ProblemEditor({ problem, onChange, onDelete }: Props) {
  // Typed as text so "dp, " keeps its trailing comma while you type.
  const [tagDraft, setTagDraft] = useState(problem.tags.join(', '));
  // Re-render on edits too, so "just now" shows straight after typing.
  const now = Math.max(useNow(), problem.updatedAt);

  return (
    <article className="problem-editor" aria-label="Problem notes">
      <header className="problem-editor__header">
        <div className="problem-editor__head">
          <input
            className="problem-editor__number"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="#"
            aria-label="Problem number"
            value={problem.number ?? ''}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '');
              onChange({ number: digits === '' ? null : Number(digits) });
            }}
          />
          {/* A one-row textarea so long titles wrap instead of being cut off. Enter does nothing. */}
          <textarea
            className="problem-editor__title"
            aria-label="Title"
            placeholder="Untitled"
            rows={1}
            value={problem.title}
            onChange={(e) => onChange({ title: e.target.value.replace(/\s*\n\s*/g, ' ') })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault();
            }}
          />
        </div>
        <p className="problem-editor__saved">
          Saved · edited {formatEdited(problem.updatedAt, now)}
        </p>
      </header>

      <div className="problem-editor__props">
        <span className="field__label" aria-hidden="true">
          Difficulty
        </span>
        <div className="segmented" role="radiogroup" aria-label="Difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={problem.difficulty === d}
              className="segmented__option"
              data-difficulty={d}
              onClick={() => onChange({ difficulty: d })}
            >
              {DIFFICULTY_LABELS[d]}
            </button>
          ))}
        </div>

        <span className="field__label" aria-hidden="true">
          Status
        </span>
        <div className="segmented segmented--wrap" role="radiogroup" aria-label="Status">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              role="radio"
              aria-checked={problem.status === st}
              className="segmented__option"
              data-status={st}
              onClick={() => onChange({ status: st })}
            >
              {STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <span className="field__label" aria-hidden="true">
          Link
        </span>
        <LinkField url={problem.url} onChange={(url) => onChange({ url })} />
      </div>

      <hr className="problem-editor__rule" />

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

      <label className="field">
        <span className="field__label">Notes</span>
        <textarea
          className="problem-editor__notes"
          rows={6}
          placeholder="Approach, key insight, complexity, what tripped you up…"
          value={problem.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field__label">Solution</span>
        <textarea
          className="problem-editor__code"
          rows={5}
          spellCheck={false}
          placeholder="Paste your code"
          value={problem.solution}
          onChange={(e) => onChange({ solution: e.target.value })}
          onKeyDown={(e) => {
            // Tab indents instead of leaving the box.
            if (e.key !== 'Tab' || e.shiftKey) return;
            e.preventDefault();
            const el = e.currentTarget;
            const { selectionStart: start, selectionEnd: end, value } = el;
            onChange({ solution: value.slice(0, start) + '    ' + value.slice(end) });
            requestAnimationFrame(() => el.setSelectionRange(start + 4, start + 4));
          }}
        />
      </label>

      <hr className="problem-editor__rule" />

      <footer className="problem-editor__footer">
        <span>Added {formatDate(problem.createdAt)}</span>
        <button
          type="button"
          className="link-button link-button--danger problem-editor__delete"
          onClick={() => {
            if (window.confirm(`Delete "${displayTitle(problem)}" and its notes?`)) onDelete();
          }}
        >
          Delete problem
        </button>
      </footer>
    </article>
  );
}
