/** Anything kept in a list that several browser tabs may change. */
export interface Synced {
  id: string;
  /** Epoch ms. */
  updatedAt: number;
}

const byId = <T extends Synced>(items: readonly T[]) => new Map(items.map((item) => [item.id, item]));

/** Applies an edit. The time always moves forward: it is how tabs and backups tell copies of an item apart. */
export function withEdit<T extends Synced>(item: T, patch: Partial<Omit<T, 'id' | 'updatedAt'>>, now = Date.now()): T {
  return { ...item, ...patch, updatedAt: Math.max(now, item.updatedAt + 1) };
}

/** Whether both lists hold the same items at the same edits, in any order. */
export function sameItems(a: readonly Synced[], b: readonly Synced[]): boolean {
  const others = byId(b);
  return a.length === b.length && a.every((item) => others.get(item.id)?.updatedAt === item.updatedAt);
}

/**
 * Combines this tab's items with what another tab saved. `base` is what both started from, which tells
 * "deleted here" from "added there". When both changed an item, the newer edit wins, and an edit beats a
 * deletion. Returns `mine` itself when there is nothing to take over.
 */
export function mergeTabs<T extends Synced>(base: readonly T[], mine: T[], theirs: readonly T[]): T[] {
  const before = byId(base);
  const here = byId(mine);
  const there = byId(theirs);

  const added = theirs.filter((item) => !here.has(item.id) && before.get(item.id)?.updatedAt !== item.updatedAt);
  const kept = mine.flatMap((item) => {
    const other = there.get(item.id);
    if (other) return other.updatedAt > item.updatedAt ? [other] : [item];
    return before.get(item.id)?.updatedAt === item.updatedAt ? [] : [item];
  });
  const unchanged = added.length === 0 && kept.length === mine.length && kept.every((item, i) => item === mine[i]);
  return unchanged ? mine : [...added, ...kept];
}
