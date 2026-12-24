import { useState } from 'react';
import { Dialog } from '../Dialog';
import { normalizeUrl } from '../../lib/url';

interface Props {
  /** The link being changed, or empty for a new one. */
  url: string;
  /** Called with an empty address to remove the link. */
  onSave: (url: string) => void;
  onCancel: () => void;
}

export function LinkDialog({ url, onSave, onCancel }: Props) {
  const [text, setText] = useState(url);
  const [bad, setBad] = useState(false);
  const save = () => {
    const next = normalizeUrl(text);
    if (next === null) setBad(true);
    else onSave(next);
  };
  return (
    <Dialog
      title={url ? 'Edit link' : 'Add link'}
      submitLabel="Save"
      submitDisabled={!url && !text.trim()}
      onSubmit={save}
      onCancel={onCancel}
    >
      <div className="field">
        <label className="field__label" htmlFor="rich-text-link">
          Web address
        </label>
        <input
          id="rich-text-link"
          inputMode="url"
          aria-invalid={bad}
          aria-describedby={bad ? 'rich-text-link-error' : url ? 'rich-text-link-hint' : undefined}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setBad(false);
          }}
        />
        {bad ? (
          <p id="rich-text-link-error" className="field__error" role="alert">
            Enter a web address, like example.com
          </p>
        ) : (
          url && (
            <p id="rich-text-link-hint" className="field__hint">
              Clear it to remove the link
            </p>
          )
        )}
      </div>
    </Dialog>
  );
}
