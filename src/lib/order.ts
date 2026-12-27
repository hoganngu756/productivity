import { withEdit, type Synced } from './sync';

/** Something you can put in your own order. Only the order of positions matters, so one can move without the others. */
export interface Placed extends Synced {
  position: number;
}

/** `order`, which has to be sorted, with the item at place `from` moved to place `to`. */
export function moveInOrder<T extends Placed>(sorted: readonly T[], from: number, to: number): T[] {
  const order = [...sorted];
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  const place = (item: T, position: number) => withEdit<Placed>(item, { position }) as T;
  const before = order[to - 1]?.position ?? order[to + 1].position - 2;
  const after = order[to + 1]?.position ?? before + 2;
  const position = (before + after) / 2;
  if (before < position && position < after) return order.map((t) => (t === moved ? place(t, position) : t));
  // No room left between the two: number them all afresh.
  return order.map((t, i) => (t.position === i ? t : place(t, i)));
}
