import type { StorageAdapter } from '../../../lib/storage';
import { isPhase, type Phase } from '../logic/phases';
import { sanitizeSettings, type TimerSettings } from '../logic/settings';
import { restoreTimerState, type TimerState } from '../logic/timer';

export interface SessionRecord {
  phase: Phase;
  /** Epoch ms. */
  completedAt: number;
  durationMs: number;
}

export interface TimerData {
  settings: TimerSettings;
  state: TimerState;
  sessions: SessionRecord[];
}

export interface TimerRepository {
  load(): Promise<TimerData>;
  saveSettings(settings: TimerSettings): Promise<boolean>;
  saveState(state: TimerState): Promise<boolean>;
  saveSessions(sessions: SessionRecord[]): Promise<boolean>;
}

const KEYS = {
  settings: 'timer.settings',
  state: 'timer.state',
  sessions: 'timer.sessions',
} as const;

/** Keeps the session log from growing without bound in localStorage. */
export const MAX_SESSIONS = 1000;

function isSessionRecord(value: unknown): value is SessionRecord {
  const r = value as SessionRecord;
  return !!r && isPhase(r.phase) && typeof r.completedAt === 'number' && typeof r.durationMs === 'number';
}

export const sanitizeSessions = (raw: unknown): SessionRecord[] => (Array.isArray(raw) ? raw.filter(isSessionRecord) : []);

/** Adds sessions from a backup, oldest first. `added` counts those that weren't here and still fit in the log. */
export function mergeSessions(mine: readonly SessionRecord[], theirs: readonly SessionRecord[]) {
  const key = (s: SessionRecord) => `${s.phase} ${s.completedAt}`;
  const known = new Set(mine.map(key));
  const all = new Map([...theirs, ...mine].map((s) => [key(s), s]));
  const sessions = [...all.values()].sort((a, b) => a.completedAt - b.completedAt).slice(-MAX_SESSIONS);
  return { sessions, added: sessions.filter((s) => !known.has(key(s))).length };
}

export function createTimerRepository(storage: StorageAdapter): TimerRepository {
  return {
    async load() {
      const [rawSettings, rawState, rawSessions] = await Promise.all([
        storage.get<unknown>(KEYS.settings),
        storage.get<unknown>(KEYS.state),
        storage.get<unknown>(KEYS.sessions),
      ]);
      const settings = sanitizeSettings(rawSettings);
      return {
        settings,
        state: restoreTimerState(rawState, settings),
        sessions: sanitizeSessions(rawSessions),
      };
    },
    saveSettings: (settings) => storage.set(KEYS.settings, settings),
    saveState: (state) => storage.set(KEYS.state, state),
    saveSessions: (sessions) => storage.set(KEYS.sessions, sessions.slice(-MAX_SESSIONS)),
  };
}
