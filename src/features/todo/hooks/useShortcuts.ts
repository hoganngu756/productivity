import { useEffect, useRef, type RefObject } from 'react';
import { isMac, withMod } from '../../../lib/keys';

const NOT_TEXT = ['checkbox', 'radio', 'button', 'file', 'color', 'range'];
/** The field you're typing in, if that is what has the keys. */
const fieldOf = (target: EventTarget | null) => {
  if (target instanceof HTMLInputElement && NOT_TEXT.includes(target.type)) return null;
  return target instanceof Element ? target.closest<HTMLElement>('input, textarea, select, [contenteditable="true"]') : null;
};

interface Options {
  /** What has to be in view for the keys to work. */
  root: RefObject<HTMLElement | null>;
  /** By key. Without ⌘ or Ctrl, and not while you type. */
  keys: Record<string, (() => void) | undefined>;
  /** Return false when there is nothing to undo, or when it is up to the field you're in. */
  onUndo: (way: 'undo' | 'redo', field: HTMLElement | null) => boolean;
}

/** Keys for the whole page, except while a window or menu is open. */
export function useShortcuts(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { root, keys, onUndo } = latest.current;
      if (e.defaultPrevented || e.isComposing || e.altKey) return;
      if (!root.current || root.current.closest('[hidden]') || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      const field = fieldOf(e.target);
      if (withMod(e)) {
        const way = key === 'z' ? (e.shiftKey ? 'redo' : 'undo') : key === 'y' && !isMac && !e.shiftKey ? 'redo' : null;
        if (way && onUndo(way, field)) e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.repeat || field || (e.target instanceof Element && e.target.closest('[role="menu"]'))) return;
      const act = Object.hasOwn(keys, key) ? keys[key] : undefined;
      if (!act) return;
      // The letter would end up in a field that this opens.
      e.preventDefault();
      act();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
