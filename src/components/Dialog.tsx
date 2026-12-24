import { useId, type FormEvent, type ReactNode } from 'react';
import { useModal } from './useModal';

interface Props {
  title: string;
  submitLabel: string;
  submitDisabled?: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  children: ReactNode;
}

/** A modal form. Escape and Cancel close it; focus goes back to where it was. */
export function Dialog({ title, submitLabel, submitDisabled, onSubmit, onCancel, children }: Props) {
  const titleId = useId();

  return (
    <dialog
      {...useModal(onCancel)}
      className="dialog"
      aria-labelledby={titleId}
    >
      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <h2 id={titleId} className="dialog__title">
          {title}
        </h2>
        {children}
        <div className="dialog__buttons">
          <button type="button" className="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="button button--primary" disabled={submitDisabled}>
            {submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
