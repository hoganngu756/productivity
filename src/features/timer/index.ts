// Public surface of the timer feature. Other parts of the app import from here only.
export { TimerFeature } from './components/TimerFeature';
export { SettingsPanel as TimerSettingsPanel, type TimerSettingsProps } from './components/SettingsPanel';
export { endText, type SessionEnd } from './logic/sessionEnd';
export type { TimerHandle, TimerStatusChange } from './hooks/useTimer';
export { PHASE_LABELS } from './logic/phases';
export { DEFAULT_SETTINGS, sanitizeSettings, type TimerSettings } from './logic/settings';
export {
  createTimerRepository,
  mergeSessions,
  sanitizeSessions,
  type SessionRecord,
  type TimerData,
  type TimerRepository,
} from './services/repository';
