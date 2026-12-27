# Layout, consistency and interaction standards for a multi-section desktop productivity app

State as of 26 December 2026. Evidence labels used throughout:
- **[STANDARD]** normative W3C success criterion, with level. A = must, AA = usual conformance target, AAA = stretch.
- **[PLATFORM]** published vendor guidance (Apple). Authoritative for a Mac feel, but not evidence of effect.
- **[SYSTEM]** one design system's convention (Atlassian, Carbon). A benchmark, not a rule.
- **[STUDY]** empirical data. **[EXPERT]** practitioner opinion.
- **[CHECK]** (under Inferences) an audit threshold proposed by this researcher from the sources, not a published rule.

Units: Apple's pt are treated as CSS px at 100% zoom. This is an approximation made here, not an Apple statement.

## What makes screens feel like one product, and when may one screen differ?

### Takeaway
Consistency is checkable as "same role, same token": one spacing scale, one radius per component role, one title style, one button hierarchy and an unchanging header. Width is the legitimate exception: Atlassian explicitly prescribes fluid width for boards, narrow fixed width for reading and wider fixed width for structured lists, so a full-width board beside centered pages is a recognised pattern, not a defect.

### Cited Findings
**Firm requirements**
- [STANDARD, AA] 3.2.3: navigation repeated across pages keeps the same relative order unless the user changes it. 3.2.4: components with the same function are identified consistently. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

**Width**
- [SYSTEM] Atlassian defines three grids: fixed-wide (default, max 1296px including margins) for structured content such as dashboards, directories and search results; fixed-narrow (max 864px including margins) for long-form reading; fluid (no max) for content that expands horizontally, such as kanban boards and whiteboards. Fluid should be used sparingly because text lines can become too long at large viewports. — [Atlassian grid](https://atlassian.design/foundations/grid)
- [SYSTEM] Atlassian page margins: 16px below 1024px viewport, 32px at 1024px and above. Gutters: 12px and 16px respectively. In fixed-narrow layouts some elements, such as headers, may span the page. — [Atlassian grid](https://atlassian.design/foundations/grid)

**Spacing**
- [SYSTEM] 8px base unit; allowed values 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80. Use 0–8px inside compact components, 12–24px for roomier components and gaps between items, 32–80px between page sections. — [Atlassian spacing](https://atlassian.design/foundations/spacing)
- [PLATFORM] About 12pt padding around elements with a bezel and about 24pt around the visible edges of elements without one. Apple calls spacing between controls as important as size. — [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

**Hierarchy and alignment**
- [PLATFORM] Put the most important items near the top and leading side; align elements to aid scanning; use indentation for subordination; group with negative space, containers or separators; distinguish controls from content. On macOS, avoid controls or critical information at the bottom of a window, because people move windows partly off-screen. Page updated 9 September 2026. — [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [SYSTEM] One h1 per page, usually the page title; do not skip heading levels. App page titles use 24 or 28px; modal titles 20px; small components 14–16px. — [Atlassian typography](https://atlassian.design/foundations/typography)

**Buttons**
- [SYSTEM] Carbon: one primary button per page, not counting the app header, modal or side panel. Some pages need none. Do not mix sizes within a button group. More than three actions should move to a menu button. — [Carbon button usage](https://carbondesignsystem.com/components/button/usage/)
- [PLATFORM] Apple is slightly looser: one or two prominent buttons per view. Use style, not size, to mark the preferred choice. Never give the primary role to a destructive action. Custom buttons always need a pressed state. Updated 16 December 2025. — [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [SYSTEM] Carbon uses 16px icons in buttons (20px in large expressive ones), and requires a tooltip on every icon-only button however familiar the icon. Danger buttons cannot be icon-only. — [Carbon button usage](https://carbondesignsystem.com/components/button/usage/)

**Radii**
- [SYSTEM] Radius is assigned by role: 2px badges and checkboxes; 4px tags and tooltips; 6px buttons, inputs and navigation items; 8px cards, dropdown menus and floating UI; 12px modals, kanban columns and tables; full for pills and avatars. Atlassian calls the values indicative and subject to change. — [Atlassian radius](https://atlassian.design/foundations/radius)

### Inferences
- [CHECK] Sort differences between tabs into *functional* (caused by content type: board vs document) and *arbitrary* (same role, different value). Only the second is a defect.
- [CHECK] Should be identical on all four tabs: header height and contents, tab order, search position, title size/weight/top offset, side margins, control heights, radius per role, icon sizes per role, focus ring, menu and dialog styling, empty-state pattern.
- [CHECK] May differ: content max-width; density inside the content area; visual character of sticky notes; a large timer numeral.
- [CHECK] Suggested width rule: board fluid with normal page margins; problem list and to-do list up to about 1296px; notes text column narrow (next section). Centered pages of the same kind should share one max-width. The to-do *list* view need not inherit the board's full width.
- [CHECK] When widths differ, fix the title's vertical position and choose one horizontal rule (always at the content column's edge, or always at the page margin). A title that jumps on tab switch is a legitimate finding, but its severity is judgement.
- [CHECK] Count distinct computed values for font size, spacing, radius, control height and icon size. Any value outside the app's own scale, or two values for one role, is a finding. The exact scale chosen (4px, 8px) matters less than sticking to it.

### Gaps
- No controlled study was found showing that spacing-scale or radius consistency improves outcomes. These are professional conventions.
- No authoritative rule was found for title position across screens of different widths.
- Material 3's own layout pages were not retrieved, so no Material layout claims are made.

## Standards for type scale, body size, line length and line height

### Takeaway
There is no WCAG minimum font size. Useful benchmarks are 13px (Mac default) to 14px for dense UI, 16px on 24px for long reading, never below 10px, and about 50–75 characters per line for notes. The line-length evidence is mixed: longer lines can be read faster, but about 55 characters gave better comprehension and was preferred over 100.

### Cited Findings
**Size and scale**
- [PLATFORM] macOS default text 13pt, minimum 10pt; iOS default 17pt, minimum 11pt. Thin weights should be larger. — [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [PLATFORM] macOS styles, size/line height in pt: Large Title 26/32, Title 1 22/26, Title 2 17/22, Title 3 15/20, Headline 13/16 bold, Body 13/16, Callout 12/15, Subheadline 11/14, Footnote and Captions 10/13. — [Apple HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [PLATFORM] Minimise the number of typefaces; mixing many obscures hierarchy. Looser leading helps readers keep their place in wide columns or long passages. — [Apple HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [SYSTEM] Atlassian headings, size/line height in px: 32/36, 28/32, 24/28, 20/24, 16/20, 14/20, 12/16. Body: large 16/24 with 16px paragraph spacing; default 14/20 with 12px; small 12/16 with 8px. Bold is used sparingly. — [Atlassian typography](https://atlassian.design/foundations/typography)

**Line length and spacing**
- [STANDARD, AAA] 1.4.8: a mechanism is available for blocks of text to be no wider than 80 characters, not justified, with line spacing at least 1.5 within paragraphs. This is AAA, so missing it is not an AA failure. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AA] 1.4.12: nothing is lost when the *user* sets line height 1.5x, paragraph spacing 2x, letter spacing 0.12x and word spacing 0.16x. It does not require the design to ship with those values. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AA] 1.4.4: text resizes to 200% without loss. 1.4.10: content reflows at 320 CSS px width without two-dimensional scrolling, except parts that need two-dimensional layout for use or meaning. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STUDY] Dyson's 2004 review: in one study of 25–100 characters per line (cpl), the longest was read fastest, but 55 cpl was rated easiest to read. Dyson and Haselgrove (2001) found better comprehension at 55 than at 100 cpl, with 25 in between. Bernard et al. (2002) found no difference in reading time or efficiency across 45, 76 and 132 cpl. — [Dyson 2004](https://gwern.net/doc/design/typography/2004-dyson.pdf)
- [STUDY] The same review reports slower reading with single than double spacing in studies from the 1980s, and says finer-grained line-spacing data were lacking. It also notes little correlation between readers' preferences and objective legibility. — [Dyson 2004](https://gwern.net/doc/design/typography/2004-dyson.pdf)
- [EXPERT] Baymard recommends 50–75 cpl for body text (seen in search results; article not opened). — [Baymard](https://baymard.com/blog/line-length-readability)

### Inferences
- [CHECK] Notes editor: 16px body, line height about 1.5, text column 50–75 cpl. Over 80 cpl is a finding; over 100 is a strong one. Count real characters in a full line; do not infer from px.
- [CHECK] Lists and UI: 13–14px body, line height about 1.25–1.45; secondary text 11–12px; anything under 10px is a finding. The 75 cpl limit applies to prose, not to rows in the problem table.
- [CHECK] Aim for roughly 5–7 text sizes app-wide, excluding the timer numeral. The number is a judgement; Apple's Mac scale has 8 distinct sizes and Atlassian's heading scale 7.
- [CHECK] Notes headings must be clearly larger or heavier than body, and descend in order.
- [CHECK] Test at 200% zoom and 320px width. The board may scroll horizontally; header, dialogs, notes and lists should not.

### Gaps
- No modern high-resolution-display study of line height or size for note-taking was found. The main line-length studies are 20+ years old and used CRT-era screens and small samples.
- Material's line-length and type-scale figures could not be verified from official pages and are omitted.

## Evidence on clutter, density, whitespace, and aesthetics versus perceived usability

### Takeaway
Low visual complexity plus a familiar layout reliably produces better first impressions, and clutter slows visual search. Whitespace helps reading and preference, but more is not always better for finding things. Attractive looks shift opinions more than measured performance, so visual polish and task problems should be scored separately.

### Cited Findings
- [STUDY] Tuch et al. (2012): across 119 website screenshots, visual complexity and prototypicality affected aesthetic ratings within 50 ms; complexity already had an effect at 17 ms. Low complexity with high prototypicality was rated most appealing. It measured looks, not usability. — [Google Research](https://research.google/pubs/the-role-of-visual-complexity-and-prototypicality-regarding-first-impression-of-websites-working-towards-understanding-aesthetic-judgments/)
- [STUDY] Computational clutter measures (Rosenholtz et al. 2007) correlate with search performance in complex imagery. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/18217832); a later study of natural scenes found feature congestion no better than simple edge density as a predictor — [Henderson et al. 2009](https://ualresearchonline.arts.ac.uk/id/eprint/21102/1/jov-9-1-32.cleaned.pdf)
- [STUDY] Chaparro et al. (2004): margins affected reading speed and comprehension; leading did not affect performance but affected preference. Small study (about 20 participants per a later commentary). — [ERAU record](https://portfolio.erau.edu/en/publications/reading-online-text-a-comparison-of-four-white-space-layouts/), [commentary](https://idratherbewriting.com/2007/07/09/white-space-in-web-design/)
- [STUDY, secondary] Bernard et al. (2000) found no search-time difference by amount of whitespace, though users preferred enough to separate units of information. Spool et al. (1998) linked more whitespace to *worse* search performance. — reported in a [review surfaced by search](https://cjlt.ca/index.php/cjlt/article/download/26584/19766?inline=1) (not opened; attribution of the snippet to this exact URL is unconfirmed)
- [STUDY] Tractinsky et al. (2000): aesthetics correlated strongly with perceived usability before and after use, and affected post-use usability ratings. — [Interacting with Computers](https://academic.oup.com/iwc/article-abstract/13/2/127/898608); **contradicted under some conditions** by Tuch et al. (2012), where aesthetics did not affect perceived usability but poor usability lowered aesthetic ratings, via frustration — [Google Research](https://research.google/pubs/is-beautiful-really-usable-toward-understanding-the-relation-between-usability-aesthetics-and-affect-in-hci/)
- [STUDY] Aesthetics and actual performance: a 2019 meta-analysis (25 studies, 3,025 participants) found a small effect, g = 0.12, with high heterogeneity. — [Thielsch et al. 2019](https://dl.gi.de/items/62d21781-de5f-4159-95f4-5410f80438df/full). A separate experiment (N = 331) found no significant effect. — [PeerJ 2019](https://www.peerj.com/articles/6516). A 2026 press release reports a newer meta-analysis with a small-to-medium effect; the paper was not checked. — [Univ. of Wuppertal](https://www.uni-wuppertal.de/en/news/detail/aesthetik-als-leistungsbooster-neue-metaanalyse-zeigt-schoenes-design-kann-mehr-als-nur-gut-aussehen/)
- [PLATFORM] Too much content and too many choices make information harder to find; use progressive disclosure. — [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [EXPERT] Heuristic 8: remove irrelevant or rarely needed information that competes with essentials. — [NN/g heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)

### Inferences
- [CHECK] Treat clutter and cramping as different faults. Clutter = too many competing elements (fix: remove, demote, group). Cramping = too little space between elements (fix: spacing). Adding whitespace does not fix clutter.
- [CHECK] For each screen, list every always-visible control, border, badge and colour; ask whether it is needed on most visits. Repeated per-row controls multiply clutter fastest.
- [CHECK] Space between groups should visibly exceed space within groups (about 2:1 is a working rule, not a sourced one).
- [CHECK] "Non-standard pattern" is a valid finding: prototypicality has evidence behind it. Compare each tab with its familiar genre (kanban board, timer, issue table, document editor).
- The user's stated dislikes should raise the priority of clutter findings, but report them as preference fit, not as proven performance loss.

### Gaps
- No threshold exists for "too dense" (elements per screen, whitespace percentage) in the sources found.
- Clutter evidence comes mainly from general imagery and websites, not productivity apps used daily by one expert user. Long-term use may weaken first-impression effects.

## Target size, focus, keyboard and drag-alternative requirements

### Takeaway
Minimum pass: 24x24 CSS px targets (or adequate spacing), visible and unobscured focus, everything keyboard operable, and a click-based way to do anything done by dragging. For Mac comfort use 28x28; for phone width use 44x44. A keyboard shortcut alone does not satisfy the drag rule.

### Cited Findings
**Target size**
- [STANDARD, AA] 2.5.8: targets at least 24x24 CSS px. Exceptions: spacing (24px circles centred on undersized targets do not intersect other targets), an equivalent control, inline text links, unmodified browser controls, essential. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AAA] 2.5.5: at least 44x44 CSS px, with similar exceptions but no spacing exception. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [PLATFORM] macOS default control 28x28pt, minimum 20x20pt; iOS default 44x44pt, minimum 28x28pt. — [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility). Apple's Buttons page instead gives a general rule of at least 44x44pt hit region, naming pointers too. The two Apple pages do not fully agree; the platform table is the more Mac-specific. — [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [PLATFORM] Google (Android): touch targets at least 48x48dp with 8dp between; the hit area may exceed the visible icon, e.g. a 24dp icon in a 48dp target. — [Android Accessibility](https://support.google.com/accessibility/android/answer/7101858)

**Focus and keyboard**
- [STANDARD, A] 2.1.1: all functionality works by keyboard, except input that depends on the path of movement. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, A] 2.1.4: single-character shortcuts must be switchable off, remappable, or active only when the component has focus. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AA] 2.4.7: keyboard focus is visible. 2.4.11: the focused component is not entirely hidden by author content such as a sticky header. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AAA] 2.4.13: focus indicator at least as large as a 2px-thick perimeter, with 3:1 contrast between focused and unfocused states. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [SYSTEM] Atlassian's focus ring sits 2px outside the component, with radius = component radius + 2px. — [Atlassian radius](https://atlassian.design/foundations/radius)
- [PLATFORM] People should be able to use the app with the keyboard alone; do not override system shortcuts. — [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

**Dragging**
- [STANDARD, AA] 2.5.7: any drag operation must also be possible with a single pointer without dragging, unless essential. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- W3C's explanation: a pop-up menu that moves a task to another column passes, as do up/down buttons on a sortable list and select-then-arrow-button on a kanban card. Keyboard access alone does not pass; the criteria are judged separately. (Informative text.) — [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
- [STUDY] MacKenzie, Sellen and Buxton (1991), 12 participants: with a mouse, dragging took 916 ms vs 674 ms for pointing, and errors were 10.8% vs 3.5%. Dragging was worse on all three devices (mouse, stylus, trackball). Fitts's law models both tasks. — [CHI '91 paper](https://billbuxton.com/fitts91.html)

### Inferences
- From the mouse figures, dragging took about 36% longer with about three times the errors. The study had no modern trackpad, so the direction likely transfers but the size may not.
- [CHECK] Measure the clickable box, not the icon. On desktop: under 24px without spacing = AA failure; 24–27px = passes AA, below Mac default; 28px+ = good. At phone width aim for 44px.
- [CHECK] Extend row, tab and checkbox hit areas to the visible edges; Fitts's law makes larger and nearer targets faster.
- [CHECK] Test each drag: reorder notes, move between columns, resize. Each needs a click route ("Move to…", Move up/down) *and* a keyboard route.
- [CHECK] Keyboard pass, mouse untouched: tab order matches visual order; focus always visible; menus open with Enter/Space, move with arrows, close with Esc and return focus; dialogs trap focus and return it; global search is reachable; bare-letter shortcuts never fire while typing notes.

### Gaps
- Focus trapping and arrow-key menu behaviour are common ARIA Authoring Practices patterns, which were not fetched here; treat as convention.
- No trackpad-specific drag data was retrieved.

## Evidence on hidden controls, undo versus confirmation, empty states and feedback timing

### Takeaway
Hiding *primary navigation* measurably hurts on desktop, but that evidence does not directly test per-item "…" menus. Expert guidance is to keep frequent actions visible, keep the "…" icon visible without hover, and use it only for several secondary actions. Prefer undo for routine deletes; reserve confirmation for rare, irreversible ones.

### Cited Findings
**Hidden controls**
- [STUDY] NN/g (2016; 179 participants, 6 live sites): on desktop, hidden navigation was used in 27% of cases vs 48% visible and 50% combined. Desktop tasks were at least 39% slower and content discoverability fell more than 20%. Perceived difficulty was 21% higher than with visible navigation. — [NN/g](https://www.nngroup.com/articles/hamburger-menus/)
- [EXPERT + qualitative research] NN/g (28 November 2025): use kebab/meatball menus for secondary actions; keep essential, frequent actions out of them; avoid menus holding only one or two actions; place the icon in or beside its object; keep it visible without hover; label it specifically (e.g. "Post Actions"); support keyboard and screen readers. Participants generally understood the icon as "more options" but often could not predict the contents. — [NN/g contextual menus](https://www.nngroup.com/articles/contextual-menus-guidelines/)
- [STANDARD, AA] 1.4.13: extra content shown on hover or focus must be dismissible without moving the pointer, hoverable and persistent. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [EXPERT] Hover timing: visual feedback within 0.1 s; wait 0.3–0.5 s before revealing content; keep it open until the pointer has been away for more than 0.5 s. (2015) — [NN/g timing](https://www.nngroup.com/articles/timing-exposing-content/)
- [PLATFORM] Counterweight: Apple endorses menus and disclosure to reduce what is initially shown. — [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout)

**Undo versus confirmation**
- [PLATFORM] Avoid alerts for common, undoable actions, even destructive ones. Show an alert for uncommon destructive actions that cannot be undone. — [Apple HIG Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- [PLATFORM] Dialog buttons: one- or two-word verbs ("Delete", not "OK" or "Yes"); always include "Cancel" for destructive actions; default button on the trailing side, Cancel on the leading side; Esc cancels. Avoid alerts at launch and purely informational alerts. — [Apple HIG Alerts](https://developer.apple.com/design/human-interface-guidelines/alerts)
- [PLATFORM] Support Cmd+Z and Shift+Cmd+Z, multiple undo levels, and make the result of an undo visible. — [Apple HIG Undo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo)
- [EXPERT] Overused confirmations get ignored; offer undo where possible and name the outcome on buttons. (2018, reviewed August 2026) — [NN/g confirmation dialogs](https://www.nngroup.com/articles/confirmation-dialog/)
- [PLATFORM] Prefer explicit dismissal to elements that vanish on a timer. — [Apple HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [STANDARD, A] 2.2.1: time limits set by content must be able to be turned off, adjusted or extended, with exceptions. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [STANDARD, AA] 4.1.3: status messages are exposed to assistive technology without taking focus. — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

**Empty states**
- [EXPERT] Never leave a container blank: say there is no content, explain what belongs there, and give a direct route to add it. Do not show "nothing here" while still loading. (2021) — [NN/g empty states](https://www.nngroup.com/articles/empty-state-interface-design/)

**Feedback timing**
- [EXPERT, citing Miller 1968 and Card et al. 1991] 0.1 s feels instantaneous; up to 1 s keeps flow of thought and needs no special indicator; beyond 1 s show that work is happening; around 10 s is the limit of attention and needs a progress indicator and a way to cancel. — [NN/g response times](https://www.nngroup.com/articles/response-times-3-important-limits/)

### Inferences
- [CHECK] Classify each action by frequency. Frequent (complete, start/pause, add, open): visible always. Occasional (edit, colour, move): "…" menu or on-hover shortcut *with* another route. Rare or destructive: menu, last position, separated.
- [CHECK] Compromise for a clutter-averse user: a low-emphasis but always-visible "…" per card; extra hover icons only duplicate what the menu holds, and also appear on keyboard focus. Hover-only controls have no reliable touch equivalent, so check phone width.
- [CHECK] Deleting a note or task: immediate with Undo. Bulk erase, or replacing data from a backup: confirm, naming what will be lost. An undo that lives only in a short toast should have a longer-lived route too (Cmd+Z or trash).
- [CHECK] An undo toast's timeout is a plausible 2.2.1 concern if it is the only recovery route; this is interpretation, not a W3C ruling.
- [CHECK] Local actions should respond within 0.1 s. A spinner flashing for local data is itself clutter.
- [CHECK] Provide distinct empty states for: first use, no search results, all tasks done, filtered to nothing.

### Gaps
- No controlled study was found that isolates hover-only row buttons or "…" menus in productivity apps. Extrapolating the 39% figure to them would be wrong.
- No controlled comparison of undo and confirmation was found; the agreement is between expert and platform guidance.
- No sourced ideal toast duration was found.

## Heuristic audit methods, severity scales and reliability of a single expert

### Takeaway
Use Nielsen's 10 heuristics with the 0–4 severity scale, plus a separate WCAG 2.2 AA pass/fail list. One reviewer finds roughly a third of problems, produces false alarms, and gives severity ratings Nielsen himself calls too unreliable to trust. Present the audit as prioritised hypotheses, not a complete or objective verdict.

### Cited Findings
- [EXPERT, partly data-derived] The 10 heuristics: visibility of status; match with the real world; user control and freedom; consistency and standards; error prevention; recognition over recall; flexibility and efficiency; aesthetic and minimalist design; error recovery; help. Developed 1990, refined 1994 through factor analysis of 249 problems, wording updated 2020. — [NN/g](https://www.nngroup.com/articles/ten-usability-heuristics/)
- Severity scale (1994): 0 not a problem; 1 cosmetic; 2 minor, low priority; 3 major, high priority; 4 catastrophe, must fix. Judge by frequency, impact and persistence, plus market impact. — [NN/g severity](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/)
- Nielsen: ratings from a single evaluator are "too unreliable to be trusted"; the mean of three is satisfactory for many practical purposes. — [NN/g severity](https://www.nngroup.com/articles/how-to-rate-the-severity-of-usability-problems/)
- [STUDY] Single evaluators found about 35% of problems on average across six projects (case-study range 19–51%). Three to five evaluators are recommended. — [NN/g theory](https://www.nngroup.com/articles/how-to-conduct-a-heuristic-evaluation/theory-heuristic-evaluations/)
- [STUDY] Jacobsen, Hertzum and John (1998): four evaluators watched the same usability test videos; only 20% of 93 problems were found by all four, and 46% by just one. None of the selected severe problems was on all four top-10 lists. This is user-test analysis, so disagreement is not unique to heuristic review. — [Univ. of Copenhagen record](https://researchprofiles.ku.dk/en/publications/the-evaluator-effect-in-usability-studies-problem-detection-and-s/)
- [STUDY] Cockton and Woolrych (99 analysts): 65% of heuristic-evaluation predictions were false alarms. Figure taken from a search extract; paper not opened, and the analysts' expertise was not verified. — [Northumbria record](https://researchportal.northumbria.ac.uk/en/publications/understanding-inspection-methods-lessons-from-an-assessment-of-he/)

### Inferences
- [CHECK] Record per finding: screen, element, measured value, criterion, evidence label, severity 0–4, confidence, fix. Measured failures (22px target, 110 cpl) are far more reproducible than taste judgements.
- [CHECK] Keep WCAG pass/fail separate from severity. An AA failure can matter little to this one user, and a passing item can annoy daily.
- [CHECK] For a one-user app drop market impact; weigh frequency, persistence and data loss. Suggested anchors: 4 = data loss or blocked core task; 3 = daily friction or an undiscoverable frequent action; 2 = occasional friction or clear inconsistency; 1 = polish.
- [CHECK] To reduce single-reviewer bias: do two separate passes (per screen, then per component across screens); measure before judging; try real tasks; ask the user to confirm top findings. Repeat passes by the same reviewer are not independent evaluators.
- Coverage estimates concern human experts in the 1990s. They should not be assumed to describe an AI reviewer.

### Gaps
- No validated severity scale specifically for visual consistency was found.
- ISO standards and cognitive walkthrough were not researched.
- Quotations and figures from web pages were partly extracted by an automated reader; check exact WCAG wording at the source before quoting it formally.
