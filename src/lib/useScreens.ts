import { useLayoutEffect, useRef } from 'react';

/**
 * Moves the focus when the screen changes, as changing pages would. `openId` is the open item, or null for the
 * list, whose links carry `data-item`. Focus goes to the item you came from, else to `data-focus-first`, else to
 * the heading.
 */
export function useScreens(openId: string | null) {
  const root = useRef<HTMLDivElement>(null);
  const shownId = useRef(openId);
  useLayoutEffect(() => {
    const previous = shownId.current;
    if (previous === openId) return;
    shownId.current = openId;
    const find = (selector: string) => [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
    const cameFrom = openId === null ? find('[data-item]').find((a) => a.dataset.item === previous) : undefined;
    (cameFrom ?? find('[data-focus-first]')[0] ?? find('h1')[0])?.focus({ preventScroll: true });
  }, [openId]);
  return root;
}
