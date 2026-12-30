import { useState } from 'react';
import { Dialog } from '../../../components/Dialog';
import { extensionOf } from '../../../lib/attachments';
import { useStoredFile } from '../../../lib/useStoredFile';
import { isPinnedFile, todoName, type Todo } from '../logic/todo';

interface Props {
  todo: Todo;
  /** The other notes on its board. */
  others: Todo[];
  /** The ids of those it is connected to. */
  linked: string[];
  onSubmit: (linked: string[]) => void;
  onCancel: () => void;
}

/** With more notes than this, there is a search. */
const FEW = 8;

function Look({ todo }: { todo: Todo }) {
  const picture = todo.files.find((file) => file.picture)?.picture;
  const url = useStoredFile(picture?.id);
  return (
    <span className="connect__look" data-color={todo.color} aria-hidden="true">
      {url ? <img src={url} alt="" /> : isPinnedFile(todo) && extensionOf(todo.files[0].name).slice(0, 4)}
    </span>
  );
}

/** Asks which notes a string should go to. */
export function ConnectDialog({ todo, others, linked, onSubmit, onCancel }: Props) {
  const [picked, setPicked] = useState(linked);
  const [query, setQuery] = useState('');
  // Not by what you tick meanwhile, which would move them under the mouse.
  const [sorted] = useState(() => [...others].sort((a, b) => Number(linked.includes(b.id)) - Number(linked.includes(a.id))));
  const wanted = query.trim().toLowerCase();
  const found = sorted.filter((t) => [todoName(t), ...t.files.map((file) => file.name)].some((name) => name.toLowerCase().includes(wanted)));
  const same = picked.length === linked.length && picked.every((id) => linked.includes(id));
  return (
    <Dialog title={`Connect “${todoName(todo)}”`} submitLabel="Save" submitDisabled={same} onSubmit={() => onSubmit(picked)} onCancel={onCancel}>
      {others.length > FEW && (
        <input
          type="search"
          className="connect-search"
          aria-label="Search notes"
          placeholder="Search notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // It would save.
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        />
      )}
      <div className="repeat connect" role="group" aria-label="Notes to connect it to">
        {found.map((other) => (
          <label key={other.id} className="repeat__option">
            <input
              type="checkbox"
              checked={picked.includes(other.id)}
              onChange={() => setPicked((ids) => (ids.includes(other.id) ? ids.filter((id) => id !== other.id) : [...ids, other.id]))}
            />
            <Look todo={other} />
            <span className="connect__name">{todoName(other)}</span>
          </label>
        ))}
        {found.length === 0 && wanted && <p>No notes match this search.</p>}
      </div>
    </Dialog>
  );
}
