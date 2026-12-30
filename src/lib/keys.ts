export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Whether ⌘ is held, or Ctrl elsewhere, and not the other one. */
export const withMod = (e: { metaKey: boolean; ctrlKey: boolean }) => (isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);
