import { useLayoutEffect, useRef, useState } from 'react';
import { useMedia } from '../../../lib/useMedia';
import type { NotePlace } from '../hooks/useTodos';
import { NOTE, freeSpot, tidy, type Spot, type Todo } from '../logic/todo';
import { StickyNote } from './StickyNote';
import type { TaskProps } from './TaskParts';

/** Where nothing has a size, as in tests. */
const WIDTH = 1000;
const MIN_HEIGHT = 480;

export interface BoardHandle {
  /** Room for a new note. */
  free(): Pick<Todo, 'x' | 'y'>;
  /** Every note in its place in neat rows. */
  tidied(): NotePlace[];
}

interface Props {
  todos: Todo[];
  taskProps: (todo: Todo) => TaskProps;
  handle: React.MutableRefObject<BoardHandle | null>;
  onAdd: (at: Pick<Todo, 'x' | 'y'>) => void;
  onPlace: (places: NotePlace[]) => void;
  onRaise: (id: string, at?: Pick<Todo, 'x' | 'y'>) => void;
}

/** Sticky notes, each where you put it. */
export function Board({ todos, taskProps, handle, onAdd, onPlace, onRaise }: Props) {
  const root = useRef<HTMLUListElement>(null);
  const narrow = useMedia('(max-width: 640px)');
  const [width, setWidth] = useState(WIDTH);
  const [bottom, setBottom] = useState(0);
  const reach = Math.max(1, width - NOTE.width);
  const share = ({ left, top }: Spot) => ({ x: Math.min(1, left / reach), y: top });

  const heightOf = (id: string) => {
    const el = ([...root.current!.children] as HTMLElement[]).find((child) => child.dataset.id === id);
    return el?.offsetHeight || NOTE.height;
  };
  /** The notes that have a place, in pixels. */
  const placed = () =>
    todos.flatMap(({ id, x, y }) => {
      if (x === null || y === null) return [];
      return [{ id, left: x * reach, top: y, height: heightOf(id) }];
    });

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
    const notes = placed();
    // Room under the lowest note, to drag another one there.
    setBottom(Math.max(0, ...notes.map((n) => n.top + n.height)) + 120);
    // Tasks from the list, or an older version.
    const lost = todos.filter((t) => t.x === null || t.y === null);
    // On the first time here, the width isn't known yet; this runs again when it is.
    if (narrow || lost.length === 0 || (root.current!.clientWidth || width) !== width) return;
    onPlace(
      lost.map(({ id }) => {
        const height = heightOf(id);
        const spot = { ...freeSpot(notes, width, height), height };
        notes.push({ id, ...spot });
        return { id, ...share(spot) };
      }),
    );
  });

  handle.current = {
    free: () => (narrow ? { x: null, y: null } : share(freeSpot(placed(), width))),
    tidied: () => tidy(placed(), width).map((note) => ({ id: note.id, ...share(note) })),
  };

  const height = Math.max(MIN_HEIGHT, bottom);
  return (
    <ul
      ref={root}
      className="board"
      aria-label="Board"
      style={narrow ? undefined : { minHeight: height }}
      onDoubleClick={(e) => {
        if (e.target !== e.currentTarget) return;
        if (narrow) return onAdd({ x: null, y: null });
        const box = e.currentTarget.getBoundingClientRect();
        // With the mouse where the text starts.
        const left = Math.min(reach, Math.max(0, e.clientX - box.left - 24));
        onAdd(share({ left, top: Math.max(0, e.clientY - box.top - 24) }));
      }}
    >
      {todos.map((todo) => (
        <StickyNote
          key={todo.id}
          {...taskProps(todo)}
          size={narrow ? null : { width, height: Math.max(height, root.current?.clientHeight ?? 0) }}
          onMove={(spot) => onRaise(todo.id, share(spot))}
          onRaise={() => onRaise(todo.id)}
        />
      ))}
    </ul>
  );
}
