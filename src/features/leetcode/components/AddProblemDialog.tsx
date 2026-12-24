import { useState } from 'react';
import { parseProblemInput, type ParsedInput } from '../logic/problem';
import { Dialog } from '../../../components/Dialog';

interface Props {
  onAdd: (fields: ParsedInput) => void;
  onCancel: () => void;
}

export function AddProblemDialog({ onAdd, onCancel }: Props) {
  const [text, setText] = useState('');
  const parsed = parseProblemInput(text);
  return (
    <Dialog
      title="Add problem"
      submitLabel="Add problem"
      submitDisabled={!parsed}
      onSubmit={() => parsed && onAdd(parsed)}
      onCancel={onCancel}
    >
      <div className="field">
        <label className="field__label" htmlFor="add-problem">
          LeetCode link or title
        </label>
        <input id="add-problem" aria-describedby="add-problem-hint" value={text} onChange={(e) => setText(e.target.value)} />
        <p id="add-problem-hint" className="field__hint">
          For example, leetcode.com/problems/two-sum or 1. Two Sum
        </p>
      </div>
    </Dialog>
  );
}
