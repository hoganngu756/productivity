import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import {
  LANGUAGES,
  LANGUAGE_LABELS,
  createSolution,
  moveSolution,
  nextSolutionName,
  solutionName,
  type Language,
  type Solution,
} from '../logic/problem';
import { CodeField } from './CodeField';

/** A private type, so dropping a tab on a text field or the code editor doesn't insert anything. */
const DRAG_TYPE = 'application/x-solution-tab';

interface Props {
  /** Never empty. */
  solutions: Solution[];
  onChange: (solutions: Solution[]) => void;
  /** Called when a language is picked, so new problems can start with it. */
  onLanguagePicked: (language: Language) => void;
}

/** One tab per solution (brute force, optimal, …), each with its own complexity, approach and code. */
export function SolutionsField({ solutions, onChange, onLanguagePicked }: Props) {
  const [selectedId, setSelectedId] = useState(solutions[0].id);
  const index = Math.max(0, solutions.findIndex((s) => s.id === selectedId));
  const current = solutions[index];

  const tabs = useRef<HTMLDivElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  /** Where focus goes once the next render is on screen. */
  const focusNext = useRef<'tab' | 'name' | null>(null);
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'tab') tabs.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    if (target === 'name') {
      nameInput.current?.focus();
      // Selected, so typing replaces the suggested name.
      nameInput.current?.select();
    }
  });

  const update = (patch: Partial<Omit<Solution, 'id'>>) =>
    onChange(solutions.map((s) => (s.id === current.id ? { ...s, ...patch } : s)));

  const add = () => {
    const solution = createSolution(nextSolutionName(solutions), current.language);
    onChange([...solutions, solution]);
    setSelectedId(solution.id);
    focusNext.current = 'name';
  };

  const remove = () => {
    const hasContent = [current.code, current.approach, current.time, current.space].some((text) => text.trim());
    if (hasContent && !window.confirm(`Delete the solution "${solutionName(current)}" and its code?`)) return;
    const rest = solutions.filter((s) => s.id !== current.id);
    onChange(rest);
    setSelectedId(rest[Math.max(0, index - 1)].id);
    focusNext.current = 'tab';
  };

  const [moved, setMoved] = useState('');
  const move = (from: number, to: number) => {
    if (to === from || to < 0 || to >= solutions.length) return;
    onChange(moveSolution(solutions, from, to));
    setMoved(`${solutionName(solutions[from])} moved to position ${to + 1} of ${solutions.length}`);
  };

  /** The tab being dragged, and the gap it would drop into: 0 is before the first tab. */
  const [drag, setDrag] = useState<{ from: number; gap: number | null } | null>(null);
  const onDragOver = (e: DragEvent, i: number) => {
    if (!drag) return;
    e.preventDefault();
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const gap = e.clientX < left + width / 2 ? i : i + 1;
    if (gap !== drag.gap) setDrag({ ...drag, gap });
  };
  const onDrop = (e: DragEvent) => {
    if (!drag) return;
    e.preventDefault();
    // Taking the tab out shifts every later gap down by one.
    if (drag.gap !== null) move(drag.from, drag.gap > drag.from ? drag.gap - 1 : drag.gap);
    setDrag(null);
  };
  const dropSide = (i: number) => {
    if (!drag || drag.gap === null || drag.gap === drag.from || drag.gap === drag.from + 1) return undefined;
    if (drag.gap === i) return 'before';
    return drag.gap === solutions.length && i === solutions.length - 1 ? 'after' : undefined;
  };

  const onTabKey = (e: KeyboardEvent) => {
    const last = solutions.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    setSelectedId(solutions[target].id);
    focusNext.current = 'tab';
  };

  return (
    <section className="solutions" aria-label="Solutions">
      <span className="field__label" aria-hidden="true">
        Solutions
      </span>
      <div className="solutions__bar">
        <div ref={tabs} className="solutions__tabs" role="tablist" aria-label="Solutions" onKeyDown={onTabKey}>
          {solutions.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              id={`solution-tab-${s.id}`}
              aria-selected={s.id === current.id}
              aria-controls="solution-panel"
              tabIndex={s.id === current.id ? 0 : -1}
              className="solutions__tab"
              title={solutionName(s)}
              onClick={() => setSelectedId(s.id)}
              draggable={solutions.length > 1}
              data-dragging={drag?.from === i || undefined}
              data-drop={dropSide(i)}
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, s.id);
                e.dataTransfer.effectAllowed = 'move';
                setDrag({ from: i, gap: null });
              }}
              onDragOver={(e) => onDragOver(e, i)}
              onDragLeave={() => setDrag((d) => d && { ...d, gap: null })}
              onDrop={onDrop}
              onDragEnd={() => setDrag(null)}
            >
              {solutionName(s)}
            </button>
          ))}
        </div>
        <button type="button" className="solutions__add" aria-label="Add solution" onClick={add}>
          + Add
        </button>
      </div>

      <div
        id="solution-panel"
        role="tabpanel"
        aria-labelledby={`solution-tab-${current.id}`}
        className="solutions__panel"
      >
        <div className="solutions__facts">
          <label className="field">
            <span className="field__label">Name</span>
            <input
              ref={nameInput}
              placeholder="Untitled"
              value={current.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label className="field">
            <span className="field__label">Time</span>
            <input placeholder="O(n)" value={current.time} onChange={(e) => update({ time: e.target.value })} />
          </label>
          <label className="field">
            <span className="field__label">Space</span>
            <input placeholder="O(1)" value={current.space} onChange={(e) => update({ space: e.target.value })} />
          </label>
        </div>

        <label className="field">
          <span className="field__label">Approach</span>
          <textarea
            className="solutions__approach"
            rows={2}
            placeholder="The idea in a line or two"
            value={current.approach}
            onChange={(e) => update({ approach: e.target.value })}
          />
        </label>

        <div className="field">
          <div className="problem-editor__code-head">
            <span className="field__label" aria-hidden="true">
              Code
            </span>
            <select
              aria-label="Solution language"
              value={current.language}
              onChange={(e) => {
                const language = e.target.value as Language;
                update({ language });
                onLanguagePicked(language);
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LANGUAGE_LABELS[l]}
                </option>
              ))}
            </select>
          </div>
          <CodeField
            key={current.id}
            value={current.code}
            language={current.language}
            onChange={(code) => update({ code })}
          />
        </div>

        {solutions.length > 1 && (
          <div className="solutions__actions">
            {/* aria-disabled, not disabled: a disabled button would drop keyboard focus at the end of the row. */}
            <button
              type="button"
              className="link-button"
              aria-disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              ← Move left
            </button>
            <button
              type="button"
              className="link-button"
              aria-disabled={index === solutions.length - 1}
              onClick={() => move(index, index + 1)}
            >
              Move right →
            </button>
            <button type="button" className="link-button link-button--danger solutions__delete" onClick={remove}>
              Delete solution
            </button>
            <span className="visually-hidden" role="status">
              {moved}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
