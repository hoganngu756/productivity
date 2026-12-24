import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Menu } from '../../../components/Menu';
import { useDragOrder } from '../../../components/useDragOrder';
import {
  LANGUAGES,
  LANGUAGE_LABELS,
  createSolution,
  formatComplexity,
  moveSolution,
  nextSolutionName,
  solutionName,
  type Language,
  type Solution,
} from '../logic/problem';
import { finishJump, untilNextAction, useJump, whenShown } from '../../../lib/jump';
import { CodeField } from './CodeField';

interface Props {
  /** The problem's key, for a search to jump here. */
  page: string;
  /** Never empty. */
  solutions: Solution[];
  onChange: (solutions: Solution[]) => void;
  /** Called when a language is picked, so new problems can start with it. */
  onLanguagePicked: (language: Language) => void;
}

/** A tab per solution (brute force, optimal, …) with its running time, over the chosen one's fields. */
export function SolutionsField({ page, solutions, onChange, onLanguagePicked }: Props) {
  const [selectedId, setSelectedId] = useState(solutions[0].id);
  const index = Math.max(0, solutions.findIndex((s) => s.id === selectedId));
  const current = solutions[index];

  const approach = useRef<HTMLTextAreaElement>(null);
  useJump(page, (jump) => {
    const target = solutions.find((s) => jump.place.startsWith(`${page}/${s.id}/`));
    if (!target) return;
    setSelectedId(target.id);
    if (jump.place !== `${page}/${target.id}/approach`) return;
    whenShown(
      () => approach.current ?? undefined,
      () => {
        finishJump(jump);
        const el = approach.current!;
        el.scrollIntoView?.({ block: 'center' });
        el.classList.add('found');
        untilNextAction(() => el.classList.remove('found'));
      },
    );
  });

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

  const dragProps = useDragOrder({
    type: 'application/x-solution-tab',
    direction: 'horizontal',
    count: solutions.length,
    onMove: move,
  });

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
              {...dragProps(i)}
            >
              <span className="solutions__name">{solutionName(s)}</span>{' '}
              {s.time.trim() && <span className="solutions__time">{formatComplexity(s.time)}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="button" onClick={add}>
          Add solution
        </button>
        {solutions.length > 1 && (
          <Menu
            label="Solution options"
            items={[
              { label: 'Move left', disabled: index === 0, onSelect: () => move(index, index - 1) },
              { label: 'Move right', disabled: index === solutions.length - 1, onSelect: () => move(index, index + 1) },
              { label: 'Delete solution', danger: true, onSelect: remove },
            ]}
          />
        )}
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
          <label className="field">
            <span className="field__label">Language</span>
            <select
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
          </label>
        </div>

        <label className="field">
          <span className="field__label">Approach</span>
          <textarea
            ref={approach}
            className="solutions__approach"
            rows={2}
            placeholder="The idea in a line or two"
            value={current.approach}
            onChange={(e) => update({ approach: e.target.value })}
          />
        </label>

        <div className="field">
          <span className="field__label" aria-hidden="true">
            Code
          </span>
          <CodeField
            key={current.id}
            place={`${page}/${current.id}/code`}
            value={current.code}
            language={current.language}
            onChange={(code) => update({ code })}
          />
        </div>
        {solutions.length > 1 && (
          <span className="visually-hidden" role="status">
            {moved}
          </span>
        )}
      </div>
    </section>
  );
}
