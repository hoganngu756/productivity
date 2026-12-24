import { useLayoutEffect, useRef, type SyntheticEvent } from 'react';

/** Opens a <dialog> while it is rendered. Escape cancels it, and focus goes back to where it was. */
export function useModal(onCancel: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const before = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  return {
    ref,
    onCancel: (e: SyntheticEvent) => {
      e.preventDefault();
      onCancel();
    },
  };
}
