import { useEffect, type RefObject } from 'react';
import { inWindow } from './keys';

/**
 * The arrow keys go through the links of a list, which carry `data-item`: from its search, from the heading, and
 * from anywhere while nothing has the focus.
 */
export function useRowKeys(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const page = root.current;
      if (!step || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (!page || page.closest('[hidden]') || inWindow()) return;
      const links = [...page.querySelectorAll<HTMLElement>('[data-item]')];
      const el = e.target as HTMLElement;
      const at = links.indexOf(el);
      const before = el === document.body || (page.contains(el) && el.matches('h1, input[type="search"]'));
      if (links.length === 0 || (at < 0 && !(before && step > 0))) return;
      e.preventDefault();
      const next = links[Math.min(links.length - 1, Math.max(0, at + step))];
      next.focus({ preventScroll: true });
      (next.closest('li, tr') ?? next).scrollIntoView?.({ block: 'nearest' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [root]);
}
