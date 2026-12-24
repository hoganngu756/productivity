// Public surface of the timer feature. Other parts of the app import from here only.
export { TimerFeature } from './components/TimerFeature';
export type { TimerHandle } from './hooks/useTimer';
export { DEFAULT_SETTINGS, sanitizeSettings, type TimerSettings } from './logic/settings';
export {
  createTimerRepository,
  mergeSessions,
  sanitizeSessions,
  type SessionRecord,
  type TimerData,
  type TimerRepository,
} from './services/repository';
