# Productivity

A local-only personal productivity app: a Pomodoro timer, a LeetCode tracker and a notes section. There is no backend and there are no accounts; everything is stored in your browser.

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

Switch views with **Timer / LeetCode / Notes** in the header (or go to `#/leetcode`). The timer keeps running while you're on the tracker, but Space only starts and pauses it on the Timer view.

- **The list** shows every problem in a table. The ones edited last come first; click a column heading to sort by it instead, and again to reverse. Search looks for every word you type in titles, numbers, tags, notes and approaches.
- **Add problem** takes a LeetCode link (the title is filled in from it), `1. Two Sum`, or any title. A link or number you already track opens the existing problem.
- **A problem's page** has its difficulty, status and tags, then two tabs: **Notes** and **Solutions**. Notes use the same editor as the Notes section, links included, described under [Using notes](#using-notes). Each problem has its own address, so the browser's Back button and bookmarks work. Change the title, number or link, or delete the problem, from the "..." menu.
- **Solutions** can be several per problem (Brute force, Better, Optimal, or any name you like), each with its own time and space complexity, approach, language and code. Drag them to reorder, or use the "..." menu beside them. The code editor highlights Python, Java, C++, JavaScript and TypeScript; new problems start in the language you picked last. Tab indents; press Escape, then Tab, to leave the editor. Everything saves as you type.
- **Several browser tabs** stay in step: an edit in one shows up in the others. If two tabs change the same problem at once, the newer edit wins.
- Filter the list by difficulty and status.
- **Recently deleted**, in the list's "..." menu, keeps deleted problems for 30 days. Adding a problem you deleted, by its link or number, restores it too. Single solutions are deleted right away.
- **Export backup** and **Import backup** are in the list's "..." menu, and cover the whole app: see [Backups](#backups).
- If the browser refuses to save, a warning appears at the top of the tracker.

## Searching everything

Press **⌘K** (Ctrl+K on Windows), or the Search button at the top, from anywhere in the app. It looks through notes, topics and LeetCode problems, including tags, approaches and code. Every word you type has to match somewhere in the title or the text. Use the arrow keys and Enter, or click, to open a result. If the match is in the text, the page opens at that line with the words marked. Before you type, it lists what you edited last.

## Using notes

General notes, grouped by topic (`#/notes`). Notes on a single problem stay on that problem's page.

- **Topics** start as LeetCode, Data structures, AI-assisted coding and System design. **Add topic** makes more; rename or delete any of them, the starting ones included, from the "..." beside its name (on phones, from the "..." next to New note). Drag topics to reorder them, or use Move up and Move down in the same menu. Deleting a topic deletes its notes too, after asking.
- **Recently deleted**, in the "..." menu, keeps deleted notes and topics for 30 days. Restoring a topic also brings back the notes that were deleted with it. Templates are deleted right away.
- **New note** adds a note to the open topic. Change its Topic to move it. A note you leave completely empty is removed.
- **Pin** a note to keep it at the top of its topic and of All notes: use the pin at the end of its row, or **Pin note** in the note's "..." menu (the only way on phones).
- **Templates:** a new note offers a few to start with: Data structure, Pattern, System design and AI workflow, the one for the note's topic first. Pick another, or press the same one again to take it back, until you start writing. To make your own, choose **Save as template** in a note's "..." menu. **Edit templates**, in the "..." menu of the notes list, is where you rename, change, add or delete them. Notes you already made from a template don't change with it.
- **Write** as in Google Docs or Notion: click and type, and format with the toolbar (headings, bold, italic, underline, lists, checklists, links, code and tables). ⌘B, ⌘I, ⌘U and ⌘Z work, or Ctrl on Windows. While the cursor is in code or a table, the toolbar shows its language or row and column options. Typing Markdown such as `- ` or `# ` also formats as you go. ⌘/Ctrl+click opens a link.
- **Tab** indents code and lists, and moves between table cells. To leave the text with the keyboard, press Escape, then Tab.
- **Link to a note or problem** by typing `@` and part of its title, or with the @ button. The link always shows the current title, and the page it leads to lists it under **Linked from**. Click a link to follow it. Links to something you've deleted are crossed out.
- **Insert with `/`**: type it on a new line or after a space, then part of a name, such as `/table` or `/h2`, and press Enter.
- **Images:** paste one, drop it in, or use the image button or `/image`. Drag its right edge to change its size, or click it and pick a size in the toolbar. Drag the image itself to move it. Large photos are shrunk to 2560 pixels, and files over 20 MB aren't taken. An image you remove is deleted for good after a week or more.
- **Math** adds a formula, typed plainly: `O(n log n)`, `2^n`, `x_1`, `sqrt(n)`, `a <= b`. LaTeX works too. Click a formula to change it, or clear it to remove it.
- **Callouts** make something stand out in a colored box: type `/key idea`, `/common mistake` or `/good to know`, or `/callout` to see all three. While the cursor is in one, the toolbar can change its kind or take the box away. Press Enter twice to go on below it.
- **Outline:** a text with three or more headings lists them beside it, or folded above it in a narrow window. Click one to go there.
- **Copy code** with the button in the corner of a code block.
- **Collapsible section** folds the line or lines you've selected under a heading; press it again to turn the section back into text. Click the arrow to open or close it. Sections start closed each time you open the note.
- Search looks for every word you type in titles and text, in the open topic, or everywhere from **All notes**.
- **Export backup** and **Import backup** are in the "..." menu, and cover the whole app: see [Backups](#backups).

## Backups

Everything is stored in this browser only, and clearing its site data erases it, so keep a backup.

**Automatic backups**, next to Export backup, saves to a folder you pick, in Chrome and Edge on a computer. While the app is open it writes a file within a few minutes of a change, and when you leave the tab. There is one file a day, named `productivity-auto-backup-` and the date, and files older than the last 7 are removed. It never changes files it didn't make. After you reopen the browser, it may ask for your permission again; choose "Allow on every visit" to stop that. To get your data back, use Import backup with the newest file. Safari and Firefox can't save to a folder, so there the app reminds you to export when your last backup is over a week old.

**Export backup** and **Import backup** are in the "..." menus of Notes and LeetCode, and in the timer's Settings. All three do the same thing.

- One file holds your notes, topics, templates, images, LeetCode problems, timer settings and focus sessions. The light or dark theme, the running timer and recently deleted items aren't included.
- Importing adds to what you have. Nothing is deleted, and when both have the same note, topic, template or problem, the more recently edited copy wins. Notes and problems you've deleted since come back if the file has them.
- Timer settings are only taken from the file if you haven't changed yours. Turn on desktop notifications again yourself, since each browser asks for permission.
- The separate Notes and LeetCode files from earlier versions can still be imported.

## Project layout

```
src/
  app/                 App shell and theme (system / light / dark)
  components/          UI shared by features: dialog, menu, tabs
    richText/          The rich text editor (Tiptap). Use RichTextField wherever notes are written
  lib/                 Shared logic: storage.ts (async key-value StorageAdapter, localStorage today), syncing
                       lists between browser tabs, backups, addresses
  styles/tokens.css    All colors and fonts; change these to restyle the app
  features/
    leetcode/          Same layout: logic/ (problem model, parsing, filters), services/, hooks/, components/
    notes/             Same layout: topics and rich text notes
    timer/
      logic/           Pure TypeScript: phases, settings, state machine, title. Unit-tested.
      services/        Web Worker ticker, Web Audio chime, notifications, repository
      hooks/           useTimer: connects the logic to React, the clock and storage
      components/      UI
      index.ts         The feature's public API
```

Add new features (tasks, calendar, email) as sibling folders under `src/features/`, with the same layout.

**Switching storage:** every save except images goes through `StorageAdapter` in `src/lib/storage.ts`. To use SQLite or a server instead, write another adapter with the same `get`/`set`/`remove`/`subscribe` methods and export it as `storage`. `set` resolves to `false` when a value couldn't be stored. Images are too big for localStorage, so they are kept in IndexedDB by `src/lib/images.ts`; notes only hold their ids.

**Timing:** the timer stores an end timestamp and works out the remaining time from the clock. A Web Worker supplies the ticks, so the timer stays accurate in background tabs and across reloads.
