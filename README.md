# Productivity

A local-only personal productivity app: a Pomodoro timer and a LeetCode tracker. There is no backend and there are no accounts; everything is stored in your browser.

## Run it

Requires Node 20+.

```sh
npm install
npm run dev      # http://localhost:5173
```

The port is fixed because browsers keep saved data separately for each address. If 5173 is already in use, the command stops with an error: close the other copy of the app and run it again.

Other scripts:

```sh
npm test         # unit + UI tests (Vitest)
npm run build    # type-check and build to dist/
npm run preview  # serve the production build (same port, so stop `npm run dev` first)
```

## Using the timer

- **Space** starts and pauses. Click a phase tab to switch phases. Reset restarts the current phase. Skip moves to the next phase without counting the current one.
- After every 4 focus sessions (configurable), you get a long break instead of a short one.
- **Hide the countdown in the tab** (on by default) keeps the browser tab title to just "Focus", "Short break" or "Long break". The settings panel shows a live preview of the tab. The favicon is static and never shows the time.
- Chime, desktop notification, auto-start for the next session, and a click sound on button presses (on by default) are in Settings. Your browser asks for notification permission the first time you turn notifications on.

## Using the LeetCode tracker

Switch views with **Timer / LeetCode** in the header (or go to `#/leetcode`). The timer keeps running while you're on the tracker, but Space only starts and pauses it on the Timer view.

- **The list** shows every problem in a table. Click a column heading to sort by it, and again to reverse. Search looks at titles, numbers, tags, notes and approaches.
- **Add problem** takes a LeetCode link (the title is filled in from it), `1. Two Sum`, or any title. A link or number you already track opens the existing problem.
- **A problem's page** has its difficulty, status and tags, then two tabs: **Notes** and **Solutions**. Each problem has its own address, so the browser's Back button and bookmarks work. Change the title, number or link, or delete the problem, from the "..." menu.
- **Solutions** can be several per problem (Brute force, Better, Optimal, or any name you like), each with its own time and space complexity, approach, language and code. Drag them to reorder, or use the "..." menu beside them. The code editor highlights Python, Java, C++, JavaScript and TypeScript; new problems start in the language you picked last. Tab indents; press Escape, then Tab, to leave the editor. Everything saves as you type.
- **Several browser tabs** stay in step: an edit in one shows up in the others. If two tabs change the same problem at once, the newer edit wins.
- Search matches title, exact number, tags, notes and approaches. Filter by difficulty and status. Sort by problem number or last edit.
- **Export backup**, in the list's "..." menu, downloads all problems, notes and solutions as one file. **Import backup** adds that file's problems to the ones you have: nothing is deleted, and when both have the same problem, the more recently edited copy wins. Timer settings and sessions aren't included. The browser holds the only other copy, and clearing its site data erases it, so export now and then.
- If the browser refuses to save, a warning appears at the top of the tracker.

## Project layout

```
src/
  app/                 App shell and theme (system / light / dark)
  lib/storage.ts       Async key-value StorageAdapter (localStorage today)
  styles/tokens.css    All colors and fonts; change these to restyle the app
  features/
    leetcode/          Same layout: logic/ (problem model, parsing, filters), services/, hooks/, components/
    timer/
      logic/           Pure TypeScript: phases, settings, state machine, title. Unit-tested.
      services/        Web Worker ticker, Web Audio chime, notifications, repository
      hooks/           useTimer: connects the logic to React, the clock and storage
      components/      UI
      index.ts         The feature's public API
```

Add new features (tasks, calendar, email) as sibling folders under `src/features/`, with the same layout.

**Switching storage:** every save goes through `StorageAdapter` in `src/lib/storage.ts`. To use SQLite or a server instead, write another adapter with the same `get`/`set`/`remove`/`subscribe` methods and export it as `storage`. `set` resolves to `false` when a value couldn't be stored.

**Timing:** the timer stores an end timestamp and works out the remaining time from the clock. A Web Worker supplies the ticks, so the timer stays accurate in background tabs and across reloads.
