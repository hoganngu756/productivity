import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';

interface Props {
  suggestion: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

/** Names the template a note is saved as. */
export function TemplateDialog({ suggestion, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(suggestion);
  return (
    <Dialog
      title="Save as template"
      submitLabel="Save"
      submitDisabled={!name.trim()}
      onSubmit={() => onSubmit(name.trim())}
      onCancel={onCancel}
    >
      <label className="field">
        <span className="field__label">Name</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
    </Dialog>
  );
}
