import type { Problem } from './problem';

const byId = (problems: readonly Problem[]) => new Map(problems.map((p) => [p.id, p]));

/** Whether both lists hold the same problems at the same edits, in any order. */
export function sameProblems(a: readonly Problem[], b: readonly Problem[]): boolean {
  const others = byId(b);
  return a.length === b.length && a.every((p) => others.get(p.id)?.updatedAt === p.updatedAt);
}

/**
 * Combines this tab's problems with what another tab saved. `base` is what both started from, which tells
 * "deleted here" from "added there". When both changed a problem, the newer edit wins, and an edit beats a
 * deletion. Returns `mine` itself when there is nothing to take over.
 */
export function mergeTabs(base: readonly Problem[], mine: Problem[], theirs: readonly Problem[]): Problem[] {
  const before = byId(base);
  const here = byId(mine);
  const there = byId(theirs);

  const added = theirs.filter((p) => !here.has(p.id) && before.get(p.id)?.updatedAt !== p.updatedAt);
  const kept = mine.flatMap((p) => {
    const other = there.get(p.id);
    if (other) return other.updatedAt > p.updatedAt ? [other] : [p];
    return before.get(p.id)?.updatedAt === p.updatedAt ? [] : [p];
  });
  const unchanged = added.length === 0 && kept.length === mine.length && kept.every((p, i) => p === mine[i]);
  return unchanged ? mine : [...added, ...kept];
}
