import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNow } from '../../../lib/useNow';
import { PHASE_LABELS, type Phase } from '../logic/phases';
import { phaseDurationMs, sanitizeSettings, type TimerSettings } from '../logic/settings';
import * as timer from '../logic/timer';
import type { SessionEnd } from '../logic/sessionEnd';
import { documentTitle } from '../logic/title';
import { playChime, playClick, primeAudio } from '../services/chime';
import { inFirstWindow } from '../services/firstWindow';
import { showNotification } from '../services/notify';
import { focusOnDayOf, mergeSessions, type SessionRecord, type TimerData, type TimerRepository } from '../services/repository';
import { startTicker } from '../services/ticker';

export interface UseTimerOptions {
  initial: TimerData;
  repository: TimerRepository;
  /** What the window is called while another view shows and the timer isn't running. */
  otherTitle?: string;
  onStatus?: (status: TimerStatusChange) => void;
  onEnd?: (end: SessionEnd) => void;
}

export interface TimerStatusChange {
  phase: Phase;
  running: boolean;
}

/** What the rest of the app may do with the timer: start it, and back it up. */
export interface TimerHandle {
  start(): void;
  latest(): Pick<TimerData, 'settings' | 'sessions'>;
  /** Adds sessions from a backup, and takes over its settings unless they are null. */
  restore(sessions: SessionRecord[], settings: TimerSettings | null): void;
}

/** Wires the pure timer logic to the clock, the worker ticker, storage, sound and notifications. */
export function useTimer({ initial, repository, otherTitle, onStatus, onEnd }: UseTimerOptions) {
  const [settings, setSettingsState] = useState(initial.settings);
  const [state, setState] = useState(initial.state);
  const [sessions, setSessions] = useState(initial.sessions);
  const [now, setNow] = useState(() => Date.now());

  // Refs give event handlers (worker ticks, key presses) the latest values without re-subscribing.
  const settingsRef = useRef(settings);
  const stateRef = useRef(state);
  const sessionsRef = useRef(sessions);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  /** What was stopped before it was over, to carry on with until the timer starts again. */
  const [stopped, setStopped] = useState<{ phase: Phase; resume: () => void } | null>(null);

  const commit = useCallback(
    (next: timer.TimerState) => {
      if (next === stateRef.current) return;
      stateRef.current = next;
      setState(next);
      setNow(Date.now());
      void repository.saveState(next);
    },
    [repository],
  );

  const onComplete = useCallback(
    (completed: Phase, next: timer.TimerState, at: number) => {
      const s = settingsRef.current;
      const record: SessionRecord = { phase: completed, completedAt: at, durationMs: phaseDurationMs(completed, s) };
      sessionsRef.current = [...sessionsRef.current, record];
      setSessions(sessionsRef.current);
      void repository.saveSessions(sessionsRef.current);

      onEndRef.current?.({ phase: completed, next: next.phase, started: next.status === 'running' });
      // Those are for the moment that it ends.
      if (timer.endedWhileAway(at, Date.now())) return;
      inFirstWindow(`end ${at}`, () => {
        if (s.chime) playChime();
        if (s.notifications) {
          const nextLabel = PHASE_LABELS[next.phase];
          showNotification(
            `${PHASE_LABELS[completed]} complete`,
            next.status === 'running' ? `${nextLabel} has started.` : `Up next: ${nextLabel}.`,
          );
        }
      });
    },
    [repository],
  );

  const onTick = useCallback(() => {
    const t = Date.now();
    setNow(t);
    // It may have ended while the app was closed or the computer asleep.
    const endedAt = Math.min(t, stateRef.current.endsAt ?? t);
    // Long breaks come after so many sessions in a day.
    const completedFocus = focusOnDayOf(sessionsRef.current, endedAt);
    const result = timer.tick({ ...stateRef.current, completedFocus }, settingsRef.current, t);
    if (!result.completed) return;
    commit(result.state);
    onComplete(result.completed, result.state, endedAt);
  }, [commit, onComplete]);

  // Other windows show the same timer. What they saved isn't saved again.
  useEffect(
    () =>
      repository.subscribe((theirs) => {
        if (theirs.settings) {
          settingsRef.current = theirs.settings;
          setSettingsState(theirs.settings);
        }
        if (theirs.sessions) {
          const merged = mergeSessions(sessionsRef.current, theirs.sessions);
          if (merged.added > 0) {
            sessionsRef.current = merged.sessions;
            setSessions(merged.sessions);
          }
        }
        const next = theirs.state;
        if (!next) return;
        const mine = stateRef.current;
        stateRef.current = next;
        setState(next);
        setNow(Date.now());
        setStopped(null);
        // They were just ahead in noticing the end, and chimed.
        const over = mine.status === 'running' && Date.now() > mine.endsAt! - 500 && next.phase !== mine.phase;
        if (over) onEndRef.current?.({ phase: mine.phase, next: next.phase, started: next.status === 'running' });
      }),
    [repository],
  );

  // Tick from the worker only while running.
  useEffect(() => {
    if (state.status !== 'running') return;
    const ticker = startTicker(onTick);
    return () => ticker.stop();
  }, [state.status, onTick]);

  // Catch up immediately when the tab becomes visible again (and once on load,
  // in case a restored session already ended while the app was closed).
  useEffect(() => {
    onTick();
    const onVisible = () => {
      if (document.visibilityState === 'visible') onTick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [onTick]);

  const actions = useMemo(() => {
    /** Goes to a state in which the time of this one is lost. */
    const leave = (next: timer.TimerState) => {
      const before = stateRef.current;
      if (next === before) return;
      const paused = timer.pause(before, Date.now());
      commit(next);
      // Otherwise there was nothing to lose, and what you stopped before can still be carried on with.
      if (before.status === 'idle') return;
      setStopped({
        phase: before.phase,
        resume: () => {
          setStopped(null);
          commit(before.status === 'running' ? timer.start(paused, Date.now()) : paused);
        },
      });
    };
    return {
      toggle() {
        primeAudio();
        setStopped(null);
        commit(timer.toggle(stateRef.current, Date.now()));
      },
      reset: () => leave(timer.reset(stateRef.current, settingsRef.current)),
      skip: () => leave(timer.skip(stateRef.current, settingsRef.current)),
      selectPhase: (phase: Phase) => leave(timer.selectPhase(stateRef.current, phase, settingsRef.current)),
      updateSettings(patch: Partial<TimerSettings>) {
        const next = sanitizeSettings({ ...settingsRef.current, ...patch });
        settingsRef.current = next;
        setSettingsState(next);
        void repository.saveSettings(next);
        commit(timer.applySettings(stateRef.current, next));
      },
    };
  }, [commit, repository]);

  const handle = useMemo(
    (): TimerHandle => ({
      start: () => {
        if (stateRef.current.status !== 'running') actions.toggle();
      },
      latest: () => ({ settings: settingsRef.current, sessions: sessionsRef.current }),
      restore(more, restored) {
        const merged = mergeSessions(sessionsRef.current, more);
        if (merged.added > 0) {
          sessionsRef.current = merged.sessions;
          setSessions(merged.sessions);
          void repository.saveSessions(merged.sessions);
        }
        // Every browser asks for permission to notify, so that one can't be restored.
        if (restored) actions.updateSettings({ ...restored, notifications: settingsRef.current.notifications });
      },
    }),
    [actions, repository],
  );

  const remainingMs = timer.getRemainingMs(state, now);
  const title = documentTitle(state.phase, remainingMs, settings.hideCountdownInTab);

  const shownTitle = state.status === 'running' ? title : (otherTitle ?? title);
  useEffect(() => {
    document.title = shownTitle;
  }, [shownTitle]);

  const running = state.status === 'running';
  /** Goes on while nothing runs too, so that a new day starts at zero. */
  const clock = Math.max(now, useNow());
  useEffect(() => onStatus?.({ phase: state.phase, running }), [onStatus, state.phase, running]);

  return { settings, state, stopped, todayFocus: focusOnDayOf(sessions, clock), remainingMs, title, actions, handle };
}

/** Space toggles start/pause, except in a form field, on a button you went to with the keyboard, or with a window open. */
export function useSpaceToToggle(toggle: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    // A click leaves the focus on its button too, and then Space is still for the timer.
    let byKeyboard = false;
    const onPointerDown = () => {
      byKeyboard = false;
    };
    const isTaken = (target: EventTarget | null) =>
      document.querySelector('dialog[open]') !== null ||
      (target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          (byKeyboard && target.closest('button, summary') !== null)));

    const onKeyDown = (e: KeyboardEvent) => {
      // The arrow keys go from phase to phase.
      if (e.key === 'Tab' || (e.key.startsWith('Arrow') && e.target instanceof Element && e.target.closest('[role="tab"]'))) byKeyboard = true;
      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || isTaken(e.target)) return;
      // Stop a focused button from also "clicking" on Space.
      e.preventDefault();
      if (!e.repeat) toggle();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTaken(e.target)) e.preventDefault();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [toggle, enabled]);
}

/** Plays a click for every button or switch press on the page. */
export function useButtonSounds(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('button, [role="switch"]')) playClick();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled]);
}
