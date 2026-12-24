import { useLayoutEffect, useRef, useState } from 'react';
import { Dialog } from '../Dialog';
import { drawMath } from './latex';

interface Props {
  /** The formula being changed, or what a new one starts with. */
  source: string;
  isNew: boolean;
  /** Called with an empty text to remove the formula. */
  onSave: (source: string) => void;
  onCancel: () => void;
}

export function MathDialog({ source, isNew, onSave, onCancel }: Props) {
  const [text, setText] = useState(source);
  const [bad, setBad] = useState(false);
  const preview = useRef<HTMLDivElement>(null);
  const readable = useRef(true);
  useLayoutEffect(() => {
    readable.current = drawMath(preview.current!, text);
  }, [text]);

  return (
    <Dialog
      title={isNew ? 'Add math' : 'Edit math'}
      submitLabel="Save"
      submitDisabled={isNew && !text.trim()}
      onSubmit={() => (readable.current ? onSave(text.trim()) : setBad(true))}
      onCancel={onCancel}
    >
      <div className="field">
        <label className="field__label" htmlFor="math-formula">
          Formula
        </label>
        <input
          id="math-formula"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={bad}
          aria-describedby={bad ? 'math-error' : 'math-hint'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
          }}
        />
        {bad ? (
          <p id="math-error" className="field__error" role="alert">
            Something is missing in this formula, such as a closing brace or a power
          </p>
        ) : (
          <p id="math-hint" className="field__hint">
            Type it plainly: O(n log n), 2^n, x_1, sqrt(n), a &lt;= b. LaTeX works too.
          </p>
        )}
      </div>
      <div ref={preview} className="math-preview" aria-hidden="true" />
    </Dialog>
  );
}
