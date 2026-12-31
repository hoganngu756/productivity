/** Formatting of the text of a task. The text itself stays plain, so that search and everything else can use it as it is. */
export const MARK_KINDS = ['bold', 'italic', 'underline'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

/** From one place in the text up to another. */
export interface TextMark {
  kind: MarkKind;
  from: number;
  to: number;
}

/** In a fixed order, without empty ones, and with those that touch joined. */
const tidyMarks = (marks: readonly TextMark[]): TextMark[] =>
  MARK_KINDS.flatMap((kind) => {
    const joined: TextMark[] = [];
    for (const mark of marks.filter((m) => m.kind === kind && m.from < m.to).sort((a, b) => a.from - b.from)) {
      const last = joined.at(-1);
      if (last && mark.from <= last.to) last.to = Math.max(last.to, mark.to);
      else joined.push({ ...mark });
    }
    return joined;
  });

/** Turns it on for all of the selection, or off when all of it has it. */
export function toggleMark(marks: readonly TextMark[], kind: MarkKind, from: number, to: number): TextMark[] {
  const isOn = marks.some((m) => m.kind === kind && m.from <= from && m.to >= to);
  if (!isOn) return tidyMarks([...marks, { kind, from, to }]);
  return tidyMarks(
    marks.flatMap((m) => (m.kind === kind ? [{ ...m, to: Math.min(m.to, from) }, { ...m, from: Math.max(m.from, to) }] : [m])),
  );
}

/** What text typed at this place gets: the same as the letter before it. */
export const kindsAt = (marks: readonly TextMark[], at: number): MarkKind[] =>
  marks.filter((m) => m.from < at && m.to >= at).map((m) => m.kind);

/**
 * Keeps the formatting on the same words after an edit. `caret` is where the cursor ended up, which tells which of
 * several equal letters was typed or deleted. `chosen` is the formatting picked for what is typed next.
 */
export function editMarks(marks: readonly TextMark[], before: string, after: string, caret: number, chosen?: readonly MarkKind[]): TextMark[] {
  let kept = after.length - caret;
  if (!before.endsWith(after.slice(caret))) {
    kept = 0;
    while (kept < Math.min(before.length, after.length) && before.at(-1 - kept) === after.at(-1 - kept)) kept += 1;
  }
  const [oldEnd, newEnd] = [before.length - kept, after.length - kept];
  let start = 0;
  while (start < Math.min(oldEnd, newEnd) && before[start] === after[start]) start += 1;

  // Text that takes the place of other text looks like the start of that.
  const kinds = chosen ?? kindsAt(marks, start < oldEnd ? start + 1 : start);
  const moved = newEnd - oldEnd;
  return tidyMarks([
    ...marks.flatMap((m) => [
      { ...m, to: Math.min(m.to, start) },
      { ...m, from: Math.max(m.from, oldEnd) + moved, to: m.to + moved },
    ]),
    ...kinds.map((kind) => ({ kind, from: start, to: newEnd })),
  ]);
}

/** Those of a part of the text, for when that goes on by itself. */
export const cutMarks = (marks: readonly TextMark[], from: number, to: number): TextMark[] =>
  tidyMarks(marks.map((m) => ({ ...m, from: Math.max(m.from, from) - from, to: Math.min(m.to, to) - from })));

/** The text in pieces that look the same all through, also cut at the places in `at`. */
export function segments(text: string, marks: readonly TextMark[], at: readonly number[] = []): { text: string; kinds: MarkKind[] }[] {
  const cuts = [...new Set([0, text.length, ...at, ...marks.flatMap((m) => [m.from, m.to])])].sort((a, b) => a - b);
  return cuts.slice(1).map((to, i) => ({ text: text.slice(cuts[i], to), kinds: kindsAt(marks, to) }));
}

/** Drops anything in storage that isn't formatting of a text this long. */
export const sanitizeMarks = (raw: unknown, length: number): TextMark[] =>
  tidyMarks(
    (Array.isArray(raw) ? raw : [])
      .filter((m): m is TextMark => MARK_KINDS.includes(m?.kind) && Number.isInteger(m.from) && Number.isInteger(m.to))
      .map(({ kind, from, to }) => ({ kind, from: Math.max(0, from), to: Math.min(length, to) })),
  );
