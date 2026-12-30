import { useId, useState } from 'react';
import { Dialog } from './Dialog';

interface Named {
  id: string;
  name: string;
}
interface Props {
  title: string;
  /** What it names, such as "topic". */
  what: string;
  /** All there are. No two get the same name. */
  all: readonly Named[];
  /** The one to rename, or undefined to add one. */
  item?: Named;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

/** Asks for the name of something new, or another one. */
export function NameDialog({ title, what, all, item, onSubmit, onCancel }: Props) {
  const id = useId();
  const [name, setName] = useState(item?.name ?? '');
  const [taken, setTaken] = useState(false);
  const isTaken = () => all.some((other) => other.id !== item?.id && other.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <Dialog
      title={title}
      submitLabel={item ? 'Save' : 'Add'}
      submitDisabled={!name.trim()}
      onSubmit={() => (isTaken() ? setTaken(true) : onSubmit(name.trim()))}
      onCancel={onCancel}
    >
      <div className="field">
        <label className="field__label" htmlFor={id}>
          Name
        </label>
        <input
          id={id}
          aria-invalid={taken}
          aria-describedby={taken ? `${id}-error` : undefined}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setTaken(false);
          }}
        />
        {taken && (
          <p id={`${id}-error`} className="field__error" role="alert">
            You already have a {what} with this name
          </p>
        )}
      </div>
    </Dialog>
  );
}
