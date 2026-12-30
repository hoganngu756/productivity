# Study Desk

A to-do board, focus timer and notes for studying any subject, in one app that runs on your own computer. For coding interviews, it also has a LeetCode tracker. There are no accounts and no server: everything you write stays in your browser.

This is a personal project. I built it to have one hub for the things I use every day, instead of going to a different website for each.

![The to-do board, with sticky notes in several colors and the next events above them](docs/board.png)

## What's in it

- **To-do:** the same tasks as sticky notes on a board, as a list, or on a month calendar. Tasks can have a date, repeat, and hold files such as PDFs and images. Events, such as an interview, are on the calendar, with the next ones above the board.
- **Timer:** a Pomodoro timer with focus sessions and breaks, which keeps time while you use the rest of the app.
- **LeetCode** (optional)**:** the problems you work on, each with notes and several solutions in highlighted code. Problems from the NeetCode 250 are filled in for you and can be grouped by pattern.
- **Notes:** an editor that works like Notion or Google Docs, with images, diagrams, math, code, templates and links between notes.
- **Your subjects:** the first time it opens, the app asks what you study, and starts Notes with topics and templates that fit.
- **Search** across all of it with ⌘K, **automatic backups** to a folder you choose, light and dark themes, and eight fonts for your notes.

![A LeetCode problem with a brute force and an optimal solution](docs/leetcode.png)

The [guide](docs/guide.md) explains every feature and shortcut.

## Install it as an app

You need [Google Chrome](https://www.google.com/chrome/) and [Node](https://nodejs.org) 22.13 or later in version 22, or version 24 or 26.

1. Download the project and start it:

   ```sh
   git clone https://github.com/hoganngu756/productivity.git
   cd productivity
   npm install
   npm run app
   ```

2. On a Mac, Chrome opens Study Desk by itself. On Windows or Linux, open `http://localhost:4827` in Chrome.
3. Click the install icon at the right of the address bar. Study Desk opens in its own window.
4. Press Ctrl+C in the terminal. The installed app doesn't need it.

From then on, open **Study Desk** like any other app, such as from Spotlight or the Dock on a Mac. It works without internet, because Chrome keeps a copy of the whole app.

**To update it** after changing the code, run `npm run app` again and click **Update now** in the app when it appears. Your data stays.

> [!WARNING]
> Your data is in the Chrome profile you installed the app from, and clearing Chrome's data for this site erases it. Turn on [automatic backups](docs/guide.md#backups).

## Develop

After `npm install`:

```sh
npm run dev      # http://localhost:5173
npm test         # unit and UI tests (Vitest)
npm run build    # type-check and build to dist/
npm run preview  # serve the build at the installed app's address, without opening Chrome
```

Browsers keep saved data separately for each address, so the development version has its own and can't harm what is in the installed app. To move data between them, use **Export backup** in one and **Import backup** in the other. The port is fixed for the same reason: if 5173 is in use, close the other copy of the app and run the command again.

It's built with React, TypeScript and Vite, with [Tiptap](https://tiptap.dev) for notes, [CodeMirror](https://codemirror.net) for code and [Excalidraw](https://excalidraw.com) for diagrams.

### Project layout

The app starts in `src/main.tsx`.

```
src/
  app/                 The frame around the features: header, theme, search, backups, offline copy and updates
  components/          Shared UI, such as dialogs and menus
    richText/          The notes editor. Use RichTextField wherever notes are written
  features/            One folder each: todo, timer, leetcode, notes
  lib/                 Shared logic: storage, syncing between windows, images
  styles/tokens.css    All colors and fonts
```

Inside a feature, `logic/` is plain TypeScript without React, `hooks/` connects it to React and storage, and `components/` is the UI. Some also have `services/` for storage and the browser. The rest of the app imports only from the feature's `index.ts`.

### Good to know

- **Internal names still say `productivity`**, the app's first name: in storage keys, databases and backup files. Changing them would cut the app off from data that is already saved.
- **Storage:** tasks, notes, problems and settings are saved through `StorageAdapter` in `src/lib/storage.ts`. To use SQLite or a server instead, write another adapter with the same `get`, `set`, `remove` and `subscribe` methods and export it as `storage`. `set` resolves to `false` when a value couldn't be stored. Images and attached files are too big for localStorage, so `src/lib/images.ts` keeps them in IndexedDB, and notes and tasks only hold their ids. The folder chosen for automatic backups is in IndexedDB too.
- **Timing:** the timer stores when it ends and works out the remaining time from the clock. A Web Worker supplies the ticks, so it stays accurate in background tabs and across reloads.

## License

[MIT](LICENSE)
