import { useState } from 'react';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  STATUSES,
  STATUS_LABELS,
  parseTags,
  type Problem,
  type ProblemPatch,
} from '../logic/problem';

interface Props {
  problem: Problem;
  onChange: (patch: ProblemPatch) => void;
  onDelete: () => void;
}

function formatDate(epochMs: number) {
  return new Date(epochMs).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Render with key={problem.id} so the tag draft resets when you switch problems. */
export function ProblemEditor({ problem, onChange, onDelete }: Props) {
  // Typed as text so "dp, " keeps its trailing comma while you type.
  const [tagDraft, setTagDraft] = useState(problem.tags.join(', '));

  return (
    <article className="problem-editor" aria-label="Problem notes">
      <div className="problem-editor__head">
        <input
          className="problem-editor__number"
          type="number"
          min={1}
          placeholder="#"
          aria-label="Problem number"
          value={problem.number ?? ''}
          onChange={(e) => onChange({ number: e.target.value === '' ? null : Number(e.target.value) })}
        />
        <input
          className="problem-editor__title"
          aria-label="Title"
          value={problem.title}
          onChange={(e) => onChange({ title: e.target.value })}
        />
      </div>

      <div className="problem-editor__fields">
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

        <label className="field field--inline">
          <span className="field__label">Status</span>
          <select value={problem.status} onChange={(e) => onChange({ status: e.target.value as Problem['status'] })}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field">
        <span className="field__label">Link</span>
        <span className="field__row">
          <input
            type="url"
            placeholder="https://leetcode.com/problems/…"
            value={problem.url}
            onChange={(e) => onChange({ url: e.target.value })}
          />
          {problem.url && (
            <a className="link-button" href={problem.url} target="_blank" rel="noreferrer">
              Open
            </a>
          )}
        </span>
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

      <label className="field">
        <span className="field__label">Notes</span>
        <textarea
          className="problem-editor__notes"
          rows={10}
          placeholder="Approach, key insight, complexity, what tripped you up…"
          value={problem.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
        />
      </label>

      <label className="field">
        <span className="field__label">Solution</span>
        <textarea
          className="problem-editor__code"
          rows={10}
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

      <footer className="problem-editor__footer">
        <span>
          Added {formatDate(problem.createdAt)} · Edited {formatDate(problem.updatedAt)}
        </span>
        <button
          type="button"
          className="link-button link-button--danger"
          onClick={() => {
            if (window.confirm(`Delete "${problem.title}" and its notes?`)) onDelete();
          }}
        >
          Delete
        </button>
      </footer>
    </article>
  );
}
