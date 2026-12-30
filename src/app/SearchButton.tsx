import { useEffect, useMemo, useState } from 'react';
import { eventEntries, type CalendarEvent } from '../features/events';
import { problemEntries, type Problem } from '../features/leetcode';
import { noteEntries, type Note, type Topic } from '../features/notes';
import { todoEntries, type Board, type Todo } from '../features/todo';
import { SearchDialog } from './SearchDialog';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

interface Props {
  topics: Topic[];
  notes: Note[];
  problems: Problem[];
  todos: Todo[];
  boards: Board[];
  events: CalendarEvent[];
}

/** Opens the search from the header, or with ⌘K (Ctrl+K elsewhere) from anywhere. */
export function SearchButton(props: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
      if (!mod || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k') return;
      // Browsers use it for their address bar.
      e.preventDefault();
      if (e.repeat) return;
      if (open) setOpen(false);
      else if (!document.querySelector('dialog[open], [aria-modal="true"]')) setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <button type="button" className="search-button" aria-label="Search everything" onClick={() => setOpen(true)}>
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="m12.7 12.7 4.3 4.3" />
        </svg>
        <span>Search</span>
        <kbd>{isMac ? '⌘K' : 'Ctrl+K'}</kbd>
      </button>
      {open && <OpenSearch {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Collects what can be found only while the search is open. */
function OpenSearch({ topics, notes, problems, todos, boards, events, onClose }: Props & { onClose: () => void }) {
  const entries = useMemo(
    () => [...noteEntries(notes, topics), ...problemEntries(problems), ...todoEntries(todos, boards), ...eventEntries(events)],
    [topics, notes, problems, todos, boards, events],
  );
  return <SearchDialog entries={entries} onClose={onClose} />;
}
