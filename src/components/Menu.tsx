import { useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** With a line above it. */
  apart?: boolean;
  /** Starts a group, with a line above it, up to the next one that does. Its name shows too, unless it's ''. Not together with `apart`. */
  group?: string;
  /** For a menu to pick one of several from: whether it is this one. */
  checked?: boolean;
  /** A picture of the choice, shown above its label. Items with one form a grid, together in a group. */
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
/** Items with a preview in a row, as in global.css. */
const COLUMNS = 3;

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
    // Where it fits neither below nor above: beside the button, as low as the window allows. Not over it, where a second click would choose something.
    const beside = !up && !(floating && fromStart) && bottom + GAP + offsetHeight > window.innerHeight - EDGE;
    const lowest = Math.max(EDGE, window.innerHeight - EDGE - offsetHeight);
    const before = start - GAP - offsetWidth >= EDGE;
    if (!floating) {
      if (beside) {
        const wanted = before ? start - GAP - offsetWidth : right + GAP;
        const x = Math.max(EDGE, Math.min(wanted, document.documentElement.clientWidth - offsetWidth - EDGE));
        // Its place counts from the button, in pixels that are smaller on a board that is zoomed out.
        const at = (px: number) => {
          Object.assign(style, { top: `${px}px`, left: `${px}px`, right: 'auto', transformOrigin: 'top left' });
          return list.current!.getBoundingClientRect();
        };
        const [from, to] = [at(0), at(100)];
        const size = (to.top - from.top) / 100 || 1;
        Object.assign(style, { top: `${(lowest - from.top) / size}px`, left: `${(x - from.left) / size}px` });
      }
      if (up) Object.assign(style, { top: 'auto', bottom: `calc(100% + ${GAP}px)`, transformOrigin: 'bottom right' });
      return;
    }
    const wanted = beside ? (before ? start - GAP - offsetWidth : right + GAP) : fromStart ? start : right - offsetWidth;
    const left = Math.min(wanted, document.documentElement.clientWidth - offsetWidth - EDGE);
    Object.assign(style, { position: 'fixed', top: `${up ? above : beside ? lowest : bottom + GAP}px`, left: `${Math.max(EDGE, left)}px`, right: 'auto' });
    // It scrolls instead of running off the bottom.
    const room = window.innerHeight - EDGE - bottom - GAP;
    if (!up && !beside && offsetHeight > room) style.maxHeight = `${Math.max(room, 120)}px`;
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
    if (!open) return;
    const picked = list.current?.querySelector<HTMLElement>('[data-cell][aria-checked="true"]');
    (withKeys.current ? (picked ?? buttons()[0]) : list.current)?.focus({ preventScroll: true });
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
    // In a grid, up and down go by row. From one side of it to the other, they pass through its first column.
    const cells = all.filter((el) => el.dataset.cell !== undefined);
    const first = all.indexOf(cells[0]);
    const cell = cells.indexOf(all[at]);
    const row = Math.floor(cell / COLUMNS);
    const rows = Math.ceil(cells.length / COLUMNS);
    let down = at + 1;
    let up = Math.max(at, 0) - 1;
    if (cell >= 0) {
      down = first + (row + 1 < rows ? Math.min(cell + COLUMNS, cells.length - 1) : cells.length);
      up = first + (row > 0 ? cell - COLUMNS : -1);
    } else if (cells.length > 0 && (up + all.length) % all.length === first + cells.length - 1) {
      up = first + (rows - 1) * COLUMNS;
    }
    const target = {
      ArrowDown: down % all.length,
      ArrowRight: (at + 1) % all.length,
      ArrowUp: (up + all.length) % all.length,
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
      data-cell={item.preview ? '' : undefined}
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

  const starts = items.flatMap((item, i) => (item.group === undefined ? [] : [i]));
  const groups = [...new Set([0, ...starts])].map((from, i, all) => ({ from, items: items.slice(from, all[i + 1]) }));
  const rows = () => {
    if (starts.length === 0) return items.slice(Math.max(line, 0)).map((item, i) => row(item, Math.max(line, 0) + i));
    return groups.map(({ from, items: those }) => (
      <div key={from} className="menu__group" role="group" aria-label={those[0].group || undefined}>
        {those[0].group && (
          <div className="menu__heading" aria-hidden="true">
            {those[0].group}
          </div>
        )}
        {those.map((item, i) => row(item, from + i))}
      </div>
    ));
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
          {rows()}
        </div>
      )}
    </div>
  );
}
