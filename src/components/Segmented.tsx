import type { KeyboardEvent } from 'react';

const STEPS: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface Props<T extends string> {
  label: string;
  options: readonly { value: T; label: string; /** The key that does the same. */ key?: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Works like a set of radio buttons: one stop for Tab, and the arrow keys choose. */
export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
    onChange(options[next].value);
    e.currentTarget.querySelectorAll('button')[next].focus();
  };
  return (
    <div className="segmented" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={value === o.value ? 0 : -1}
          className="segmented__option"
          title={o.key && `${o.label} (${o.key})`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
