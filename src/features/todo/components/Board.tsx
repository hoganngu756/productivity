import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useMedia } from '../../../lib/useMedia';
import type { NotePlace } from '../hooks/useTodos';
import type { NoteProps } from '../hooks/useNoteDrag';
import { NOTE, freeSpot, noteWidth, squeezed, tidy, type Spot, type Todo } from '../logic/todo';
import { StickyNote } from './StickyNote';
import { Strings, type StringsHandle } from './Strings';
import type { TaskProps } from './TaskParts';

/** Where nothing has a size, as in tests. */
const WIDTH = 1000;
const MIN_HEIGHT = 480;

export interface BoardHandle {
  /** Room for a new note. */
  free(): Pick<Todo, 'x' | 'y'>;
  /** The place for a new note with its middle under the mouse. */
  under(at: { clientX: number; clientY: number }): Pick<Todo, 'x' | 'y'>;
  /** Every note in its place in neat rows. */
  tidied(): NotePlace[];
}

interface Props {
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
  onPlace: (places: NotePlace[]) => void;
  /** The strings between them. */
  links: [from: string, to: string][];
  onConnect: (from: string, to: string) => void;
  onDisconnect: (from: string, to: string) => void;
  /** Puts it on top, along with another change. */
  onRaise: (id: string, change?: Partial<Pick<Todo, 'x' | 'y' | 'width'>>) => void;
}

/**
 * Sticky notes, each where you put it. In a narrower window than that was in, they go in rows if they would cover
 * each other. That is only for show, until you move one: then what you see becomes the layout.
 */
export function Board({ todos, taskProps, zoom: wanted, handle, arranged, onArrange, onRefit, onAdd, onPlace, links, onConnect, onDisconnect, onRaise }: Props) {
  const root = useRef<HTMLUListElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  // There, the notes just follow each other.
  const zoom = narrow ? 1 : wanted;
  const [width, setWidth] = useState(WIDTH);
  const [bottom, setBottom] = useState(0);
  const reach = Math.max(1, width - NOTE.width);
  const share = ({ left, top }: Spot, of = width) => ({ x: Math.min(2, left / Math.max(1, of - NOTE.width)), y: top });
  /** Where the notes are while they're in rows for a narrow window. */
  const [fitted, setFitted] = useState<Record<string, Spot> | null>(null);
  /** One that is wider than usual could stick out. */
  const leftOf = (x: number, own: number, of = width) => Math.min(x * Math.max(1, of - NOTE.width), Math.max(0, of - own));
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
    const el = root.current!;
    const measure = () => el.clientWidth > 0 && setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const measured = root.current!.clientWidth;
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

  handle.current = {
    free: () => {
      if (narrow) return { x: null, y: null };
      if (fitted) return share(freeSpot(placed(arranged!), arranged!), arranged!);
      onArrange(width);
      return share(freeSpot(placed(), width));
    },
    tidied: () => {
      onArrange(width);
      return tidy(shown(), width).map((note) => ({ id: note.id, ...share(note) }));
    },
    under: (at) => spotAt(at, NOTE.width / 2, NOTE.height / 2),
  };
  /** Before something is put in a place by hand. */
  const settle = () => {
    if (fitted) onRefit(shown().map((note) => ({ id: note.id, ...share(note) })), width);
    else onArrange(width);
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
    if (narrow) return { x: null, y: null };
    const box = root.current!.getBoundingClientRect();
    settle();
    return share({ left: Math.min(reach, Math.max(0, (clientX - box.left) / zoom - dx)), top: Math.max(0, (clientY - box.top) / zoom - dy) });
  };
  const height = Math.max(MIN_HEIGHT, bottom);
  const noteProps = (item: Todo): NoteProps => ({
    size: narrow ? null : { width, height: Math.max(height, root.current?.clientHeight ?? 0) },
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
      onRaise(item.id, { width: to });
    },
    onFollow: (at) => strings.current?.follow(item.id, at && pinOf(at)),
    onDraw: (at) => draw(item.id, at),
    onDrawn: (at) => drawn(item.id, at),
    aimed: aimed === item.id,
    onPoint: (on) => setPointed(on && links.some((link) => link.includes(item.id)) ? item.id : null),
    lit: lit.has(item.id),
  });
  return (
    <ul
      ref={root}
      className="board"
      aria-label="Board"
      data-zoomed={zoom < 1 || undefined}
      style={narrow ? undefined : zoom < 1 ? ({ scale: String(zoom), '--zoom': zoom, '--height': `${height}px` } as CSSProperties) : { minHeight: height }}
      onDoubleClick={(e) => {
        if (e.target !== e.currentTarget) return;
        // With the mouse where the text starts.
        onAdd(spotAt(e, 24, 24));
      }}
    >
      {todos.map((todo) => (
        <StickyNote key={todo.id} {...taskProps(todo)} {...noteProps(todo)} />
      ))}
      {!narrow && <Strings links={links} pins={pins} front={pointed} handle={strings} onRemove={onDisconnect} />}
    </ul>
  );
}
