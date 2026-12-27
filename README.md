# Productivity

A local-only personal productivity app: a to-do list, a Pomodoro timer, a LeetCode tracker and a notes section. There is no backend and there are no accounts; everything is stored in your browser.

## Install it as an app

Requires Node 20+ and Google Chrome.

```sh
npm install
npm run app      # http://localhost:4827
```

This builds the app and opens it in Chrome. Click the install icon at the right of the address bar, then press Ctrl+C in the terminal. From then on, open **Productivity** from Spotlight or the Dock. It works without the server and without internet, because Chrome keeps a copy of the whole app.

- **To update it** after changing the code, run `npm run app` again and click **Update now** in the app when it appears. Your notes stay.
- **Your notes** are in the Chrome profile you installed it from. Clearing Chrome's data for this site erases them, so turn on [automatic backups](#backups).
- **To bring over what you have** at another address, such as `localhost:5173`, use Export backup there and Import backup in the installed app.

## Run it for development

Requires Node 20+.

```sh
npm install
npm run dev      # http://localhost:5173
```

The port is fixed because browsers keep saved data separately for each address. This one has its own data, apart from the installed app's, so trying things out can't harm your real notes. If 5173 is already in use, the command stops with an error: close the other copy of the app and run it again.

Other scripts:

```sh
npm test         # unit + UI tests (Vitest)
npm run build    # type-check and build to dist/
npm run preview  # serve the build at the installed app's address, without opening Chrome
```

## Using the timer

- **Space** starts and pauses, unless you went to a button with Tab: then it presses that button. Click a phase tab to switch phases. Reset restarts the current phase. Skip moves to the next phase without counting the current one. If any of these stops a session, **Undo** carries on with it.
- With the app open in several windows, they all show the same timer. A length you change in Settings applies after the session you're in.
- A dot on **Timer** in the header shows that it's running. When a session ends while you're in another view, a message there says so and can start the next one.
- After every 4 focus sessions in a day (configurable), you get a long break instead of a short one.
- **Hide the countdown in the tab** (on by default) keeps the browser tab title to just "Focus", "Short break" or "Long break". The settings panel shows a live preview of the tab. In the other views the title is the open note, problem or view, unless the timer is running. The favicon is static and never shows the time.
- Chime, desktop notification, auto-start for the next session, and a click sound on button presses (on by default) are in Settings. Your browser asks for notification permission the first time you turn notifications on.

## Using the to-do board

The app opens here (`#/todo`). **Board** and **List** at the top show the same tasks in two ways, and the app remembers which one you used last.

- **On the board**, double-click an empty spot or press **New note** to stick a note there, and click a note to write on it, where you clicked. Drag notes anywhere. With the keyboard, move one with the arrow keys while its checkbox has the focus. **Tidy up** puts them in rows, and can be undone. If the window gets so narrow that notes would cover each other, they line up in rows until there is room again for your own layout. Moving a note while they do makes what you see the layout, which can be undone. In a window as narrow as a phone, the notes follow each other in the order of the list.
- **In the list**, **New task** goes to the field at its end. Enter starts the next task, Shift+Enter a new line in the same one, and Backspace in an empty task removes it. The up and down arrow keys go from task to task. Drag the handle left of a task to reorder, or use Move up and Move down in its "..." menu. Once a task has a date, **Sort by** can put the earliest dates first instead of your own order. The order of the list and the places on the board don't affect each other.
- **Color and date** are in the "..." of a task, which shows when you point at it. A new note gets the color you picked last. Click a date to change it. Today's date is bold, and one that has passed shows as **Overdue**. There are no reminders.
- **Check off** a task and it moves to **Done**, at the bottom, after a moment; press **Undo** right after, or uncheck it there, to bring it back. **Clear all** empties Done.
- Deleting can be undone with **Undo**, at the bottom for ten seconds. **Recently deleted**, in the "..." menu at the top, keeps deleted tasks for 30 days.

## Using the LeetCode tracker

Switch views with **To-do / Timer / LeetCode / Notes** in the header (or go to `#/leetcode`). The timer keeps running while you're on the tracker, but Space only starts and pauses it on the Timer view.

- **The list** shows every problem in a table. The ones edited last come first; click a column heading to sort by it instead, and again to reverse; the app remembers it. Search looks for every word you type in titles, numbers, tags, notes and approaches.
- **Add problem** takes a LeetCode link (the title is filled in from it), `1. Two Sum`, or any title. If it is in the NeetCode 250, its number, link, difficulty and pattern are filled in too. A problem you already track opens instead of being added twice.
- **A problem's page** has its difficulty, status and tags, then two tabs: **Notes** and **Solutions**. Notes use the same editor as the Notes section, links included, described under [Using notes](#using-notes). Each problem has its own address, so the browser's Back button and bookmarks work. Change the title, number or link, or delete the problem, from the "..." menu.
- **Solutions** can be several per problem (Brute force, Better, Optimal, or any name you like), each with its own time and space complexity, approach, language and code. Drag them to reorder, or use the "..." menu beside them. The code editor highlights Python, Java, C++, JavaScript and TypeScript; new problems start in the language you picked last. Tab indents; press Escape, then Tab, to leave the editor. Everything saves as you type.
- **Several browser tabs** stay in step: an edit in one shows up in the others. If two tabs change the same problem at once, the newer edit wins.
- Filter the list by difficulty and status. Click a problem's status in the list to change it there; the row keeps its place until you filter or sort again.
- **Fill in from NeetCode 250**, in the list's "..." menu, adds missing numbers, links and patterns to problems you already have, and corrects a difficulty that is still on Medium. The list is in `src/features/leetcode/logic/neetcode250.ts`.
- **By pattern**, above the list, groups it by the topics NeetCode uses (Arrays & Hashing, Two Pointers and so on), each with how many you've solved and how many need review. Click a pattern to close or open it, or use **Close all** and **Open all**; the app remembers which are closed. Set a problem's **Pattern** on its page; it is filled in from the tags when they name one.
- **Recently deleted**, in the list's "..." menu, keeps deleted problems for 30 days. Right after deleting one, there is also **Undo**. Adding a problem you deleted, by its link or number, restores it too. Single solutions are deleted right away.
- **Export backup** and **Import backup** are in the list's "..." menu, and cover the whole app: see [Backups](#backups).
- If the browser refuses to save, a warning appears at the top of the tracker.

## Searching everything

Press **⌘K** (Ctrl+K on Windows), or the Search button at the top, from anywhere in the app. It looks through notes, topics, tasks and LeetCode problems, including tags, approaches and code. Every word you type has to match somewhere in the title or the text. Use the arrow keys and Enter, or click, to open a result. If the match is in the text, the page opens at that line with the words marked. Before you type, it lists what you edited last.

## Using notes

General notes, grouped by topic (`#/notes`). Notes on a single problem stay on that problem's page.

- **Topics** start as LeetCode, Data structures, AI-assisted coding and System design. **Add topic** makes more; rename or delete any of them, the starting ones included, from the "..." beside its name (on phones, from the "..." next to New note). Drag topics to reorder them, or use Move up and Move down in the same menu. Deleting a topic deletes its notes too, after asking.
- **Recently deleted**, in the "..." menu, keeps deleted notes and topics for 30 days. Right after deleting either, there is also **Undo**. Restoring a topic also brings back the notes that were deleted with it. Templates don't go there: they only have the **Undo** right after.
- **New note** adds a note to the open topic, or from All notes, to the topic of the note you added last. To move it, drag it onto a topic in the list, use the "..." at the end of its row, or change its Topic on its page. Moving or pinning a note doesn't change when it was last edited. A note you leave completely empty is removed.
- **Pin** a note to keep it at the top of its topic and of All notes: use the pin at the end of its row, or **Pin note** in its "..." menu.
- **Templates:** a new note offers a few to start with: Data structure, Pattern, System design and AI workflow, the one for the note's topic first. Pick another, or press the same one again to take it back, until you start writing. To make your own, choose **Save as template** in a note's "..." menu. **Edit templates**, in the "..." menu of the notes list, is where you rename, change, add or delete them. Notes you already made from a template don't change with it.
- **Write** as in Google Docs or Notion: click and type, and format with the toolbar (headings, bold, italic, underline, lists, checklists, links, code and tables). ⌘B, ⌘I, ⌘U and ⌘Z work, or Ctrl on Windows. While the cursor is in code or a table, the toolbar shows its language or row and column options. Typing Markdown such as `- ` or `# ` also formats as you go. ⌘/Ctrl+click opens a link.
- **Tab** indents code and lists, and moves between table cells. To leave the text with the keyboard, press Escape, then Tab.
- **Link to a note or problem** by typing `@` and part of its title, or with the @ button. The link always shows the current title, and the page it leads to lists it under **Linked from**. Click a link to follow it. Links to something you've deleted are crossed out.
- **Insert with `/`**: type it on a new line or after a space, then part of a name, such as `/table` or `/h2`, and press Enter.
- **Images:** paste one, drop it in, or use the image button or `/image`. Drag its right edge to change its size, or click it and pick a size in the toolbar. Drag the image itself to move it. Large photos are shrunk to 2560 pixels, and files over 20 MB aren't taken. An image you remove is deleted for good after a week or more.
- **Diagrams:** choose the diagram button or type `/diagram` to draw boxes, arrows, labels and freehand lines in a window that covers the page. Save puts the drawing in your note as a picture; click it to change it. Its labels are found by search, and its size changes like an image's. Drawing uses [Excalidraw](https://excalidraw.com), which runs entirely in this app.
- **Math** adds a formula, typed plainly: `O(n log n)`, `2^n`, `x_1`, `sqrt(n)`, `a <= b`. LaTeX works too. Click a formula to change it, or clear it to remove it.
- **Callouts** make something stand out in a colored box: type `/key idea`, `/common mistake` or `/good to know`, or `/callout` to see all three. While the cursor is in one, the toolbar can change its kind or take the box away. Press Enter twice to go on below it.
- **Outline:** a text with three or more headings lists them beside it, or folded above it in a narrow window. Click one to go there.
- **Copy code** with the button in the corner of a code block.
- **Collapsible section** folds the line or lines you've selected under a heading; press it again to turn the section back into text. Click the arrow to open or close it. Sections start closed each time you open the note.
- Search looks for every word you type in titles and text, in the open topic, or everywhere from **All notes**. A note that matches in its text shows the line, and opens there. **Sort by** last edit or title, above the list; the app remembers it. A note without a title is listed by its first line.
- **Export backup** and **Import backup** are in the "..." menu, and cover the whole app: see [Backups](#backups).

## Backups

Everything is stored in this browser only, and clearing its site data erases it, so keep a backup.

**Automatic backups**, next to Export backup, saves to a folder you pick, in Chrome and Edge on a computer. While the app is open it writes a file within a few minutes of a change, and when you leave the tab. There is one file a day, named `productivity-auto-backup-` and the date, and files older than the last 7 are removed. It never changes files it didn't make. After you reopen the browser, it may ask for your permission again; choose "Allow on every visit" to stop that. To get your data back, use Import backup with the newest file. Safari and Firefox can't save to a folder, so there the app reminds you to export when your last backup is over a week old.

**Export backup** and **Import backup** are in the "..." menus of Notes and LeetCode, and in the timer's Settings. All three do the same thing.

- One file holds your notes, topics, templates, images, LeetCode problems, tasks, timer settings and focus sessions. The light or dark theme, the running timer and recently deleted items aren't included.
- Importing adds to what you have. Nothing is deleted, and when both have the same note, topic, template or problem, the more recently edited copy wins. Notes and problems you've deleted since come back if the file has them.
- Timer settings are only taken from the file if you haven't changed yours. Turn on desktop notifications again yourself, since each browser asks for permission.
- The separate Notes and LeetCode files from earlier versions can still be imported.

## Project layout

```
src/
  app/                 App shell and theme (system / light / dark), and the installed app's offline copy and updates
  components/          UI shared by features: dialog, menu, tabs
    richText/          The rich text editor (Tiptap). Use RichTextField wherever notes are written
  lib/                 Shared logic: storage.ts (async key-value StorageAdapter, localStorage today), syncing
                       lists between browser tabs, backups, addresses
  styles/tokens.css    All colors and fonts; change these to restyle the app (Figtree itself is loaded in main.tsx)
  features/
    leetcode/          Same layout: logic/ (problem model, parsing, filters), services/, hooks/, components/
    notes/             Same layout: topics and rich text notes
    todo/              Same layout: one list of tasks
    timer/
      logic/           Pure TypeScript: phases, settings, state machine, title. Unit-tested.
      services/        Web Worker ticker, Web Audio chime, notifications, repository
      hooks/           useTimer: connects the logic to React, the clock and storage
      components/      UI
      index.ts         The feature's public API
```

Add new features (calendar, email) as sibling folders under `src/features/`, with the same layout.

**Switching storage:** every save except images goes through `StorageAdapter` in `src/lib/storage.ts`. To use SQLite or a server instead, write another adapter with the same `get`/`set`/`remove`/`subscribe` methods and export it as `storage`. `set` resolves to `false` when a value couldn't be stored. Images are too big for localStorage, so they are kept in IndexedDB by `src/lib/images.ts`; notes only hold their ids.

**Timing:** the timer stores an end timestamp and works out the remaining time from the clock. A Web Worker supplies the ticks, so the timer stays accurate in background tabs and across reloads.
