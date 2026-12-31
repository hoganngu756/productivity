import { useEffect, useState } from 'react';
import { decodeId } from '../../../lib/useAddress';
import { DELETED_HREF } from './useOnDeleted';

const ADDRESS = '#/todo/';

/** The task a search opened, from the address, until you do something. */
export function useFound() {
  const [found, setFound] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const { hash } = window.location;
      setFound(hash.startsWith(ADDRESS) && hash !== DELETED_HREF ? decodeId(hash.slice(ADDRESS.length)) : null);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  useEffect(() => {
    if (found === null) return;
    const clear = () => {
      setFound(null);
      // So that a search can open the same one again.
      if (window.location.hash === ADDRESS + encodeURIComponent(found)) history.replaceState(history.state, '', '#/todo');
    };
    const events = ['pointerdown', 'keydown'] as const;
    events.forEach((type) => window.addEventListener(type, clear));
    return () => events.forEach((type) => window.removeEventListener(type, clear));
  }, [found]);
  return found;
}
