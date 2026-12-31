import { useId, type ReactNode } from 'react';

export function Toggle(props: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  /** For screen readers, when the label only makes sense by what is beside it. */
  name?: string;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="toggle">
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="toggle__input"
        aria-label={props.name}
        checked={props.checked}
        disabled={props.disabled}
        onChange={(e) => props.onChange(e.target.checked)}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
      />
      <label htmlFor={id} className="toggle__label">
        {props.label}
      </label>
      {props.hint && (
        <p id={`${id}-hint`} className="toggle__hint">
          {props.hint}
        </p>
      )}
    </div>
  );
}
