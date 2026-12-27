# Semantic and Categorical Color in Productivity Apps

Evidence tags: **[E]** controlled study or meta-analysis. **[S]** formal standard. **[C]** product or design-system convention. **[O]** opinion or practitioner advice. **[calc]** calculated by this researcher, not published. "(search extract)" means the claim was read in a search result, not on the full page. Research date: 26 December 2026.

## How many categorical colors can people tell apart and remember, how should they be spaced, and what works for color-blind users?

### Takeaway
Six colors is within the tested range (five is easy, seven is about the limit for equal-lightness colors), but only if they are well separated. Pale sticky-note pastels usually are not, especially for red-green color-blind users, so note color should be a grouping aid and never the only carrier of meaning.

### Cited Findings
- [E] With 3 or 5 colors, search for a target color was accurate (about 2.5% error) and nearly independent of how many items were shown. — [Healey 1996](https://healey.csc.ncsu.edu/publications/15843.pdf)
- [E] With 7 colors error stayed low (about 3.3%), but green and green-yellow targets slowed as items were added. With 9 colors error rose to 8.1%, and about 14% for the worst colors. — [Healey 1996](https://healey.csc.ncsu.edu/publications/15843.pdf)
- [E] After re-picking colors for distance, linear separation and named category together, 7 worked much better. Healey concludes seven equal-lightness colors is the maximum for rapid, accurate identification. Choosing by color category alone was not enough. — [Healey 1996](https://healey.csc.ncsu.edu/publications/15843.pdf)
- [E] Color memory is biased toward the center of named color categories. The same pattern appears without a memory delay. (search extract) — [Bae et al. 2015](https://allred.camden.rutgers.edu/files/BaeEtAl2015.pdf)
- [C] ColorBrewer's qualitative schemes use hue for the main difference, with only subtle lightness differences, so no category looks "more" than another. (search extract) — [ColorBrewer](https://colorbrewer2.org/learnmore/schemes_full.html)
- [O] About 12 categories is a practical ceiling on maps, "probably fewer". (search extract) — [NASA Earth Matters 2013](https://science.nasa.gov/blogs/earth-matters/2013/08/12/subtleties-of-color-part-3-of-6/)
- [E/C] Petroff's published 6-color set requires a minimum CAM02-UCS distance of 20 between any two colors, including under simulated color blindness, and a minimum lightness difference of 5. Requirements loosen to 18 for 8 colors and 16 for 10. The thresholds are the author's compromise between accessibility and aesthetics, not a measured perceptual cutoff. — [Petroff, arXiv 2107.02270v3](https://arxiv.org/html/2107.02270v3)
- [E] Red-green deficiency affects about 8% of men and 0.4% of women of European ancestry, and 4 to 6.5% of men of Chinese and Japanese ethnicity. (search extract) — [Birch 2012](https://pubmed.ncbi.nlm.nih.gov/22472762/)

### Inferences
- **Trade-off.** Equal lightness keeps notes at equal visual weight and lets one text color work on all of them. Some lightness variation is what helps color-blind users. For notes, keep lightness close and add a non-color cue. For status and difficulty, vary lightness on purpose.
- **[calc] Pastels collide.** Two Material-style six-color sets were tested with the Machado (2009) full-severity matrices and OKLab distance x100. This is a different scale from Petroff's, so do not compare the numbers directly.

| Set | Vision | Closest pairs (distance) |
|---|---|---|
| Pale (100 tones) | Normal | pink/purple 4.4, yellow/orange 6.0, green/orange 7.3 |
| Pale (100 tones) | Deutan | blue/purple 3.9, pink/purple 4.2, yellow/orange 4.7, pink/green 4.7 |
| Pale (100 tones) | Protan | green/orange 3.2, pink/purple 3.4 |
| Stronger (200 tones) | Normal | pink/purple 8.2, yellow/orange 9.8 |
| Stronger (200 tones) | Deutan | pink/green 6.8, blue/purple 7.0 |
| Stronger (200 tones) | Protan | green/orange 5.1, pink/purple 6.2 |
| Petroff 6, for reference | Worst case of all three | 13.8 |

- **Check 1:** compute all 15 pairs, in each theme, under normal, deutan and protan vision. Inspect these first: pink/purple, yellow/orange, green/orange, blue/purple, pink/green.
- **Check 2 (rule of thumb from the table, not a standard):** flag OKLab x100 distances under about 8 in normal vision. Under about 5 in simulation, treat the pair as indistinguishable unless labeled.
- **Check 3:** each color should be nameable at a glance (yellow, not yellow-orange) and keep the same name in both themes.
- **Check 4:** do not expand beyond six without adding names or filters.

### Gaps
- No study was found on how many sticky-note colors people remember the *meaning* of over days or weeks. Healey tested visual search, not long-term memory.
- Healey used small colored elements on a 1990s display, not large note backgrounds. Large areas should be easier to tell apart, but this was not verified.

## How do sticky-note and board products handle note colors, text contrast and dark theme?

### Takeaway
The common pattern is a small fixed palette with product-controlled text color. For dark theme, Google Keep's precedent is a darker version of the same hue. No vendor source found publishes a full light-to-dark mapping with contrast values.

### Cited Findings

| Product | Palette and text | Dark theme |
|---|---|---|
| FigJam | 10 sticky colors: white, gray, green, teal, blue, violet, pink, red, orange, yellow. Text color in stickies cannot be changed. FigJam may lighten custom sticky colors, so similar ones can merge. — [Figma Help](https://help.figma.com/hc/en-us/articles/1500004291341) | Not available; staff said in August 2026 it was "on our radar". (search extract) — [Figma Forum](https://forum.figma.com/suggest-a-feature-11/figjam-needs-an-official-darkmode-46722) |
| Miro | 16 sticky colors, separate from the shape palette (search extract) — [Miro Help](https://help.miro.com/hc/articles/360017572374). Users have complained about dark text on dark notes (search extract) — [Miro Community](https://community.miro.com/ideas/custom-sticky-note-colors-1320) | Public beta. Older frames stayed white (search extract) — [Miro Community](https://community.miro.com/ask-the-community-45/how-do-i-enable-dark-mode-5792?postid=99831) |
| Google Keep | Fixed named colors; hex values not found | Colored notes "adopt a darker shade of that color"; uncolored notes are gray (May 2019) — [9to5Google](https://9to5google.com/2019/05/17/google-keep-dark-mode-rolling-out/) |
| Apple Stickies | Per-note choice from a Color menu; a note's style can be saved as default — [Apple Support](https://support.apple.com/guide/stickies/welcome/mac). Six colors per a third party: yellow, blue, green, purple, pink, gray (search extract) — [Mac Sales](https://eshop.macsales.com/blog/64252-become-a-stickies-app-power-user/) | Not mentioned in Apple's guide |
| Microsoft Sticky Notes | Per-note color from the note menu (search extract) — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5854263/is-there-a-way-to-change-color-mode-in-sticky-note) | Light, Dark or Match Windows; said to change note background and font colors. Weak source: AI-generated answer, April 2026 — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5854263/is-there-a-way-to-change-color-mode-in-sticky-note) |
| Trello labels | Grew from 10 to 30 colors in September 2022, designed to WCAG AA contrast, with label text on a lighter hue. Optional colorblind mode adds a pattern to each color — [Atlassian](https://www.atlassian.com/blog/trello/20-new-trello-label-colors) | Not found |

- [O] Some color-blind Trello users said the patterns, or the new label colors, were confusing. (search extract) — [Atlassian Community](https://community.atlassian.com/t5/Trello-questions/Colorblind-mode-at-trello-Web-App/qaq-p/2255675)
- [C] Material's dark theme guidance: use desaturated tones, because saturated colors "vibrate" on dark surfaces, and keep body text at 4.5:1 or better on every surface level. (search extract) — [Material Design](https://m2.material.io/design/color/dark-theme)
- [S] Normal text needs 4.5:1. Values are not rounded up. (search extract) — [W3C contrast minimum](https://w3.org/WAI/WCAG21/understanding/contrast-minimum)

### Inferences
- **[calc] Light theme text is easy; edges are not.** Near-black #212121 on the pale and stronger sets scores 6.7:1 to 15:1. Those fills score only 1.07:1 to 2.4:1 against white, with yellow lowest (1.07 to 1.12). A yellow note on a white board therefore needs a border, shadow or tinted board.
- **Two valid dark options.** (a) Dark, muted fills in the same hue with light text, as in Keep. (b) Light fills with dark text on a dark board, like physical paper. Option (b) keeps color identity but makes large bright areas. Prefer (a) for dense boards. Mixing the two is a defect.
- **Check 1:** in every color and theme, measure body text, muted text, placeholder, checked or struck-through text, links, icons and focus ring *against the note fill*, not the page. Muted text and links are the likely failures, because their tokens are usually tuned for the page background.
- **Check 2:** dark yellow must not read as brown or olive so strongly that it merges with dark orange.
- **Check 3:** an accent-colored button, link or selection ring must stay visible on the note closest to the accent hue.
- **Check 4:** the color picker needs names or tooltips and a check mark or ring on the current color.

### Gaps
- Miro's help center returned HTTP 403, so its dark theme behavior for sticky notes is unknown.
- No official hex values were found for Keep, Apple Stickies or Microsoft Sticky Notes.

## What are the conventions for success/warning/danger/info and easy/medium/hard, and how should they avoid clashing with accent or user-chosen colors?

### Takeaway
Green for success, yellow/amber for warning, red for danger and usually blue for info is a strong convention. Design systems keep these separate from decorative colors. Easy/medium/hard borrows the same traffic-light colors, which is familiar but is the worst case for red-green color blindness.

### Cited Findings
- [C] Atlassian separates success, warning, danger, information and discovery from "accent" colors, which carry no meaning. Any accent should be swappable for another without changing the experience: "Don't use an accent when the color has semantic meaning." — [Atlassian Design](https://atlassian.design/foundations/color)
- [C] Atlassian uses "information" for in-progress states. — [Atlassian Design](https://atlassian.design/foundations/color)
- [C] GitHub Primer roles: accent (links, selected, active, focus, neutral info), success, attention (warnings *and* active processes), danger, open, closed, done. — [Primer](https://primer.style/foundations/color/overview)
- [C] Primer pairs muted background with muted border for subtle emphasis. Strong backgrounds always use a matching "on emphasis" text color. — [Primer](https://primer.style/foundations/color/overview)
- [C] GitHub callouts have five types (Note, Tip, Important, Warning, Caution), shown with distinctive colors *and* icons. (search extract) — [GitHub Docs](https://docs.github.com/en/contributing/style-guide-and-content-model/style-guide)
- [C] A third-party guide maps Note to blue, Tip to green, Important to purple, Warning to amber, Caution to red. (search extract) — [SAP tutorial reference](https://developers.sap.com/tutorials/tutorial-callout-reference.md)
- [C] LeetCode's CSS class names show green, yellow and red difficulty text, with separate dark-theme values. Indirect source: a third-party script. (search extract) — [Greasy Fork](https://greasyfork.org/scripts/521511-leetcode-difficulty-hider/code)

### Inferences
- **[calc] Traffic-light difficulty fails for deuteranopia.** For green #4CAF50, amber #FFC107 and red #F44336, easy-versus-hard distance drops from 32.2 to 3.6 (OKLab x100). Easy and hard become nearly the same color. Protan is better (17.6) because red darkens.
- **[calc] Those fills also fail as text on white:** green 2.78:1, amber 1.63:1, red 3.68:1. Light theme needs darker text versions; amber is the most common failure.
- **Check 1:** always print the word Easy, Medium or Hard. Separate easy and hard by lightness as well as hue.
- **Check 2:** "Hard" is not an error. Its red should look calmer than the delete/error red (tinted chip or text, not a solid fill).
- **Check 3:** give each status one color everywhere. "In progress" has no universal color: Primer uses attention, Atlassian uses information.
- **Check 4:** if the accent is close to a semantic hue, a success or danger item must not look selected or clickable. Separate them by hue, or by form (accent on controls, semantic colors in chips with an icon and word).
- **Check 5:** note colors must not imply status. Do not use the exact semantic tokens as note fills. If a status chip sits on a note, give it its own opaque background, then test red on pink, green on green and amber on yellow or orange.
- **Check 6:** store note colors, semantic colors, accent and syntax colors as separate token groups.

### Gaps
- No study was found comparing color schemes for easy/medium/hard labels.
- LeetCode's current hex values were not verified.

## When is color alone not enough, and what redundant cues work?

### Takeaway
Color alone is not enough whenever it carries information, an action or a state. Visible text is the strongest fix; icons, shape, position, pattern and check marks also work.

### Cited Findings
- [S] WCAG 1.4.1 (Level A): color must not be the only visual means of conveying information, indicating an action, prompting a response or distinguishing an element. — [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [S] A lightness difference of 3:1 or more between two colors counts as an extra cue. It does not count when the user must recognize a *specific* color, such as green for valid. — [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [S] Accepted techniques include the same information in text (G14), a text cue on colored labels (G205), extra visual cues (G182), color plus pattern (G111), and 3:1 between inline links and nearby text (G183). — [W3C Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [S] Visuals needed to identify a control or its state need 3:1. Inactive controls are exempt, and controls identified by text or an icon need no visible boundary. — [W3C Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- [C] Primer: "show state with more than a change in color", using text or another cue such as an icon. — [Primer accessibility](https://primer.style/foundations/color/accessibility)
- [C] Atlassian: selected states need a second cue such as a check mark, underline, border or shape change. — [Atlassian Design](https://atlassian.design/foundations/color)

### Inferences

| Element | Is color alone a problem? | Minimum fix |
|---|---|---|
| Difficulty | Yes | Visible word |
| Status | Yes | Word, or distinct icon shape with an accessible name; not dots of one shape |
| Callouts | Yes | Icon plus title, or body text that makes the type clear |
| Links in notes | Yes | Underline, or 3:1 against nearby text plus a cue on hover and focus |
| Errors | Yes | Message text and icon |
| Selected filter or tab | Yes | Weight, underline, fill shape or check mark |
| Note color, purely decorative | No | None |
| Note color used to filter or group | Yes | Color name in the filter, plus an optional user label |
| Code syntax | Usually no; punctuation and words carry the meaning | Keep contrast; optional bold or italic |

- **Quick test:** view each screen in grayscale. Every status, difficulty, callout and selection must still be readable.
- A "decorative card boundary" is not directly covered by the W3C page. A draggable or clickable note is safer with a visible edge, but 3:1 is only required if the edge is needed to identify the control.

### Gaps
- No head-to-head study was found on which redundant cue works best. The preference for text follows from the standards and reasoning. Mixed user reports on Trello's patterns suggest patterns are not automatically clear.

## What does evidence say about syntax highlighting colors, contrast and number of hues?

### Takeaway
Evidence that highlighting improves comprehension is mixed and mostly small-scale; the largest study found no benefit for beginners. Contrast is the firm requirement, and comments are the usual failure. No evidence supports a particular number of hues.

### Cited Findings
- [E] In a study of 390 undergraduates in an introductory Java course, there was no evidence that highlighting improved comprehension. The authors note the task types may be a limitation. (search extract) — [Hannebauer et al. 2018 record](https://ersearch2.cvtisr.sk/vufind/SummonRecord/FETCH-LOGICAL-a247t-4db215e272f99f82224cc0ae4a4ba84e74657cf98ecbca5de60d98be456d572b3?lng=en)
- [E] In a study of 10 graduate students, highlighted code was finished faster (median difference 8.4 s, p = 0.047) with fewer context switches (p = 0.045). The benefit shrank with experience. Three participants were excluded from eye-tracking analyses. — [Sarkar 2015](https://advait.org/files/sarkar_2015_syntax_colouring.pdf)
- [E] Students reading C# had no significantly greater difficulty in black and white, but rated colored code easier to read and more pleasing. (search extract) — [Beelders and du Plessis 2015](https://bop.unibe.ch/JEMR/article/view/2429)
- [O, applying S] WCAG text contrast applies to syntax themes, and many themes fail on comment color (September 2024). — [Eric Bailey](https://ericwbailey.website/published/a11y-syntax-highlighting-has-been-updated/)
- [O] The a11y theme authors target AA on light backgrounds because AAA would force colors too close together. Their dark theme is listed as AAA. (search extract) — [a11y-syntax-highlighting](https://www.npmjs.com/package/a11y-syntax-highlighting)

### Inferences
- Justify highlighting as preference and scannability, not proven comprehension.
- **Check 1:** every token, *including comments, punctuation and line numbers people need*, is 4.5:1 or better against the actual code background, in both themes. Recheck on selected or highlighted lines and on tinted notes or callouts.
- **Check 2 (opinion):** about 4 to 6 hues for keyword, string, number, function, type and comment. Keep variables and punctuation near the default text color.
- **Check 3:** avoid alarm red for ordinary tokens if red means error elsewhere. Do not rely on red versus green alone for code differences; keep + and - marks.
- **Check 4:** a token type keeps the same hue family across themes and across the editor and read-only views.

### Gaps
- No controlled study was found on the best number of hues, specific hues, or contrast level for syntax colors.
- The full Hannebauer paper was not read.

## Does background or note color measurably affect mood or performance?

### Takeaway
Weakly supported. Do not justify a note color by claims such as "blue boosts creativity" or "red hurts focus"; choose for legibility, distinction and preference.

### Cited Findings
- [E] A meta-analysis of red and cognitive performance (38 samples, 67 effects) found a small raw effect of -0.13 (95% CI -0.23 to -0.03). It fell to about zero after most corrections for publication bias, and early studies showed larger effects than later ones. — [Gnambs 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7704521/)
- [E] The well-known 2009 paper reported that red helps detail tasks and blue helps creative tasks. (search extract) — [Mehta and Zhu 2009](https://pubmed.ncbi.nlm.nih.gov/19197022/)
- [E, weak: conference poster] A 2018 replication attempt was titled "Failure to Replicate the Mehta and Zhu (2009) Color Effect". (search extract) — [APS](https://www.psychologicalscience.org/?p=86993)
- [E] A 2025 study (40 students) compared light green with white backgrounds. Green lowered negative feeling and perceived difficulty in native-language reading only. Speed and accuracy did not change significantly in either experiment, despite the title's claim of enhanced reading performance. — [Frontiers in Psychology 2025](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2025.1627013/full)
- [E] Dark text on a light background gave better proofreading, consistent with a display brightness effect. (search extract) — [Piepenbrock thesis](https://docserv.uni-duesseldorf.de/servlets/DerivateServlet/Derivate-31413)
- [E] In a 341-person dyslexia-focused study, warm backgrounds (peach, orange, yellow) were read faster than cool ones (blue, blue-gray, green). This does not generalize to sticky notes for all users. (search extract) — [Rello and Bigham 2017](https://www.changedyslexia.org/publications/pdfs/2017-ASSETS-Good%20Background%20Colors.pdf)

### Inferences
- Text contrast and lightness have much better support than hue as things to optimize.
- Letting the user choose the note color and default is a sound preference feature. It should not carry productivity claims.
- Dark theme is also a preference. Keep light theme fully supported for long reading.

### Gaps
- No study was found on sticky-note color and task completion, mood or recall in a productivity app.
- No meta-analysis was found specific to blue and creativity.
