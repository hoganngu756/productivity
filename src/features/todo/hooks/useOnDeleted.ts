import { useEffect, useState } from 'react';

export const DELETED_HREF = '#/todo/deleted';

/** Whether the address is that of the recently deleted tasks. */
export function useOnDeleted() {
  const [on, setOn] = useState(() => window.location.hash === DELETED_HREF);
  useEffect(() => {
    const read = () => setOn(window.location.hash === DELETED_HREF);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return on;
}
