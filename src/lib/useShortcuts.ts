import { useEffect, useRef, type RefObject } from 'react';
import { fieldOf, inWindow, isMac, withMod } from './keys';

/** Return false when there was nothing to do: then the browser has the key. */
type Act = () => boolean | void;

interface Options {
  /** What has to be in view for the keys to work. */
  root?: RefObject<HTMLElement | null>;
  /** By key, in lower case. Without ⌘ or Ctrl, and not while you type. */
  keys: Record<string, Act | undefined>;
  /** With ⌘, or Ctrl elsewhere. Not while you type either. */
  modKeys?: Record<string, Act | undefined>;
  /** Return false when there is nothing to undo, or when it is up to the field you're in. */
  onUndo?: (way: 'undo' | 'redo', field: HTMLElement | null) => boolean;
}

/** Keys for the whole page, except while a window or menu is open. */
export function useShortcuts(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { root, keys, modKeys = {}, onUndo } = latest.current;
      if (e.defaultPrevented || e.isComposing || e.altKey) return;
      if ((root && (!root.current || root.current.closest('[hidden]'))) || inWindow()) return;
      const key = e.key.toLowerCase();
      const field = fieldOf(e.target);
      const mod = withMod(e);
      if (mod && onUndo) {
        const way = key === 'z' ? (e.shiftKey ? 'redo' : 'undo') : key === 'y' && !isMac && !e.shiftKey ? 'redo' : null;
        if (way) {
          if (onUndo(way, field)) e.preventDefault();
          return;
        }
      }
      if ((mod ? e.shiftKey : e.metaKey || e.ctrlKey) || field || (e.target instanceof Element && e.target.closest('[role="menu"]'))) return;
      const from = mod ? modKeys : keys;
      const act = Object.hasOwn(from, key) ? from[key] : undefined;
      if (!act) return;
      // The browser has its own use for some of those with ⌘. Without it, the letter would end up in a field that this opens.
      if (e.repeat ? mod : act() !== false) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
