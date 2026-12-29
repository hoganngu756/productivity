import { useEffect, useRef } from 'react';
import { decodeId } from '../../../lib/useAddress';
import { EVENT_ADDRESS } from '../logic/event';

/** Calls back with the event that the address names, now and whenever it changes. */
export function useOpenEvent(onOpen: (id: string) => void) {
  const latest = useRef(onOpen);
  latest.current = onOpen;
  useEffect(() => {
    const read = () => {
      const { hash } = window.location;
      const id = hash.startsWith(EVENT_ADDRESS) && decodeId(hash.slice(EVENT_ADDRESS.length));
      if (!id) return;
      // So that the same event can be opened again, and isn't after a reload.
      history.replaceState(history.state, '', '#/todo');
      latest.current(id);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
}
