export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Whether ⌘ is held, or Ctrl elsewhere, and not the other one. */
export const withMod = (e: { metaKey: boolean; ctrlKey: boolean }) => (isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);

/** How such a key is written: ⌘K, or Ctrl+K. */
export const modKey = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`);

const NOT_TEXT = ['checkbox', 'radio', 'button', 'file', 'color', 'range'];
/** The field you're typing in, if that is what has the keys. */
export const fieldOf = (target: EventTarget | null) => {
  if (target instanceof HTMLInputElement && NOT_TEXT.includes(target.type)) return null;
  return target instanceof Element ? target.closest<HTMLElement>('input, textarea, select, [contenteditable="true"]') : null;
};

/** Whether a window is open, which then has the keys. */
export const inWindow = () => document.querySelector('dialog[open], [aria-modal="true"]') !== null;
