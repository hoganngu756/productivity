import { useCallback, useEffect, useState } from 'react';

const read = (base: string) => {
  const { hash } = window.location;
  if (hash === base) return '';
  return hash.startsWith(`${base}/`) ? hash.slice(base.length + 1) : undefined;
};

/**
 * The part of the address after `base`, e.g. "some-id" in "#/leetcode/some-id", so Back, reload and bookmarks
 * work. It stays as it was while another part of the app is showing.
 */
export function useAddress(base: string) {
  const [path, setPath] = useState(() => read(base) ?? '');
  useEffect(() => {
    const onChange = () => {
      const next = read(base);
      if (next !== undefined) setPath(next);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [base]);

  const goTo = useCallback(
    (next: string) => {
      window.location.hash = next ? `${base}/${next}` : base;
      setPath(next);
    },
    [base],
  );
  return [path, goTo] as const;
}

/** An id from the address. Damaged escapes give the text as is, which then matches nothing. */
export function decodeId(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
