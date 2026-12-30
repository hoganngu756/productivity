import { useContext, useEffect, useState } from 'react';
import { ImagesContext } from './images';

/** An address for a stored file, for as long as this is on the page. Null until it's read, and false when it isn't there. */
export function useStoredFile(id: string | undefined): string | null | false {
  const store = useContext(ImagesContext);
  const [found, setFound] = useState<{ id: string; url: string | false } | null>(null);
  useEffect(() => {
    if (!id) return;
    let url = '';
    let closed = false;
    void store.get(id).then((blob) => {
      if (closed) return;
      if (blob) url = URL.createObjectURL(blob);
      setFound({ id, url: url || false });
    });
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [store, id]);
  return found && found.id === id ? found.url : null;
}
