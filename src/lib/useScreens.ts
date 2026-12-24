import { useLayoutEffect, useRef } from 'react';

/**
 * Makes changing screens work like changing pages: an item starts at its top, the list where you left it.
 * `openId` is the open item, or null for the list, whose links carry `data-item`. Focus goes to the item you
 * came from, else to `data-focus-first`, else to the heading.
 */
export function useScreens(openId: string | null) {
  const root = useRef<HTMLDivElement>(null);
  const listScrollY = useRef(0);
  const shownId = useRef(openId);
  useLayoutEffect(() => {
    const previous = shownId.current;
    if (previous === openId) return;
    shownId.current = openId;
    window.scrollTo(0, openId === null ? listScrollY.current : 0);
    const find = (selector: string) => [...(root.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
    const cameFrom = openId === null ? find('[data-item]').find((a) => a.dataset.item === previous) : undefined;
    (cameFrom ?? find('[data-focus-first]')[0] ?? find('h1')[0])?.focus({ preventScroll: true });
  }, [openId]);

  const rememberScroll = () => {
    listScrollY.current = window.scrollY;
  };
  return { root, rememberScroll };
}
