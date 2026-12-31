import { useCallback, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { useButtonSounds, useSpaceToToggle, useTimer, type TimerHandle, type UseTimerOptions } from '../hooks/useTimer';
import { Notice } from '../../../components/Notice';
import { useShortcuts } from '../../../lib/useShortcuts';
import { doneText, endText, type SessionEnd } from '../logic/sessionEnd';
import { PHASE_LABELS } from '../logic/phases';
import { playClick } from '../services/chime';
import { phaseDurationMs } from '../logic/settings';
import { Clock } from './Clock';
import { MiniTimer } from './MiniTimer';
import { PhaseTabs } from './PhaseTabs';
import type { TimerSettingsProps } from './SettingsPanel';

const PROMPTS = {
  focus: 'Time to focus.',
  shortBreak: 'Take a short break.',
  longBreak: 'Take a long break.',
} as const;

interface Props extends UseTimerOptions {
  /** False while another view is showing: the timer keeps running, but Space no longer toggles it. */
  active?: boolean;
  handleRef?: Ref<TimerHandle>;
  onOpenSettings?: () => void;
  /** The window with the settings, while it is open. It shows over any view. */
  settingsWindow?: (timer: TimerSettingsProps) => ReactNode;
}

export function TimerFeature({ active = true, handleRef, onOpenSettings, settingsWindow, ...props }: Props) {
  /** The last one that ended, until you go on. */
  const [ended, setEnded] = useState<SessionEnd | null>(null);
  /** You were here then. Other views have a message of their own, so it isn't read out again. */
  const [wasHere, setWasHere] = useState(false);
  const onEnd = (end: SessionEnd) => {
    setEnded(end);
    setWasHere(active);
    props.onEnd?.(end);
  };
  const { settings, state, stopped, todayFocus, remainingMs, title, actions, handle } = useTimer({ ...props, onEnd });
  useImperativeHandle(handleRef, () => handle, [handle]);
  useButtonSounds(settings.buttonSounds);
  // Space acts as the Start/Pause button, so it clicks too.
  const { buttonSounds } = settings;
  const toggleFromKeyboard = useCallback(() => {
    if (buttonSounds) playClick();
    actions.toggle();
  }, [buttonSounds, actions]);
  useSpaceToToggle(toggleFromKeyboard, active);
  const root = useRef<HTMLDivElement>(null);
  const withClick = (act: () => void) => () => {
    if (buttonSounds) playClick();
    act();
  };
  useShortcuts({
    root,
    keys: { r: withClick(actions.reset), s: withClick(actions.skip) },
    onUndo: (way, field) => {
      if (way === 'redo' || field || !stopped) return false;
      stopped.resume();
      return true;
    },
  });

  const interval = settings.longBreakInterval;
  const inRound = todayFocus % interval;
  const filledDots = state.phase === 'longBreak' && todayFocus > 0 && inRound === 0 ? interval : inRound;
  const running = state.status === 'running';
  if (wasHere && !active) setWasHere(false);
  if (ended && (state.phase !== ended.next || running !== ended.started)) setEnded(null);
  const paused = state.status === 'paused';
  // One that started by itself needs no press, so there it's news for only a while.
  const isNews = ended && (!running || phaseDurationMs(state.phase, settings) - remainingMs < 60_000);
  /** The phase you're in the middle of, if you are. */
  const session = state.status === 'idle' ? null : state.phase;
  /** The session that the small timer was closed in. It's back for the next one. */
  const [hiddenIn, setHiddenIn] = useState<typeof session>(null);
  if (hiddenIn && hiddenIn !== session) setHiddenIn(null);

  /** The one whose message is gone. ⌘Z still works. */
  const [told, setTold] = useState<typeof stopped>(null);
  const notice = useMemo(() => {
    if (!stopped || stopped === told) return null;
    const what = stopped.phase === 'focus' ? 'focus session' : PHASE_LABELS[stopped.phase].toLowerCase();
    return { text: `Stopped your ${what}.`, undo: stopped.resume };
  }, [stopped, told]);

  return (
    <div ref={root} className="timer" data-phase={state.phase}>
      <h1 className="visually-hidden" tabIndex={-1}>
        Timer
      </h1>
      {!active && settings.showSmallTimer && session && hiddenIn !== session && (
        <MiniTimer
          phase={state.phase}
          running={running}
          remainingMs={remainingMs}
          onToggle={actions.toggle}
          onHide={() => setHiddenIn(session)}
        />
      )}
      <p className="visually-hidden" aria-live="polite">
        {ended && wasHere && endText(ended)}
      </p>
      <Notice notice={notice} onClose={() => setTold(stopped)} />
      <button type="button" className="timer__settings" aria-haspopup="dialog" onClick={onOpenSettings}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
          <circle cx="16" cy="7" r="3" />
          <circle cx="8" cy="17" r="3" />
        </svg>
        Timer settings
      </button>
      <div className="timer__card">
        <PhaseTabs current={state.phase} onSelect={actions.selectPhase} />

        <Clock
          phase={state.phase}
          status={state.status}
          remainingMs={remainingMs}
          minutes={settings.durations[state.phase]}
          onLength={(minutes) => actions.updateSettings({ durations: { ...settings.durations, [state.phase]: minutes } })}
        />

        <div className="timer__controls">
          <button type="button" className="icon-button" onClick={actions.reset} aria-disabled={state.status === 'idle' || undefined} title="Reset (R)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
            </svg>
            <span>Reset</span>
          </button>
          <button type="button" className="primary-button" onClick={actions.toggle}>
            {running ? 'Pause' : paused ? 'Resume' : 'Start'}
          </button>
          <button type="button" className="icon-button" onClick={actions.skip} title="Skip (S)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5l10 7-10 7zM19 5v14" />
            </svg>
            <span>Skip</span>
          </button>
        </div>

        <div className="timer__meta">
          <p className="timer__prompt">{paused ? 'Paused' : isNews ? doneText(ended) : PROMPTS[state.phase]}</p>
          <div className="timer__round">
            <div className="timer__dots" role="img" aria-label={`${filledDots} of ${interval} focus sessions before a long break`}>
              {Array.from({ length: interval }, (_, i) => (
                <span key={i} className="timer__dot" data-filled={i < filledDots} />
              ))}
            </div>
            <span>{state.phase === 'longBreak' ? `${filledDots} of ${interval} done` : `${filledDots} of ${interval} until a long break`}</span>
          </div>
          <p className="timer__today">
            {todayFocus} focus {todayFocus === 1 ? 'session' : 'sessions'} today
            <span className="timer__key"> · Space to start/pause</span>
          </p>
        </div>
      </div>
      {settingsWindow &&
        createPortal(
          settingsWindow({ settings, title, inSession: state.status !== 'idle', onChange: actions.updateSettings }),
          document.body,
        )}
    </div>
  );
}
