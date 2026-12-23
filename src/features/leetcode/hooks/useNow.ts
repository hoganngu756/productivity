import { useEffect, useState } from 'react';

/** The current time, refreshed every 30 s, so "5 min ago" stays true while the page sits open. */
export function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
