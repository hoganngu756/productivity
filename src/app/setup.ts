import { SUBJECTS, type Subject } from '../features/notes';
import { DEFAULT_SETTINGS, type TimerData } from '../features/timer';
import type { StorageAdapter } from '../lib/storage';

/** What someone uses the app for. */
export interface Setup {
  subjects: Subject[];
  /** Whether the LeetCode tab shows. */
  leetcode: boolean;
}

export interface SetupStore {
  /** Null the first time the app opens, until the welcome is answered. */
  initial: Setup | null;
  save(setup: Setup): void;
  /** Calls back when another tab saves it. Returns a function that stops it. */
  subscribe(listener: (setup: Setup) => void): () => void;
}

const KEY = 'app.setup';
/** From before the app asked. */
const BEFORE: Setup = { subjects: ['computer-science'], leetcode: true };
export const EXISTING_SETUP: SetupStore = { initial: BEFORE, save: () => {}, subscribe: () => () => {} };

const sanitizeSetup = (raw: unknown): Setup | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const { subjects, leetcode } = raw as Record<string, unknown>;
  return {
    subjects: SUBJECTS.map((s) => s.id).filter((id) => Array.isArray(subjects) && subjects.includes(id)),
    leetcode: leetcode === true,
  };
};

/** `lists` are all that can hold someone's work. Any that is stored, even empty, means the app was used before. */
export async function loadSetup(storage: StorageAdapter, lists: { load(): Promise<unknown> }[], timer: TimerData): Promise<SetupStore> {
  const read = async () => sanitizeSetup(await storage.get<unknown>(KEY));
  const [stored, ...found] = await Promise.all([read(), ...lists.map((list) => list.load())]);
  // The timer also saves when nobody touched it, so only what differs counts.
  const used =
    found.some((list) => list !== undefined) ||
    timer.sessions.length > 0 ||
    JSON.stringify(timer.settings) !== JSON.stringify(DEFAULT_SETTINGS);
  return {
    initial: stored ?? (used ? BEFORE : null),
    save: (setup) => void storage.set(KEY, setup),
    subscribe: (listener) => storage.subscribe(KEY, () => void read().then((setup) => setup && listener(setup))),
  };
}
