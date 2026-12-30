import { useEffect, useRef, useState } from 'react';
import type { NoticeState } from '../lib/useNotice';

/** How long there is to undo something from here, in ms. */
const UNDO_MS = 10_000;

/** Says what just happened, over the bottom of the page so that nothing moves. With something to undo, or when it's brief, it goes away by itself. */
export function Notice({ notice, onClose }: { notice: NoticeState | null; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    // The button you were on is gone, without telling.
    if (!notice) return setBusy(false);
    if (!(notice.undo || notice.brief) || busy) return;
    const timer = setTimeout(() => close.current(), UNDO_MS);
    return () => clearTimeout(timer);
  }, [notice, busy]);

  const leave = () => {
    root.current?.closest('.page, .timer')?.querySelector('h1')?.focus({ preventScroll: true });
    onClose();
  };
  return (
    <div
      ref={root}
      className="notice"
      data-open={notice !== null || undefined}
      onMouseEnter={() => setBusy(true)}
      onMouseLeave={() => setBusy(false)}
      onFocus={() => setBusy(true)}
      onBlur={() => setBusy(false)}
    >
      {/* Stays in the page while empty, so screen readers announce what appears in it. */}
      <p role="status">{notice?.text}</p>
      {notice?.undo && (
        <button
          type="button"
          className="link-button"
          onClick={() => {
            notice.undo!();
            leave();
          }}
        >
          Undo
        </button>
      )}
      {notice && (
        <button type="button" className="link-button" onClick={leave}>
          Dismiss
        </button>
      )}
    </div>
  );
}
