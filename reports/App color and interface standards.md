# Keep the palette, fix the slips

**Your colors hold up well. The most important problems are in how the app behaves.** The audit measured 210 color pairs in each theme, and all text but one placeholder met the 4.5:1 contrast standard. Fix two things first: a deleted task can become impossible to get back, and the menu on a low sticky note runs off the bottom of the window. After those come six small misses against firm web standards (WCAG 2.2), five of them quick. Dark mode needs a modest tune-up of its surface layers, not a new palette. The warm neutrals, light sticky notes, LeetCode table and List view should stay as they are.

App measurements come from the audit in `research_notes`, plus a read-only look at the code. Links go to the standard or study used to judge them. The order is my judgment.

## Fix lost tasks and cut-off menus first

**1. Give deleted tasks a way back (fixed December 26, 2026).** After deleting one task and then pressing "Clear all", the second message replaced the first, along with its Undo. The app keeps deleted tasks for 30 days, but To-do has no screen that shows them.
- **Judged by:** convention. Apple advises [several levels of undo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo).
- **Fix:** add "Recently deleted" to the To-do menu, reusing the list that Notes and LeetCode already have.

**2. Keep note menus inside the window (fixed December 26, 2026).** With a note 540px down the board, its menu ended at 1070px in a 900px window. Only the color swatches showed; the dates and Delete were cut off.
- **Judged by:** plain function. No standard is needed.
- **Fix:** open the menu upward when there is no room below.

**3. Clear the small standards failures (fixed December 26, 2026).** These are the first five rows of the next table. Most are one-line changes.

**4. Make overdue tasks stand out (fixed December 26, 2026).** A task three days late reads "Wed, Dec 23", styled like any future date.
- **Judged by:** a usability principle, [visibility of status](https://www.nngroup.com/articles/ten-usability-heuristics/).
- **Fix:** write "Overdue, Dec 23" in bold, full-strength text. Skip red, which would not work on all six note colors.

**5. Repair dark mode's layers (fixed December 26, 2026).** Details are in the color section.

**6. Shorten lines in Notes (fixed December 26, 2026).** Full lines held 98 and 107 characters.
- **Judged by:** mixed evidence. One study found better understanding at 55 characters than at 100, while another found no difference in reading time ([review](https://gwern.net/doc/design/typography/2004-dyson.pdf)). The optional top-level (AAA) guideline is [80 at most](https://www.w3.org/TR/WCAG22/).
- **Fix:** 18px text in a column of about 640px, which I estimate gives 72 to 78 characters. The audit's suggested 760px would still leave about 86 to 94.

**7. Make delete and undo behave the same everywhere (fixed December 26, 2026).** Tasks delete at once with Undo, but notes and problems use a browser confirmation box. The To-do message also pushes the board down 58px, and "Tidied up" stays after you switch to List.
- **Judged by:** convention. Apple says to [avoid alerts for common, undoable actions](https://developer.apple.com/design/human-interface-guidelines/alerts).
- **Fix:** use Undo for single items, in a message that floats at the bottom. Keep confirmations for topics, solutions with content and permanent deletion.

**8. Stop menus looking pre-selected (fixed December 26, 2026).** Opening a menu with the mouse puts a red ring on its first item. On a note, two colors can look chosen.
- **Judged by:** convention. Selected items should have [a second cue, such as a check mark](https://atlassian.design/foundations/color).
- **Fix:** show that ring only for keyboard use, and put a check mark on the current color.

## Six items miss a firm standard

WCAG is a sound quality bar here, not a legal concern for a private app.

| What misses | Measured | Standard | Fix |
|---|---|---|---|
| Search placeholder, dark | 3.73:1 | [4.5:1 for placeholders](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) | Use the muted text color (6.26:1) |
| Focus ring on yellow note, dark | 2.93:1 | [3:1 for focus and state cues](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) | Use the text color (7.40:1) |
| Knob on a switched-on toggle, dark | 2.92:1 and 2.41:1 | Same 3:1 rule | Use a dark knob (6.36:1 and 7.71:1) |
| Timer length out of range, such as 500 | Border changes color, no message, then reverts | [Describe the error in text](https://www.w3.org/WAI/WCAG22/Understanding/error-identification.html) | "Enter 1 to 180 minutes" |
| Page title | Says "Focus" on To-do and Notes | [Title should match the current view](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html) | Name the open tab or note; show the timer while it runs |
| Moving a board note | Drag, or arrow keys from its checkbox | [A way without dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html); keyboard alone does not count | Add "Move", then click the new spot |

**The last row is a real gap but a low priority**, because you are one person using a mouse. It would matter more if dragging became uncomfortable.

**Undo and Dismiss are borderline.** They are 22px tall against a [24px minimum](https://www.w3.org/TR/WCAG22/), but enough space around them can excuse that, and the spacing was not measured. Making them 28px tall settles it.

## The colors need tuning, not replacing

**What works.** Main text measures at least 12:1 on light notes and 5.4:1 on dark ones, even at the palest part of the note. Difficulty and status always come with words. Every code color passes, including comments, which [many code themes get wrong](https://ericwbailey.website/published/a11y-syntax-highlighting-has-been-updated/).

**Change dark mode's layers.** This is weak against convention, not a failure. Design systems make [higher layers lighter in dark mode](https://atlassian.design/foundations/elevation). In your app the selected pill is darker than its track, so it looks sunken, and menus match the cards beneath them. The second surface color also leans olive. The audit's suggested values are:
- `#2a2724` for the second surface
- `#46413b` for the selected pill
- `#26231f` for menus and dialogs

I would also make the selected pill's label bolder, since the new pill is still only 1.47:1 against its track.

**Separate "main action" from "danger" in dark mode.** "New note" and "Delete" use exactly the same `#e27a62`. Apple advises against [one color with different meanings](https://developer.apple.com/design/human-interface-guidelines/color), though I found no experiment showing that this causes mistakes. Keep terracotta as the accent and try the rosier `#f28b93` for danger and Hard. The two will still be related, so keep Delete as a plain worded item, never a filled button.

**Color blindness matters only in some cases.** In simulated red-green color blindness, blue and purple notes nearly merge (a difference of 0.7 in light and 1.9 in dark, where under about 5 is hard to tell apart, as a rule of thumb). Green/orange also falls below 5 in both themes, and yellow/orange does in dark. As decoration, that is fine. It matters if you are color-blind or use color as a code, because color [must not be the only signal](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html). The menu's color names are currently readable only by screen readers, so visible names would be the fix. Medium and Hard also come close in light mode, but the word beside them covers it.

**These are taste:**
- **Dark notes:** yellow looks olive and orange looks brown. Try removing the white sheen first.
- **Header and board:** the title starts 180px left of the app name. A full-width board beside centered pages is [an accepted pattern](https://atlassian.design/foundations/grid), so aligning them is polish. I would leave the header still.
- **Smaller polish:** corner sizes vary from 8 to 20px, and backup actions appear in four places.

## Keep these parts as they are

- The warm neutral base, single accent and light sticky-note colors
- The LeetCode table, with difficulty in words and status by shape and word
- The full-page note, with its large title, sticky toolbar and quiet outline
- The calm List rows and inline "Add a task"
- Search, which shows recent items first and opens at the matching word
- Clear focus rings, and focus that moves to the next task after a delete
- Both themes. Light has [a measured edge for small text](https://doi.org/10.1177/0018720813515509), while evidence that dark mode eases tired eyes is [mixed](https://pmc.ncbi.nlm.nih.gov/articles/PMC12027292/).

## What this review cannot tell you

**Treat this as a ranked list of likely problems, not proof.** In older studies, one reviewer found [about 35% of problems](https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/theory-heuristic-evaluations/) on average, and one person's severity scores were [too unreliable to trust](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/). The measurements are firmer than the ranking. If something ranked low annoys you every day, move it up.

**Not checked:**
- The installed app's real window, and Auto theme following macOS
- VoiceOver, and full keyboard use beyond the first 14 Tab stops on To-do
- Save-failure and failed-backup messages, and saving to a folder
- Images in notes, dragging solutions and topics, and lists with hundreds of items
- Excalidraw's own colors
- Menus and dialogs at narrow widths

All eight ranked fixes have been built and tested. The other suggestions haven't.
