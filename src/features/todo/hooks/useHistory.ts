import { useMemo, useRef } from 'react';
import type { EventsState } from '../../events';
import { apply, diff, join, LISTS, reverse, typedIn, type Change, type Lists } from '../logic/history';
import type { TodosState } from './useTodos';

/** Steps with the keys that come sooner after each other are one change. In ms. */
const PAUSE = 1000;
/** The oldest are forgotten. */
const LIMIT = 100;

export interface Step {
  changes: Change[];
  /** What was said when it happened. */
  text?: string;
  /** What goes with it that isn't in the lists. */
  also?: { undo: () => void; redo: () => void };
}

/** Remembers what is changed through the `todos` and `events` it returns, to undo it and do it again. */
export function useHistory(data: TodosState, eventData: EventsState) {
  const past = useRef<Step[]>([]);
  const future = useRef<Step[]>([]);
  /** What the last action did. Null when that was nothing. */
  const last = useRef<Step | null>(null);
  /** The next change is part of the last one. */
  const joining = useRef(false);
  /** You are still typing the last one. */
  const typing = useRef(false);

  /** What the next change is one step of. */
  const stepOf = useRef<string | null>(null);
  /** The last change, if more steps of it can follow. */
  const run = useRef<{ of: string; step: Step; at: number } | null>(null);

  const { actions, newest, rewrite } = data;
  const { actions: eventActions, newest: newestEvents, rewrite: rewriteEvents } = eventData;

  return useMemo(() => {
    const lists = (): Lists => ({ ...newest(), events: newestEvents() });
    const record = (changes: Change[]) => {
      last.current = null;
      const of = stepOf.current;
      stepOf.current = null;
      if (changes.length === 0) return;
      future.current = [];
      const top = past.current.at(-1);
      const id = typedIn(changes);
      const now = Date.now();
      const goesOn = of !== null && run.current?.of === of && run.current.step === top && now - run.current.at < PAUSE;
      if (!goesOn) run.current = null;
      if (top && (joining.current || goesOn || (id !== null && typing.current && typedIn(top.changes) === id))) {
        top.changes = join(top.changes, changes);
        last.current = top;
        if (goesOn) run.current!.at = now;
        if (top.changes.length === 0) past.current.pop();
        return;
      }
      last.current = { changes };
      past.current = [...past.current, last.current].slice(-LIMIT);
      typing.current = id !== null;
      if (of !== null) run.current = { of, step: last.current, at: now };
    };
    const watch = <A extends object>(from: A): A =>
      Object.fromEntries(
        Object.entries(from).map(([name, act]) => [
          name,
          (...args: unknown[]) => {
            const before = lists();
            const result = act(...args);
            if (name === 'emptyDeleted') [past.current, future.current, last.current] = [[], [], null];
            else record(diff(before, lists(), name.startsWith('move')));
            return result;
          },
        ]),
      ) as A;
    const make = (changes: Change[]) => {
      const [todos, boards, events] = LISTS.map((list) => changes.some((change) => change.list === list));
      if (todos || boards) rewrite(todos ? (all) => apply(all, 'todos', changes) : null, boards ? (all) => apply(all, 'boards', changes) : null);
      if (events) rewriteEvents((all) => apply(all, 'events', changes));
      typing.current = false;
      run.current = null;
    };
    return {
      todos: watch(actions),
      events: watch(eventActions),
      last: () => last.current,
      /** Counts what else happens right now as part of the last change, if that did anything. */
      joinRest() {
        joining.current = last.current !== null;
        setTimeout(() => (joining.current = false));
      },
      /** The next change is a step of this, such as one press of an arrow key. Those right after each other are undone at once. */
      nextIsStepOf: (what: string) => void (stepOf.current = what),
      /** The text of a task was left: typing there again is another change. */
      seal: () => void (typing.current = false),
      isTyping: (id: string) => typing.current && typedIn(past.current.at(-1)?.changes ?? []) === id,
      /** The last change, or `step` if that can still be. Returns what it did to the lists. */
      undo(step = past.current.at(-1)) {
        if (!step || !past.current.includes(step)) return null;
        // Doing it again only makes sense from how things were right after it.
        future.current = step === past.current.at(-1) ? [...future.current, step] : [];
        past.current = past.current.filter((other) => other !== step);
        const changes = reverse(step.changes);
        make(changes);
        step.also?.undo();
        return { step, changes };
      },
      redo() {
        const step = future.current.pop();
        if (!step) return null;
        past.current = [...past.current, step];
        make(step.changes);
        step.also?.redo();
        return { step, changes: step.changes };
      },
    };
  }, [actions, newest, rewrite, eventActions, newestEvents, rewriteEvents]);
}
