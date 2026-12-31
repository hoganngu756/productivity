import { useEffect, useRef } from 'react';
import { fieldOf } from '../../../lib/keys';
import { sanitizeEvents, type CalendarEvent } from '../../events';
import { isBlank, sanitizeTodos, type Todo } from '../logic/todo';

export type Item = { task: Todo } | { tasks: Todo[] } | { event: CalendarEvent };

/** Our own kind of copy, beside the text for other apps. */
const TYPE = 'application/x-study-desk';

/** Another page can put anything there. */
function itemIn(clipboard: DataTransfer): Item | null {
  try {
    const { task, tasks, event } = JSON.parse(clipboard.getData(TYPE)) as { task?: unknown; tasks?: unknown; event?: unknown };
    const several = sanitizeTodos(tasks).filter((t) => !isBlank(t));
    if (several.length > 0) return { tasks: several };
    const [todo] = sanitizeTodos([task]);
    if (todo?.title.trim() || todo?.files.length) return { task: todo };
    const [happens] = sanitizeEvents([event]);
    return happens ? { event: happens } : null;
  } catch {
    return null;
  }
}

interface Options {
  /** Null while copying is up to the browser. */
  selected: () => Item | null;
  /** What it is as text. */
  textOf: (item: Item) => string;
  /** Return false when it has to stay. */
  onCut: (item: Item) => boolean;
  /** Return false where it can't go. */
  onPaste: (item: Item) => boolean;
}

/** Copies, cuts and pastes whole tasks and events, with the clipboard of the computer. */
export function useCopies(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    const onTake = (e: ClipboardEvent) => {
      const { selected, textOf, onCut } = latest.current;
      if (e.defaultPrevented || !e.clipboardData || fieldOf(e.target)) return;
      if (window.getSelection()?.isCollapsed === false) return;
      const item = selected();
      if (!item || (e.type === 'cut' && !onCut(item))) return;
      e.clipboardData.setData('text/plain', textOf(item));
      e.clipboardData.setData(TYPE, JSON.stringify(item));
      e.preventDefault();
    };
    const onPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || !e.clipboardData || fieldOf(e.target)) return;
      const item = itemIn(e.clipboardData);
      if (item && latest.current.onPaste(item)) e.preventDefault();
    };
    document.addEventListener('copy', onTake);
    document.addEventListener('cut', onTake);
    document.addEventListener('paste', onPaste);
    return () => {
      document.removeEventListener('copy', onTake);
      document.removeEventListener('cut', onTake);
      document.removeEventListener('paste', onPaste);
    };
  }, []);
}
