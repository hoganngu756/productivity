import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

interface Props {
  label: string;
  items: MenuItem[];
  icon?: ReactNode;
  /** For a button inside something that scrolls, which would cut the menu off. */
  floating?: boolean;
}

/** Room to keep between a floating menu and the edges of the window, in px. */
const EDGE = 8;

const MORE = (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
    <circle cx="3" cy="8" r="1.4" />
    <circle cx="8" cy="8" r="1.4" />
    <circle cx="13" cy="8" r="1.4" />
  </svg>
);

/** A button, "more" unless given another icon, that opens a menu. Arrow keys, Home, End and Escape work as in any menu. */
export function Menu({ label, items, icon = MORE, floating = false }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const buttons = () => [...(list.current?.querySelectorAll('button') ?? [])];
  useLayoutEffect(() => {
    if (!open || !floating || !list.current || !button.current) return;
    const anchor = button.current;
    const { bottom, right } = anchor.getBoundingClientRect();
    const { style, offsetWidth } = list.current;
    const left = Math.min(right - offsetWidth, document.documentElement.clientWidth - offsetWidth - EDGE);
    Object.assign(style, { position: 'fixed', top: `${bottom + 4}px`, left: `${Math.max(EDGE, left)}px`, right: 'auto' });
    // It would stay behind while its button moves on.
    const onScroll = () => {
      const now = anchor.getBoundingClientRect();
      if (now.bottom !== bottom || now.right !== right) setOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [open, floating]);
  useEffect(() => {
    if (open) buttons()[0]?.focus({ preventScroll: true });
  }, [open]);

  const close = () => {
    button.current?.focus();
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      return close();
    }
    const all = buttons();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const target = {
      ArrowDown: (at + 1) % all.length,
      ArrowUp: (at - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    all[target].focus();
  };

  return (
    <div
      className="menu"
      // Focus leaving the menu closes it, a click elsewhere included.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      // Safari doesn't focus a clicked button, so without this the click would count as leaving.
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        ref={button}
        type="button"
        className="button button--icon"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {icon}
      </button>
      {open && (
        <div ref={list} className="menu__list" role="menu" aria-label={label} onKeyDown={onKeyDown}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="menu__item"
              data-danger={item.danger || undefined}
              aria-disabled={item.disabled || undefined}
              onClick={() => {
                if (item.disabled) return;
                // First, so a dialog opened by the item returns focus to the button.
                close();
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
