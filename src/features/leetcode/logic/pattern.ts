import type { Problem } from './problem';

/** The topics of the NeetCode lists, in their order. */
export const PATTERN_LABELS = {
  'arrays-hashing': 'Arrays & Hashing',
  'two-pointers': 'Two Pointers',
  'sliding-window': 'Sliding Window',
  stack: 'Stack',
  'binary-search': 'Binary Search',
  'linked-list': 'Linked List',
  trees: 'Trees',
  heap: 'Heap / Priority Queue',
  backtracking: 'Backtracking',
  tries: 'Tries',
  graphs: 'Graphs',
  'advanced-graphs': 'Advanced Graphs',
  'dp-1d': '1-D Dynamic Programming',
  'dp-2d': '2-D Dynamic Programming',
  greedy: 'Greedy',
  intervals: 'Intervals',
  'math-geometry': 'Math & Geometry',
  'bit-manipulation': 'Bit Manipulation',
} as const;
export type Pattern = keyof typeof PATTERN_LABELS;
export const PATTERNS = Object.keys(PATTERN_LABELS) as Pattern[];
export const isPattern = (v: unknown): v is Pattern => PATTERNS.includes(v as Pattern);

/** Tags that mean a pattern, as `plain` writes them. */
const TAGS: Record<Pattern, string[]> = {
  'arrays-hashing': ['array', 'hash', 'hashing', 'hashmap', 'hashtable', 'hashset', 'arrayhashing', 'arraysandhashing', 'string', 'prefixsum'],
  'two-pointers': ['twopointer', '2pointer'],
  'sliding-window': ['slidingwindow'],
  stack: ['stack', 'monotonicstack'],
  'binary-search': ['binarysearch'],
  'linked-list': ['linkedlist'],
  trees: ['tree', 'binarytree', 'binarysearchtree', 'bst'],
  heap: ['heap', 'priorityqueue', 'heappriorityqueue'],
  backtracking: ['backtracking', 'backtrack'],
  tries: ['trie', 'prefixtree'],
  graphs: ['graph', 'unionfind', 'topologicalsort'],
  'advanced-graphs': ['advancedgraph', 'dijkstra', 'shortestpath', 'minimumspanningtree'],
  'dp-1d': ['1ddp', '1ddynamicprogramming', 'dp1d'],
  'dp-2d': ['2ddp', '2ddynamicprogramming', 'dp2d'],
  greedy: ['greedy'],
  intervals: ['interval'],
  'math-geometry': ['math', 'geometry', 'mathgeometry'],
  'bit-manipulation': ['bitmanipulation', 'bit'],
};

/** "Two-Pointers" → "twopointer". */
const plain = (tag: string) => tag.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '');
const byTag = new Map(PATTERNS.flatMap((pattern) => TAGS[pattern].map((tag) => [plain(tag), pattern] as const)));

/** The first tag that names a pattern decides. Arrays only do when nothing else does, as they are in most problems. */
export function patternFromTags(tags: readonly string[]): Pattern | null {
  const found = tags.flatMap((tag) => byTag.get(plain(tag)) ?? []);
  return found.find((pattern) => pattern !== 'arrays-hashing') ?? found[0] ?? null;
}

export interface PatternGroup {
  /** Tells it from the others, "No pattern" included. */
  key: string;
  pattern: Pattern | null;
  label: string;
  problems: Problem[];
}

/** Those with problems in them, in NeetCode's order, then what has no pattern. */
export function groupByPattern(problems: readonly Problem[]): PatternGroup[] {
  return [...PATTERNS, null]
    .map((pattern) => ({
      key: pattern ?? 'none',
      pattern,
      label: pattern ? PATTERN_LABELS[pattern] : 'No pattern',
      problems: problems.filter((p) => p.pattern === pattern),
    }))
    .filter((group) => group.problems.length > 0);
}
