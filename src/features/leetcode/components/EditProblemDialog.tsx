import { useState } from 'react';
import { normalizeUrl, type Problem, type ProblemPatch } from '../logic/problem';
import { Dialog } from '../../../components/Dialog';

interface Props {
  problem: Problem;
  onSave: (patch: ProblemPatch) => void;
  onCancel: () => void;
}

export function EditProblemDialog({ problem, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(problem.title);
  const [number, setNumber] = useState(String(problem.number ?? ''));
  const [link, setLink] = useState(problem.url);
  const [badLink, setBadLink] = useState(false);

  const save = () => {
    const url = normalizeUrl(link);
    if (url === null) return setBadLink(true);
    onSave({ title: title.trim(), number: number === '' ? null : Number(number), url });
  };

  return (
    <Dialog title="Edit title and link" submitLabel="Save" onSubmit={save} onCancel={onCancel}>
      <label className="field">
        <span className="field__label">Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span className="field__label">Number</span>
        <input inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />
      </label>
      <div className="field">
        <label className="field__label" htmlFor="problem-link">
          Link
        </label>
        <input
          id="problem-link"
          inputMode="url"
          aria-invalid={badLink}
          aria-describedby={badLink ? 'problem-link-error' : undefined}
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            setBadLink(false);
          }}
        />
        {badLink && (
          <p id="problem-link-error" className="field__error" role="alert">
            Enter a web address, like leetcode.com/problems/two-sum
          </p>
        )}
      </div>
    </Dialog>
  );
}
