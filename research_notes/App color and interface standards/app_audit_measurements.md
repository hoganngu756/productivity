# Visual and UI/UX audit: Productivity app

**Bottom line:** the palette is sound. I measured 210 distinct colour pairs per theme across the captured screens. All text passes 4.5:1 except one placeholder (dark search, 3.73). The bigger problems are:
- the note menu runs off the bottom of the window
- deleted tasks can't be recovered once Undo is replaced
- the board doesn't line up with the header
- dark mode's surface levels are weak, and one of them is inverted

**Coverage:** I captured each main screen in light and dark at 1440x900, 800 and 390. Menus, dialogs and empty states were captured at 1440 only. No page overflowed sideways and no page errors were logged. The data was invented, in fresh browser contexts.

**Paths:** screenshots are in `/private/tmp/claude-501/s/842619274322/scratchpad/audit/`. CSS line numbers refer to `/Users/hogannguyen/Documents/coding_projects/productivity/src/styles/global.css`, and tokens to `tokens.css` in the same folder.

---

## HIGH (measured)

**H1. A low note's menu opens off-screen (Board, both themes)**
- **Evidence:** with a note at y=540 on the board, the menu's bottom edge is at 1070px in a 900px window. Only the colour swatches show. The dates and Delete are cut off.
- **Why it matters:** notes are meant to go anywhere, so this will come up in daily use.
- **Fix:** flip the menu when it doesn't fit. In the layout effect in `src/components/Menu.tsx:37-51`, if `anchor.bottom + 4 + list.offsetHeight > innerHeight - 8`, open upward (`top:auto; bottom:calc(100% + 4px)`). Do this for non-floating menus too. The floating branch has no vertical check either.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-low-menu-light-1440.png`

**H2. Deleted tasks become unreachable, although the app still stores them**
- **Evidence:** I deleted a task, then pressed Clear all. The second notice replaced the first, and the first task's Undo was gone. To-do has no Recently deleted screen, unlike Notes and LeetCode. The task is only marked `deletedAt` and kept for 30 days (`src/features/todo/hooks/useTodos.ts:48-51`).
- **Why it matters:** this is the one tab where a slip loses work, and it's the landing page.
- **Fix:** add "Recently deleted" to the To-do menu (`src/features/todo/components/TodoFeature.tsx`, the `Menu label="To-do options"` items), using the existing `src/components/DeletedList.tsx`.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-deleted-notice-light-1440.png`

---

## MEDIUM (measured)

**M1. The board and header don't line up**
- **Evidence at 1440:** the brand starts at x=196 and the "To-do" title at x=16, a 180px step. On the right, the theme switch ends at 1244 and the board's "..." at 1424. Switching Board to List moves the title from x=16 to x=380. The backup banner (196 to 1244) also floats inside the wider board page.
- **Fix:** widen the header with the board and keep the board full width: `.app[data-view='todo']:has(.todos[data-view='board']) :is(.app__header, .app__main){max-width:1600px}` (line 2560), with the same for `.backup-banner` (line 483, minus the 32px). The view switch stays centred, so only the brand and tools move. This reverses the "switching views never moves the header" comment at line 45, so it's a trade-off.
- **Screenshots:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-board-light-1440.png`, `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-backup-banner-light-1440.png`

**M2. Dark mode: surfaces are barely separated, and the selected pill looks sunken**
- **Evidence:** page to card is 1.08:1. The selected pill (`--surface`) is darker than its track (`--surface-2`), 1.14:1, whereas in light it is raised. Menus and dialogs use the same `#1d1b19` as the cards beneath, separated only by a 1.33:1 border.
- **Tint:** `--surface-2` has hue 42° and 14% saturation, against 30° and 5-7% for its neighbours. This is why the board, selected rows and tracks look olive.
- **Fix (dark tokens, in both dark blocks of `tokens.css`):**
  - `--surface-2: #2a2724` (muted text 5.41, body text 12.85)
  - new `--thumb: #46413b` for `.segmented__option` selected (line 242): 1.47:1 against the track, text 8.74. Use `#fff` in light.
  - new `--popup: #26231f` for `.menu__list`, `.popup-menu` and `.dialog` (lines 838, 2302, 941): text 13.53, muted 5.70. Use `#fff` in light.
- **Screenshots:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-board-dark-1440.png`, `/private/tmp/claude-501/s/842619274322/scratchpad/audit/notes-topic-menu-dark-1440.png`

**M3. Overdue tasks look like any other task**
- **Evidence:** a task three days overdue reads "Wed, Dec 23" in the same size and colour as future dates, on both board and list.
- **Fix:** make `dueLabel` (`src/features/todo/logic/todo.ts:126`) return "Overdue, Dec 23", and set weight 600 at full `--text` through a `data-overdue` attribute on `.task-due` (line 2810). Words and weight work on all six note colours; red would not. The existing "Yesterday" label needs the same weight.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-list-light-1440.png`

**M4. The undo notice pushes the board down and outlives its context**
- **Evidence:** it shifts the board by 58px each time and stays until dismissed. "Tidied up. Undo" is still shown after switching to List, where Undo would move notes you can't see.
- **Fix:** float it at the bottom centre, as `.page__alert` already does (lines 744-760). Clear Tidy notices when the view changes (`TodoFeature.tsx`, `Segmented` `onChange`).
- **Screenshots:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-notice-light-1440.png`, `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-list-light-1440.png`

**M5. Deleting works differently on each tab**
- **Evidence:** tasks delete at once, with Undo. Notes and problems show a native browser confirm, then return to the list with no message (I confirmed this for a note; the problem code does the same).
- **Fix:** delete notes and problems at once and show "Deleted “X”. Undo". Restore already exists. Keep confirms for topics, solutions with content, and "Delete all for good". Files: `src/features/notes/components/NotePage.tsx:47-53`, `src/features/leetcode/components/ProblemPage.tsx:81-87`.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/notes-after-delete-dark-1440.png`

**M6. Problem notes feel smaller than Notes, and their save state is out of view**
- **Evidence:** text is 16px in an outlined 750px column, against 17px and 820px with no box in Notes. "Saved, last edited" sits at y=2344 on a long problem, against y=74 in Notes.
- **Fix:** move `.page__saved` into the problem's header actions (`ProblemPage.tsx:160`) and set `.problem .rich-editor__text{font-size:1.0625rem}`. Going further and dropping the box would match the Notion-like preference.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/leet-problem-notes-light-1440.png`

**M7. The installed app's page title is always the timer's**
- **Evidence:** `document.title` is "Focus" on To-do and on Notes. The timer sets it everywhere (`src/features/timer/hooks/useTimer.ts:140`).
- **Why it matters:** the window name describes the wrong screen. I inferred the effect on the installed window and didn't view it.
- **Fix:** use the open view's or note's title, and the phase only on Timer or while a session is running.

**M8. Opening a menu with the mouse draws a red focus ring on the first item**
- **Evidence:** `:focus-visible` matched after a click. In a note's menu, yellow gets a red ring while the current colour gets a black one, so two swatches look selected. In the backup menus "Export backup" looks pre-chosen.
- **Fix:** in `Menu.tsx:52-54`, focus the menu container when opened by pointer (`tabIndex=-1`), and the first item only when opened by keyboard. For swatches, show the current colour with a check mark.
- **Screenshot:** `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-note-menu-light-1440.png`

---

## LOW (measured)

| # | Finding | Fix |
|---|---|---|
| L1 | Dark search placeholder is 3.73:1. It uses Chrome's default `#757575`, because the rule covers only `.page`. | Add `.dialog input::placeholder` to line 888 with `var(--muted)`: 6.26:1 |
| L2 | Dark switch knob on its "on" track: 2.92 (Focus), 2.41 (Short break) | `.toggle__input:checked::after{background:var(--on-accent)}` (line 571): 6.36 and 7.71 |
| L3 | Focus ring on a dark yellow note: 2.93 | `.note-card .task-check:focus-visible{outline-color:var(--text)}`: 7.40 |
| L4 | Light field outlines only just pass on the page: 3.02 | `--field-border:#8f8578`: 3.27 on page, 3.62 on white |
| L5 | An out-of-range duration (500) gives only a border in the focus colour, no message, and reverts to 25 on leaving | Show a range message using `DURATION_LIMITS`; border `var(--hard)` (line 614) |
| L6 | Timer's Reset and Skip outlines: 1.37 light, 1.33 dark. The icons themselves pass. | `var(--field-border)` (line 354) |
| L7 | Backup wording leaves out tasks: Timer settings, reminder banner, empty search | `src/components/BackupSettings.tsx:11`, `src/app/BackupBanner.tsx:31`, `src/app/SearchDialog.tsx:122` |
| L8 | Small text actions: Undo 36x22, Dismiss 51x22 | `min-height:28px; padding:4px 6px` (line 2586) |
| L9 | "Done" sits at y=876 of 900, cut by the fold | Board `min-height: calc(100vh - 210px)` (line 2615) |
| L10 | Card and control radii are 8, 10, 12, 14 and 20px. Timer uses a pill button and 20px cards. | Use 8 for controls, 12 for cards, pill for switches. Timer's Start can stay special. |
| L11 | At 390px the header takes 141px over three rows | Put Search beside the brand. Low priority on a MacBook. |

**Screenshots**
- L1: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/search-recent-dark-1440.png`
- L2: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/timer-settings-dark-1440.png`
- L3: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-focus-dark-1440.png` (captured but not opened; the ratio is measured)
- L4: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/leet-list-light-1440.png`
- L5: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/timer-invalid-light-1440.png`
- L6, L10: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/timer-focus-dark-1440.png`
- L7: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-backup-banner-light-1440.png`
- L8: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-notice-light-1440.png`
- L9: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-board-light-1440.png`
- L11: `/private/tmp/claude-501/s/842619274322/scratchpad/audit/todo-board-light-390.png`

---

## MATTERS OF TASTE

1. **Red does too many jobs.** Terracotta marks primary buttons, focus rings, selected tabs, switches and Focus. Close relatives mark Hard, Delete, "Common mistake" and code keywords. In dark, `--focus` and `--hard` are the same `#e27a62`, so "New note" and "Delete" share a colour. I'd keep terracotta as the accent and give dark `--hard` a rosier `#f28b93` (7.27 on cards). Making `--focus` a separate `--accent` token would also clarify the naming.
2. **Dark sticky notes are heavy.** Yellow (`#574c1c`) reads as olive and orange as brown. The white gradient (line 2651) suits paper in light but looks like a sheen in dark. Turn it off in dark first. The light notes sit well with the cream page.
3. **Long lines in notes.** The full lines I counted hold 98 and 107 characters. To keep the large feel, raise the text to 18px and narrow the column to about 760px (replace `410px` with `380px` at lines 3066 and 3153).
4. **Backup actions appear in four places** (three menus and Timer settings). One app-level menu in the header, which could also hold the theme switch, would remove clutter from every tab.
5. **Topic "..." buttons always show**, while note pins and task menus appear on hover. Showing them on hover or focus would calm the sidebar.
6. **Native select arrows** sit tight against the right edge. A custom chevron with 12px of space would match the inputs.
7. **Links to notes look like inline code**: both are the same beige pill. Add a small page icon or an underline.
8. **The outline doesn't show where you are.** Highlight the current section.

---

## Palette

| Token | Light | Dark |
|---|---|---|
| bg / surface / surface-2 | `#f6f3ee` / `#ffffff` / `#efeae3` | `#141312` / `#1d1b19` / `#29261f` |
| text / muted | `#1f1c19` / `#6c655d` | `#f2eee8` / `#a39b91` |
| border / field-border | `#e2dbd2` / `#958b7e` | `#35312b` / `#766e62` |
| focus / short / long break | `#c8553d` / `#2a8c7f` / `#3b6db3` | `#e27a62` / `#4bb8a8` / `#719be0` |
| on-accent / found | `#ffffff` / `#f9dc93` | `#141312` / `#6a5220` |
| easy / medium / hard | `#1f695f` / `#805516` / `#9a412f` | `#4bb8a8` / `#e0a94a` / `#e27a62` |
| notes: yellow, pink, blue | `#fdf0a3` `#fcd3dd` `#cde5fb` | `#574c1c` `#5e303e` `#27455f` |
| notes: green, orange, purple | `#d2efc3` `#fedbb3` `#e3d8f9` | `#33502c` `#5f4123` `#473b67` |
| code: keyword, string, number | `#a03a2a` `#3f6b2f` `#805516` | `#e28a74` `#a3c585` `#e0a94a` |
| code: comment, function, type | `#6c655d` `#2f5c9e` `#1f695f` | `#a39b91` `#8fb3ea` `#4bb8a8` |

**Harmony:** outside the board there are about five hue families: terracotta, teal, amber, blue and a code-only green. The board adds six. Colour rarely carries meaning alone: difficulty, status and callouts all have words. The exception is the note colours, which are only labelled in the menu.

## Contrast (computed in the browser)

Each cell is on bg / surface / surface-2.

| Colour | Light | Dark |
|---|---|---|
| text | 15.32 / 16.96 / 14.17 | 16.06 / 14.86 / 13.06 |
| muted, code comment | 5.19 / 5.74 / 4.80 | 6.76 / 6.26 / 5.50 |
| field-border | 3.02 / 3.35 / 2.80* | 3.69 / 3.42 / 3.00 |
| border (decorative) | 1.24 / 1.37 / 1.15 | 1.44 / 1.33 / 1.17 |
| focus ring, accent | 3.93 / 4.35 / 3.64 | 6.36 / 5.88 / 5.17 |
| short break | 3.68 / 4.07 / 3.40 | 7.71 / 7.13 / 6.27 |
| long break | 4.71 / 5.22 / 4.36 | 6.60 / 6.11 / 5.37 |
| easy, code type | 5.85 / 6.47 / 5.41 | 7.71 / 7.13 / 6.27 |
| medium, code number | 5.88 / 6.50 / 5.43 | 8.79 / 8.13 / 7.15 |
| hard | 5.98 / 6.62 / 5.53 | 6.36 / 5.88 / 5.17 |
| code keyword | 6.06 / 6.70 / 5.60 | 7.18 / 6.64 / 5.84 |
| code string | 5.65 / 6.26 / 5.23 | 9.62 / 8.90 / 7.82 |
| code function | 6.03 / 6.68 / 5.58 | 8.66 / 8.02 / 7.05 |

*Not found on any captured screen.

| On notes: yellow / pink / blue / green / orange / purple | Light | Dark |
|---|---|---|
| text | 14.67 / 12.52 / 13.08 / 13.63 / 12.92 / 12.48 | 7.40 / 9.23 / 8.64 / 7.82 / 8.02 / 8.70 |
| text at the gradient's lightest point | 14.93 / 12.96 / 13.49 / 13.99 / 13.32 / 12.99 | 5.36 / 6.52 / 6.13 / 5.60 / 5.72 / 6.10 |
| date | 8.13 / 7.33 / 7.54 / 7.75 / 7.46 / 7.32 | 5.40 / 6.51 / 6.18 / 5.67 / 5.80 / 6.19 |
| checkbox outline | 4.25 / 4.02 / 4.06 / 4.12 / 4.03 / 4.01 | 3.81 / 4.41 / 4.22 / 3.96 / 4.04 / 4.26 |
| focus ring | 3.77 / 3.21 / 3.36 / 3.50 / 3.32 / 3.20 | **2.93** / 3.65 / 3.42 / 3.09 / 3.17 / 3.44 |

| Other | Light | Dark |
|---|---|---|
| primary button text / on hover | 5.02 / 5.81 | 5.43 / 4.61 |
| Short / Long break button text | 4.68 / 5.96 | 6.54 / 5.66 |
| callout label: idea / mistake / info | 5.60 / 5.70 / 5.77 | 6.04 / 5.12 / 6.71 |
| found text on highlight | 12.67 | 6.40 |
| placeholder: pages / search dialog | 5.74 / 4.61 | 6.26 / **3.73** |
| switch knob: on / off | 4.35 / 3.35 | **2.92** / 5.03 |
| selected pill against track | 1.20 | 1.14 (inverted) |
| page against card | 1.11 | 1.08 |
| swatch outline in menu | 2.17 | 2.95 |
| disabled menu item (exempt) | 2.51 | 3.08 |

---

## Keep

- The warm neutral base with one accent, and the light sticky-note palette
- The LeetCode table: difficulty by colour, status by shape and word
- The full-page note: 36px title, sticky toolbar, quiet outline
- Search: recent items first, bold matches, and it opens at the highlighted word
- Clear 2px focus rings, and focus that moves to the next task after a delete
- Consistent primary button placement, empty states and wording across tabs
- The List view's calm rows and inline "Add a task"
- Good behaviour at 800px on every main screen

## Not checked

- The real installed app window, its title bar and update banner
- Auto theme following macOS, and Windows or high-contrast modes
- VoiceOver; I only checked the first 14 Tab stops on To-do, plus labels in code
- Save-failure alert, paused or failed backup banners, and actually saving to a folder
- Images in notes, solution and topic dragging, and hundreds of items
- Excalidraw's own colours, which are purple-grey and don't match the app
- Some captured files weren't opened individually, mostly the matching theme of a state I had viewed. Their contrast was still measured in most cases.

## Clean-up

- My dev server on 5198 is stopped, and the port is free. I didn't touch 4827 or 5173.
- I changed no project files. The tracked `git diff` hash is identical before and after.
- `git status` now also lists `research_notes/`. I didn't create it; its files appeared during my run and look like another task's research.
- Running Vite updated the timestamps of its own ignored folders in `node_modules` (`.vite/lock`, `.vite-temp`), both now empty.


# Color distance check (added separately)
CIEDE2000 between every pair; Machado 2009 full-severity simulation. Lower is harder to tell apart. Cutoffs of about 8 (normal) and 5 (simulated) are rules of thumb, not a standard.

- notes light, normal: pink/purple 12.0, yellow/orange 12.5, yellow/green 13.9, blue/purple 15.6
- notes light, deutan: blue/purple 0.7, green/orange 4.2, yellow/orange 6.0, yellow/green 9.8
- notes light, protan: blue/purple 2.7, green/orange 2.9, yellow/orange 7.9, pink/blue 8.2
- notes dark, normal: yellow/orange 11.0, blue/purple 14.6, yellow/green 15.2, pink/purple 16.3
- notes dark, deutan: blue/purple 1.9, yellow/orange 2.6, green/orange 4.1, yellow/green 6.5
- notes dark, protan: green/orange 2.6, blue/purple 4.0, yellow/green 4.7, yellow/orange 4.7
- difficulty light, normal: medium/hard 18.7, easy/medium 33.8, easy/hard 45.0
- difficulty light, deutan: medium/hard 3.4, easy/hard 22.8, easy/medium 25.4
- difficulty light, protan: medium/hard 8.4, easy/hard 14.3, easy/medium 20.1
- difficulty dark, normal: medium/hard 25.5, easy/medium 37.8, easy/hard 50.8
- difficulty dark, deutan: medium/hard 9.7, easy/hard 24.6, easy/medium 30.3
- difficulty dark, protan: medium/hard 15.5, easy/hard 17.1, easy/medium 22.3
