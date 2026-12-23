import { useEffect, useRef, useState } from 'react';
import { normalizeUrl } from '../logic/problem';

interface Props {
  url: string;
  onChange: (url: string) => void;
}

/** Shows a saved link as a link, and an input when there is none, it's being edited, or it isn't valid. */
export function LinkField({ url, onChange }: Props) {
  const href = normalizeUrl(url);
  const [editing, setEditing] = useState(false);
  // Saved on Enter or blur, not per keystroke, so half-typed links are never stored.
  const [draft, setDraft] = useState(url);
  const [invalid, setInvalid] = useState(href === null);
  const editButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (!returnFocus.current) return;
    returnFocus.current = false;
    editButton.current?.focus();
  });

  const commit = () => {
    const next = normalizeUrl(draft);
    setInvalid(next === null);
    if (next === null) return;
    setDraft(next);
    setEditing(false);
    if (next !== url) onChange(next);
  };

  if (href && !editing) {
    return (
      <span className="problem-editor__link">
        <a href={href} target="_blank" rel="noreferrer" title="Open link">
          {href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
        </a>
        <button
          ref={editButton}
          type="button"
          className="link-button"
          onClick={() => {
            setDraft(url);
            setEditing(true);
          }}
        >
          Edit link
        </button>
      </span>
    );
  }

  return (
    <div>
      <input
        type="url"
        aria-label="Link"
        aria-invalid={invalid}
        aria-describedby={invalid ? 'problem-link-error' : undefined}
        placeholder="https://leetcode.com/problems/…"
        autoFocus={editing}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            // Focus moves to "Edit link" during this keypress, which would otherwise click it.
            e.preventDefault();
            returnFocus.current = !!normalizeUrl(draft);
            commit();
          } else if (e.key === 'Escape') {
            returnFocus.current = !!href;
            setDraft(url);
            setInvalid(href === null);
            setEditing(false);
          }
        }}
      />
      {invalid && (
        <p id="problem-link-error" className="problem-editor__error" role="alert">
          Not saved. Enter a web address, like leetcode.com/problems/two-sum
        </p>
      )}
    </div>
  );
}
