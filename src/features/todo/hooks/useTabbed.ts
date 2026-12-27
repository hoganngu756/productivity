import { useState, type KeyboardEvent } from 'react';

/** For a text field that shows only its cursor: whether you got there with Tab, and may need to look for it. */
export function useTabbed() {
  const [tabbed, setTabbed] = useState(false);
  return {
    'data-tabbed': tabbed || undefined,
    // Tab goes down on the field before this one, and up here.
    onKeyUp: (e: KeyboardEvent) => e.key === 'Tab' && setTabbed(true),
    onBlur: () => setTabbed(false),
  };
}
