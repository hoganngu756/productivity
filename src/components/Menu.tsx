import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** With a line above it. */
  apart?: boolean;
  /** For a menu to pick one of several from: whether it is this one. */
  checked?: boolean;
  /** A picture of the choice, shown above its label. */
  preview?: ReactNode;
  /** Shown at the end of its row. */
  detail?: string;
}

interface Props {
  label: string;
  items: MenuItem[];
  /** Goes above the items. Its buttons are part of the menu, and call `close` first. */
  top?: (close: () => void) => ReactNode;
  icon?: ReactNode;
  /** For a button that is more than an icon. */
  buttonClass?: string;
  /** For a button inside something that scrolls, which would cut the menu off. */
  floating?: boolean;
  /** For a floating menu whose button is at the start of its row: it opens from there instead of ending there. */
  fromStart?: boolean;
  /** More for the button. */
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}

/** Between the button and its menu, in px. */
const GAP = 4;
/** Room to keep between a menu and the edges of the window, in px. */
const EDGE = 8;

const MORE = (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
    <circle cx="3" cy="8" r="1.4" />
    <circle cx="8" cy="8" r="1.4" />
    <circle cx="13" cy="8" r="1.4" />
  </svg>
);

/** A button, "more" unless given another icon, that opens a menu. Arrow keys, Home, End and Escape work as in any menu. */
export function Menu({ label, items, top, icon = MORE, buttonClass = 'button button--icon', floating = false, fromStart = false, buttonProps }: Props) {
  const [open, setOpen] = useState(false);
  const withKeys = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const buttons = () => [...(list.current?.querySelectorAll('button') ?? [])];
  useLayoutEffect(() => {
    if (!open || !list.current || !button.current) return;
    const anchor = button.current;
    const { top, bottom, left: start, right } = anchor.getBoundingClientRect();
    const { style, offsetWidth, offsetHeight } = list.current;
    const above = top - GAP - offsetHeight;
    // Above the button when it would run off the bottom of the window, if it fits there.
    const up = bottom + GAP + offsetHeight > window.innerHeight - EDGE && above >= EDGE;
    if (!floating) {
      if (up) Object.assign(style, { top: 'auto', bottom: `calc(100% + ${GAP}px)`, transformOrigin: 'bottom right' });
      return;
    }
    const left = Math.min(fromStart ? start : right - offsetWidth, document.documentElement.clientWidth - offsetWidth - EDGE);
    Object.assign(style, { position: 'fixed', top: `${up ? above : bottom + GAP}px`, left: `${Math.max(EDGE, left)}px`, right: 'auto' });
    // It scrolls instead of running off the bottom.
    const room = window.innerHeight - EDGE - bottom - GAP;
    if (!up && offsetHeight > room) style.maxHeight = `${Math.max(room, 120)}px`;
    // It would stay behind while its button moves on.
    const onScroll = () => {
      const now = anchor.getBoundingClientRect();
      if (now.bottom !== bottom || now.right !== right) setOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [open, floating, fromStart]);
  useEffect(() => {
    // With the mouse, no item is chosen yet; the arrow keys then start from the ends.
    if (open) list.current?.querySelector('[aria-checked="true"]')?.scrollIntoView?.({ block: 'nearest' });
    if (open) (withKeys.current ? buttons()[0] : list.current)?.focus({ preventScroll: true });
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
      ArrowRight: (at + 1) % all.length,
      ArrowUp: (Math.max(at, 0) - 1 + all.length) % all.length,
      ArrowLeft: (Math.max(at, 0) - 1 + all.length) % all.length,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    all[target].focus();
  };

  /** What comes after the line stays in view, however many come before it. */
  const line = items.findIndex((item) => item.apart);
  const row = (item: MenuItem, i: number) => (
    <button
      // Two can have the same label, when one is a name you gave.
      key={i}
      type="button"
      role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={item.checked}
      tabIndex={-1}
      className="menu__item"
      data-danger={item.danger || undefined}
      data-apart={item.apart || undefined}
      aria-disabled={item.disabled || undefined}
      onClick={() => {
        if (item.disabled) return;
        // First, so a dialog opened by the item returns focus to the button.
        close();
        item.onSelect();
      }}
    >
      {item.preview && <span aria-hidden="true">{item.preview}</span>}
      {item.detail ? <span className="menu__name">{item.label}</span> : item.label}
      {item.detail && <span className="menu__detail">{item.detail}</span>}
    </button>
  );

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
        {...buttonProps}
        ref={button}
        type="button"
        className={buttonClass}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          // A click that comes from a key has no count.
          withKeys.current = e.detail === 0;
          if (open) close();
          else setOpen(true);
        }}
      >
        {icon}
      </button>
      {open && (
        <div ref={list} className="menu__list" role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
          {top?.(close)}
          {line > 0 && <div className="menu__scroll">{items.slice(0, line).map(row)}</div>}
          {items.slice(Math.max(line, 0)).map((item, i) => row(item, Math.max(line, 0) + i))}
        </div>
      )}
    </div>
  );
}
