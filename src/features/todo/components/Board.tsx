import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Menu } from '../../../components/Menu';
import { useMedia } from '../../../lib/useMedia';
import { useBoardPan } from '../hooks/useBoardPan';
import type { NotePlace } from '../hooks/useTodos';
import type { NoteProps } from '../hooks/useNoteDrag';
import { useSideways } from '../hooks/useSideways';
import { MAX_X, NOTE, freeSpot, noteWidth, squeezed, tidy, type Spot, type Todo } from '../logic/todo';
import { StickyNote } from './StickyNote';
import { Strings, type StringsHandle } from './Strings';
import type { TaskProps } from './TaskParts';

const PLUS = (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M8 3v10M3 8h10" />
  </svg>
);

/** Where nothing has a size, as in tests. */
const WIDTH = 1000;
const MIN_HEIGHT = 480;
/** To the right of the last note, when that is past the edge. */
const ROOM = 120;
/** The board grows by this much at a time while you drag something to the right. */
const GROWTH = 240;

/** From a note to its copy. */
const ASIDE = 24;

export interface BoardHandle {
  /** Room for a new note. */
  free(): Pick<Todo, 'x' | 'y'>;
  /** The place for a new note with its middle under the mouse. */
  under(at: { clientX: number; clientY: number }): Pick<Todo, 'x' | 'y'>;
  /** The place for something pasted: where you clicked, under the mouse if nothing is there, or else where there is room. */
  aimed(): Pick<Todo, 'x' | 'y'>;
  /** The place for a copy of a note: a little below it and to the right. */
  beside(id: string): Pick<Todo, 'x' | 'y'>;
  /** Every note in its place in neat rows. */
  tidied(): NotePlace[];
}

interface Props {
  /** Which one it is. */
  id: string;
  todos: Todo[];
  taskProps: (todo: Todo) => TaskProps;
  /** How large it is shown. Smaller shows more of it, and changes nothing about where the notes are. */
  zoom: number;
  handle: React.MutableRefObject<BoardHandle | null>;
  /** How wide the board was when the notes were last put in their places. Null until known. */
  arranged: number | null;
  onArrange: (width: number) => void;
  /** The places of all notes in a narrower window, about to become the layout. */
  onRefit: (places: NotePlace[], width: number) => void;
  onAdd: (at: Pick<Todo, 'x' | 'y'>) => void;
  /** Asks for a picture or another file, to pin `under` the mouse. */
  onAddFile: (at: { clientX: number; clientY: number }) => void;
  onAddEvent: () => void;
  onPlace: (places: NotePlace[]) => void;
  /** The strings between them. */
  links: [from: string, to: string][];
  onConnect: (from: string, to: string) => void;
  onDisconnect: (from: string, to: string) => void;
  /** Puts it on top, along with another change. */
  onRaise: (id: string, change?: Partial<Pick<Todo, 'x' | 'y' | 'width' | 'height'>>) => void;
}

/**
 * Sticky notes, each where you put it. In a narrower window than that was in, they go in rows if they would cover
 * each other. That is only for show, until you move one: then what you see becomes the layout.
 */
export function Board({ id: boardId, todos, taskProps, zoom: wanted, handle, arranged, onArrange, onRefit, onAdd, onAddFile, onAddEvent, onPlace, links, onConnect, onDisconnect, onRaise }: Props) {
  const root = useRef<HTMLUListElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  // There, the notes just follow each other.
  const zoom = narrow ? 1 : wanted;
  const [width, setWidth] = useState(WIDTH);
  /** False while another view is showing. */
  const [inView, setInView] = useState(false);
  const [bottom, setBottom] = useState(0);
  const reach = MAX_X * Math.max(1, width - NOTE.width);
  const share = ({ left, top }: Spot, of = width) => ({ x: Math.min(MAX_X, left / Math.max(1, of - NOTE.width)), y: top });
  /** Where the notes are while they're in rows for a narrow window. */
  const [fitted, setFitted] = useState<Record<string, Spot> | null>(null);
  const pixels = (x: number, of: number) => x * Math.max(1, of - NOTE.width);
  /** One that is wider than usual could stick out in a narrower window. It doesn't, unless you put it that far. */
  const leftOf = (x: number, own: number, of = width) => {
    const before = arranged ?? of;
    return pixels(x, before) + own > before + 1 ? pixels(x, of) : Math.min(pixels(x, of), Math.max(0, of - own));
  };
  const homeOf = (todo: Todo): Spot => fitted?.[todo.id] ?? { left: leftOf(todo.x ?? 0, noteWidth(todo, width)), top: todo.y ?? 0 };

  const heightOf = (id: string) => {
    const el = ([...root.current!.children] as HTMLElement[]).find((child) => child.dataset.id === id);
    return el?.offsetHeight || NOTE.height;
  };
  /** The notes that have a place, in pixels, on a board of this width. */
  const placed = (of = width) =>
    todos.flatMap((todo) => {
      const { id, x, y } = todo;
      if (x === null || y === null) return [];
      const own = noteWidth(todo, of);
      return [{ id, left: leftOf(x, own, of), top: y, height: heightOf(id), width: own }];
    });
  /** The same as they are on screen. */
  const shown = () => placed().map((note) => ({ ...note, ...fitted?.[note.id] }));

  useLayoutEffect(() => {
    const el = root.current!.parentElement!;
    const page = document.documentElement;
    const measure = () => {
      page.style.setProperty('--window', `${page.clientWidth}px`);
      setInView(el.clientWidth > 0);
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    observer?.observe(page);
    return () => {
      observer?.disconnect();
      page.style.removeProperty('--window');
      page.style.removeProperty('--wide');
    };
  }, []);

  useLayoutEffect(() => {
    const measured = root.current!.parentElement!.clientWidth;
    // On the first time here, the width isn't known yet; this runs again when it is.
    if (narrow || (measured || width) !== width) return;
    const own = placed();
    const before = arranged !== null && width < arranged ? placed(arranged) : own;
    const rows = measured > 0 && squeezed(before, own) ? tidy(before, width) : null;
    const next = rows && Object.fromEntries(rows.map(({ id, left, top }) => [id, { left, top }]));
    if (measured > 0 && JSON.stringify(next) !== JSON.stringify(fitted)) setFitted(next);
    if (measured > 0 && arranged === null) onArrange(width);
    const notes = rows ?? own;
    // Room under the lowest note, to drag another one there.
    setBottom(Math.max(0, ...notes.map((n) => n.top + n.height)) + 120);
    // From the list, or an older version.
    const lost = todos.filter((t) => t.x === null || t.y === null);
    if (lost.length === 0) return;
    // They get a place in your layout, also while something else shows.
    const [taken, of] = rows ? [before, arranged!] : [own, width];
    if (measured > 0 && !rows) onArrange(width);
    onPlace(
      lost.map((todo) => {
        const { id } = todo;
        const [height, own] = [heightOf(id), noteWidth(todo, of)];
        const spot = { ...freeSpot(taken, of, height, own), height, width: own };
        taken.push({ id, ...spot });
        return { id, ...share(spot, of) };
      }),
    );
  });

  // The note you're writing on may have gone to another row, such as a new one.
  useLayoutEffect(() => {
    const el = document.activeElement;
    if (el instanceof HTMLTextAreaElement && root.current!.contains(el)) el.closest('li')!.scrollIntoView?.({ block: 'nearest' });
  }, [fitted]);

  const mouse = useRef<{ clientX: number; clientY: number } | null>(null);
  useEffect(() => {
    const onMove = ({ clientX, clientY, pointerType }: PointerEvent) => {
      mouse.current = pointerType === 'touch' ? null : { clientX, clientY };
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const middle = (at: { clientX: number; clientY: number }) => spotAt(at, NOTE.width / 2, NOTE.height / 2);
  const free = () => {
    if (narrow) return { x: null, y: null };
    if (fitted) return share(freeSpot(placed(arranged!), arranged!), arranged!);
    settle();
    // In the part of it that you see.
    const from = window.scrollX / zoom;
    const spot = freeSpot(placed().map((note) => ({ ...note, left: note.left - from })), width);
    return share({ left: spot.left + from, top: spot.top });
  };
  handle.current = {
    free,
    aimed: () => {
      if (adding.current?.querySelector('[role="menu"]')) return middle(spot.current);
      const at = mouse.current;
      const onEmpty = at && document.elementFromPoint?.(at.clientX, at.clientY) === root.current;
      return onEmpty ? middle(at) : free();
    },
    beside: (id) => {
      const note = narrow || fitted ? undefined : placed().find((n) => n.id === id);
      return note ? share({ left: note.left + ASIDE, top: note.top + ASIDE }) : free();
    },
    tidied: () => {
      onArrange(width);
      return tidy(shown(), width).map((note) => ({ id: note.id, ...share(note) }));
    },
    under: middle,
  };
  /** Before something is put in a place by hand. */
  const settle = () => {
    if (fitted) return onRefit(shown().map((note) => ({ id: note.id, ...share(note) })), width);
    // They stay where you see them, now that this is the width that counts.
    const kept = placed().filter(({ id, left }) => Math.abs(left - pixels(todos.find((t) => t.id === id)!.x!, width)) > 1);
    if (arranged !== null && arranged !== width) onPlace(kept.map((note) => ({ id: note.id, ...share(note) })));
    onArrange(width);
  };

  const strings = useRef<StringsHandle | null>(null);
  /** The note that a string would go to. */
  const [aimed, setAimed] = useState<string | null>(null);
  /** The note you point at, if it has strings. */
  const [pointed, setPointed] = useState<string | null>(null);
  const lit = new Set(links.flatMap(([a, b]) => (a === pointed ? [b] : b === pointed ? [a] : [])));
  const pinOf = ({ left, top, width: own }: Spot & { width: number }): Spot => ({ left: Math.round(left + own / 2), top: Math.round(top) });
  const pins = new Map(todos.flatMap((t) => (t.x === null && !fitted?.[t.id] ? [] : [[t.id, pinOf({ ...homeOf(t), width: noteWidth(t, width) })]])));
  /** The note under the mouse, other than this one. */
  const noteAt = ({ clientX, clientY }: { clientX: number; clientY: number }, from: string) => {
    const under = (document.elementsFromPoint?.(clientX, clientY) ?? []).map((el) => el.closest<HTMLElement>('[data-id]'));
    const note = under.find((el) => el?.parentElement === root.current);
    return note && note.dataset.id !== from ? note.dataset.id! : null;
  };
  const draw = (from: string, at: { clientX: number; clientY: number }) => {
    const box = root.current!.getBoundingClientRect();
    const to = noteAt(at, from);
    setAimed(to);
    setPointed(null);
    strings.current!.draw({ from, to: to ?? { left: (at.clientX - box.left) / zoom, top: (at.clientY - box.top) / zoom } });
  };
  const drawn = (from: string, at: { clientX: number; clientY: number } | null) => {
    setAimed(null);
    strings.current!.draw(null);
    const to = at && noteAt(at, from);
    if (to) onConnect(from, to);
  };

  /** On the board: the place `dx` and `dy` pixels to the left of the mouse and above it. */
  const spotAt = ({ clientX, clientY }: { clientX: number; clientY: number }, dx: number, dy: number) => {
    if (narrow || !root.current) return { x: null, y: null };
    const box = root.current.getBoundingClientRect();
    settle();
    return share({ left: Math.min(reach, Math.max(0, (clientX - box.left) / zoom - dx)), top: Math.max(0, (clientY - box.top) / zoom - dy) });
  };
  /** With the mouse where the text starts. */
  const addNote = (at: { clientX: number; clientY: number }) => onAdd(spotAt(at, 24, 24));

  const pan = useBoardPan();
  /** The menu for an empty spot, and where that is in the window. */
  const adding = useRef<HTMLDivElement>(null);
  const spot = useRef({ clientX: 0, clientY: 0 });
  /** The click only ends something, such as writing on a note. */
  const ends = useRef(false);
  const openMenu = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    spot.current = { clientX, clientY };
    const menu = adding.current!;
    const frame = menu.parentElement!.getBoundingClientRect();
    Object.assign(menu.style, { left: `${clientX - frame.left}px`, top: `${clientY - frame.top}px` });
    // Counted as one with the mouse, so that the menu doesn't choose an item yet.
    menu.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  };
  const height = Math.max(MIN_HEIGHT, bottom);

  /** How far to the right something is that is being dragged or resized. */
  const [pulled, setPulled] = useState(0);
  // Zoomed out, there is more of it in the window.
  const inWindow = Math.round(width / zoom);
  const right = Math.max(pulled, ...todos.map((t) => (t.x === null && !fitted?.[t.id] ? 0 : homeOf(t).left + noteWidth(t, width))));
  const full = right > inWindow + 1 ? Math.ceil(right + ROOM) : inWindow;
  const wide = !narrow && full > inWindow;
  // The parts of the page around the board have to be as wide too, for the header to stay in view: see global.css.
  useLayoutEffect(() => {
    const frame = root.current!.parentElement!.getBoundingClientRect();
    document.documentElement.style.setProperty('--wide', `${Math.ceil(frame.left + window.scrollX + full * zoom + 16)}px`);
  }, [full, zoom, width]);
  useSideways({ id: boardId, board: root, zoom, ready: inView && !narrow, busy: todos.some((t) => taskProps(t).found) });
  const noteProps = (item: Todo): NoteProps => ({
    size: narrow ? null : { width, height: Math.max(height, root.current?.clientHeight ?? 0), reach },
    zoom,
    width: noteWidth(item, width),
    home: homeOf(item),
    onMove: (spot) => {
      settle();
      onRaise(item.id, share(spot));
    },
    onRaise: () => onRaise(item.id),
    onResize: (to) => {
      settle();
      onRaise(item.id, to);
    },
    onFollow: (at) => {
      strings.current?.follow(item.id, at && pinOf(at));
      setPulled(at ? Math.ceil((at.left + at.width) / GROWTH) * GROWTH : 0);
    },
    onDraw: (at) => draw(item.id, at),
    onDrawn: (at) => drawn(item.id, at),
    aimed: aimed === item.id,
    onPoint: (on) => setPointed(on && links.some((link) => link.includes(item.id)) ? item.id : null),
    lit: lit.has(item.id),
  });
  const list = (
    <ul
      ref={root}
      {...pan.props}
      className="board"
      aria-label="Board"
      data-zoomed={zoom < 1 || undefined}
      data-wide={wide || undefined}
      style={narrow ? undefined : { width: full, ...(zoom < 1 ? ({ scale: String(zoom), '--zoom': zoom, '--height': `${height}px` } as CSSProperties) : { minHeight: height }) }}
      onDoubleClick={(e) => {
        if (e.target !== e.currentTarget) return;
        addNote(e);
      }}
      onPointerDownCapture={(e) => {
        const has = document.activeElement;
        ends.current =
          has instanceof HTMLTextAreaElement ||
          document.querySelector('[role="menu"]') !== null ||
          // A tap beside a note takes its corner away.
          (e.pointerType === 'touch' && !!has?.closest('.note-card'));
      }}
      onClick={(e) => {
        // On phones, there is little between the notes, and most taps there would be by mistake.
        if (narrow || e.target !== e.currentTarget || e.detail > 1 || ends.current || pan.dragged.current) return;
        openMenu(e);
      }}
    >
      {todos.map((todo) => (
        <StickyNote key={todo.id} {...taskProps(todo)} {...noteProps(todo)} />
      ))}
      {!narrow && <Strings links={links} pins={pins} front={pointed} handle={strings} onRemove={onDisconnect} />}
    </ul>
  );
  return (
    <>
      {list}
      {!narrow && (
        <div ref={adding} className="board-add">
          <Menu
            label="Add here"
            icon={PLUS}
            buttonClass="board-add__spot"
            floating
            fromStart
            // Only for the mouse: with the keyboard, there are the buttons above the board.
            buttonProps={{ tabIndex: -1 }}
            items={[
              { label: 'Note', onSelect: () => addNote(spot.current) },
              { label: 'Picture or file', onSelect: () => onAddFile(spot.current) },
              { label: 'Event', onSelect: onAddEvent },
            ]}
          />
        </div>
      )}
    </>
  );
}
