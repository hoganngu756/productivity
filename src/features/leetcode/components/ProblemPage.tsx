import { useRef, useState } from 'react';
import { BackLink } from '../../../components/BackLink';
import { LinkedFrom } from '../../../components/LinkedFrom';
import { Menu } from '../../../components/Menu';
import { useNoteFontItems } from '../../../components/richText/noteFontItems';
import { RichTextField } from '../../../components/richText/RichTextField';
import { Tabs, tabPanelProps } from '../../../components/Tabs';
import { formatEdited } from '../../../lib/edited';
import { useJump } from '../../../lib/jump';
import { pageKey } from '../../../lib/pages';
import { useNow } from '../../../lib/useNow';
import { LIST_HREF } from '../hooks/useOpenProblem';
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
import { PATTERNS, PATTERN_LABELS, patternFromTags, type Pattern } from '../logic/pattern';
import { EditProblemDialog } from './EditProblemDialog';
import { SolutionsField } from './SolutionsField';

interface Props {
  problem: Problem;
  /** False when the browser refused to store the latest changes. */
  saved: boolean;
  onChange: (patch: ProblemPatch) => void;
  onLanguagePicked: (language: Language) => void;
  onDelete: () => void;
}

type Tab = 'notes' | 'solutions';

/** One problem: its properties, then notes or solutions. Render with key={problem.id}. */
export function ProblemPage({ problem, saved, onChange, onLanguagePicked, onDelete }: Props) {
  const page = pageKey({ kind: 'problem', id: problem.id });
  const fonts = useNoteFontItems();
  const [tab, setTab] = useState<Tab>('notes');
  // Mounted on first visit and then kept, so the chosen solution and its undo history survive a look at the notes.
  const [solutionsVisited, setSolutionsVisited] = useState(false);
  const [editing, setEditing] = useState(false);
  const show = (next: Tab) => {
    setTab(next);
    if (next === 'solutions') setSolutionsVisited(true);
  };
  useJump(page, (jump) => show(jump.place === page ? 'notes' : 'solutions'));
  // Typed as text so "dp, " keeps its trailing comma while you type.
  const [tagDraft, setTagDraft] = useState(problem.tags.join(', '));
  const tagsBefore = useRef(problem.tags);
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
      <div className="problem__bar">
        <BackLink href={LIST_HREF}>Problems</BackLink>
        <p className="page__saved">
          {saved ? 'Saved' : 'Not saved'}, last edited {formatEdited(problem.updatedAt, now)}
        </p>
      </div>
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
              ...fonts,
              { label: 'Edit title and link', group: '', onSelect: () => setEditing(true) },
              { label: 'Delete problem', group: '', danger: true, onSelect: onDelete },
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
          <span className="field__label">Pattern</span>
          <select value={problem.pattern ?? ''} onChange={(e) => onChange({ pattern: (e.target.value || null) as Pattern | null })}>
            <option value="">No pattern</option>
            {PATTERNS.map((pattern) => (
              <option key={pattern} value={pattern}>
                {PATTERN_LABELS[pattern]}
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
            onFocus={() => (tagsBefore.current = problem.tags)}
            onBlur={() => {
              const pattern = patternFromTags(problem.tags);
              if (!problem.pattern && pattern && tagsBefore.current !== problem.tags) onChange({ pattern });
            }}
          />
        </label>
      </div>

      <Tabs
        label="Problem"
        idPrefix="problem"
        tabs={[
          { id: 'notes', label: 'Notes' },
          { id: 'solutions', label: 'Solutions', count: problem.solutions.length },
        ]}
        selected={tab}
        onSelect={show}
      />

      <div {...tabPanelProps('problem', 'notes', tab)}>
        <RichTextField
          label="Notes"
          placeholder="The key insight, what tripped you up, what to remember"
          text={problem.notes}
          doc={problem.notesDoc}
          page={page}
          onChange={({ text, doc }) => onChange({ notes: text, notesDoc: doc })}
        />
      </div>
      <div {...tabPanelProps('problem', 'solutions', tab)}>
        {solutionsVisited && (
          <SolutionsField
            page={page}
            solutions={problem.solutions}
            onChange={(solutions) => onChange({ solutions })}
            onLanguagePicked={onLanguagePicked}
          />
        )}
      </div>

      <LinkedFrom page={page} />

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
