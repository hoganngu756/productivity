# Palette, contrast and dark theme standards (state: December 2026)

Evidence labels used below:
- **[STANDARD]** = normative W3C text or W3C's own explanation of it
- **[RESEARCH]** = controlled study
- **[VENDOR]** = official design system guidance (convention, not proof)
- **[OPINION]** = article or practitioner view
- **[CALC]** = computed by this researcher from published hex values or tones, using the WCAG 2.2 formula and APCA 0.0.98G-4g constants. The APCA code was checked against two values recalled from its published test set (#888 on #fff = 63.06, #fff on #888 = -68.54). Links on [CALC] lines point to the source of the input colors, not to the result.

## 1. What does WCAG 2.2 require, and what is exempt?

### Takeaway
The firm AA numbers are 4.5:1 for normal text including placeholders, 3:1 for large text, and 3:1 for visuals needed to identify controls and states. Disabled controls and decoration are exempt. Dividers, card edges and hover fills do not automatically need 3:1.

### Cited Findings

**Pass/fail table [STANDARD]**

| Item | AA | AAA | Source |
|---|---|---|---|
| Text under the large-text size | 4.5:1 | 7:1 | [WCAG 2.2, 1.4.3 and 1.4.6](https://www.w3.org/TR/WCAG22/) |
| Large text: 18pt (~24px), or 14pt bold (~18.5px) | 3:1 | 4.5:1 | [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Placeholder text | Same as text | Same as text | [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| Text while hovered or focused | Same as text | Same as text | [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| Visuals needed to identify a control or its state; meaningful graphics | 3:1 against adjacent colors | none | [WCAG 2.2, 1.4.11](https://www.w3.org/TR/WCAG22/) |
| Keyboard focus | Visible (2.4.7); not entirely hidden (2.4.11) | Area at least that of a 2px perimeter, and 3:1 between focused and unfocused pixels (2.4.13) | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Color as sole cue | Not allowed (1.4.1, Level A) | n/a | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |
| Pointer target | 24x24 CSS px, with spacing, inline and other exceptions (2.5.8) | not checked | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) |

- The version read is the W3C Recommendation dated 12 December 2024 — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- No rounding: 4.499:1 fails 4.5:1 — [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). 2.999:1 fails 3:1 — [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Formula: (L1 + 0.05) / (L2 + 0.05), with L = 0.2126R + 0.7152G + 0.0722B on linearized sRGB — [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

**Exempt from contrast [STANDARD]**
- Inactive (disabled) controls, for both text and non-text — [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Pure decoration, invisible text, incidental text in pictures, and logos — [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- Controls whose look is set by the browser and not modified by the author. An unmodified default focus ring is exempt from contrast but must still be visible — [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

**Control outlines [STANDARD]**
- WCAG "does not require that controls have a visual boundary indicating the hit area." A border needs 3:1 only when it is required to identify the control, such as a text input with no other cue — [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Author-added hover effects are supplemental and need not reach 3:1 — [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Cues that show selected, checked or focused state do need 3:1 against adjacent colors. The before and after colors of one state change need not differ by 3:1 from each other at AA — [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

**Color alone [STANDARD]**
- A lightness difference of 3:1 or more between two colors counts as an extra visual cue. It does not help where users must recognize the specific color, such as red versus green outlines — [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- Inline links marked only by color need 3:1 against surrounding text (technique G183), plus normal contrast with the background — [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- Marking error or required fields by color difference only is a documented failure (F81) — [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)

### Inferences
- Test each text color on its worst surface: the darkest light-theme surface and the lightest dark-theme surface, including hover, selected and overlay fills.
- Composite any translucent color before measuring it.
- Completed or struck-through tasks remain operable, so they probably do not qualify as "inactive"; hold them to 4.5:1. This is an interpretation.
- Low-contrast dividers and card edges are a visibility choice, not a WCAG failure, unless they are the only thing identifying a control or conveying needed information.
- One red link color rarely satisfies both 4.5:1 on the page and 3:1 against dark body text. Underlining avoids the second test.
- Legal conformance is not the driver for a private single-user app; AA is a sound quality baseline.

### Gaps
- WCAG gives no number for card-to-page separation, divider visibility or maximum contrast.

## 2. What is the status of APCA and WCAG 3, and which thresholds are useful?

### Takeaway
As of the 10 September 2026 draft, WCAG 3 has no chosen contrast algorithm. APCA is not a standard. Keep WCAG 2.2 AA as pass/fail, then use APCA to flag weak dark-theme text that WCAG 2 passes.

### Cited Findings
- The WCAG 3 Working Draft of 10 September 2026 states: "The contrast algorithm used in WCAG 3 is yet to be determined." Its threshold is a placeholder, and it assumes size and weight will matter — [WCAG 3.0 draft](https://www.w3.org/TR/wcag-3.0/)
- Text contrast is at "Developing," the second of five maturity levels, and the draft "still has several years of work" — [WCAG 3.0 draft](https://www.w3.org/TR/wcag-3.0/)
- WCAG 3 does not replace WCAG 2; W3C says to keep using WCAG 2 (search summary, page not opened) — [W3C WCAG 3 introduction](https://www.w3.org/WAI/WCAG3)
- APCA was dropped from the July 2023 WCAG 3 draft. Roselli advises keeping WCAG 2 conformance and puts completion no earlier than 2030 [OPINION] — [Adrian Roselli, April 2026](https://adrianroselli.com/2026/04/wcag3-contrast-as-of-april-2026.html)
- APCA's creator, commenting there, also says nobody should drop WCAG 2 conformance based on a draft — [Adrian Roselli, April 2026](https://adrianroselli.com/2026/04/wcag3-contrast-as-of-april-2026.html)
- APCA is polarity aware, so text and background must be entered in the right order. Its author claims WCAG 2 cannot calculate dark mode correctly — [APCA README](https://git.apcacontrast.com/documentation/README.html)

**APCA levels (author's draft guidance, not a standard)** — all from [APCA in a Nutshell](https://git.apcacontrast.com/documentation/APCA_in_a_Nutshell.html)

| Lc (absolute) | Use |
|---|---|
| 90 | Preferred for body text; 14px/400 and up. Suggested maximum for very large bold text and large color areas |
| 75 | Minimum for body columns: 18px/400, 16px/500, 14px/700. Non-body at 15px/400 |
| 60 | Minimum for other text meant to be read: 24px/400, 21px/500, 18px/600, 16px/700 |
| 45 | Headlines at 36px regular or 24px bold; fine-detail icons |
| 30 | Absolute minimum for any text, including placeholder and disabled; large solid icons |
| 15 | Minimum for discernible non-text such as dividers, at least 5px thick; thinner needs more. Below this, "treat as invisible" |

- Radix uses APCA targets: step 11 text is Lc 60 and step 12 text is Lc 90, both on step 2 — [Radix scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)

**Neutral gray on #121212 [CALC]** (the background is from the [Material codelab](https://codelabs.developers.google.com/codelabs/design-material-darktheme))

| Target | Darkest gray that passes | WCAG ratio |
|---|---|---|
| WCAG 3:1 | #616161 | 3.0 |
| WCAG 4.5:1 | #7d7d7d | 4.5 |
| WCAG 7:1 | #9f9f9f | 7.0 |
| Lc 60 | #b2b2b2 | 8.8 |
| Lc 75 | #cccccc | 11.7 |
| Lc 90 | #e5e5e5 | 14.9 |

- [CALC] #949494 on #121212 is 6.2:1 by WCAG but only Lc 44 — background from [Material codelab](https://codelabs.developers.google.com/codelabs/design-material-darktheme)

### Inferences
- Suggested dark-theme second check: body about Lc 90, never below 75; secondary text about Lc 60 (roughly 8-9:1); placeholder at WCAG 4.5:1 or better. Report a miss as "weak," not "fails."
- APCA would allow a Lc 30 placeholder that WCAG fails. WCAG controls here.
- Small UI text (12-14px) at Lc 60 is below APCA's own size table, so the Radix convention is looser than APCA guidance.

### Gaps
- No independent replication of APCA's thresholds was found or searched for in depth.
- No APCA dark-mode maximum was found on the page read.

## 3. What do the major design systems say about dark themes?

### Takeaway
They agree on a dark gray base rather than pure black, lighter surfaces for higher layers, and redesigned rather than inverted colors. Surface steps are subtle, about 1.1-1.3:1, so overlays also need a border or shadow. All of this is convention.

### Cited Findings

**Material [VENDOR]**
- Material 2: base #121212. Elevation is shown by white overlays, e.g. 2% on cards and 12% on a bottom bar. White text at 87%, 60% and 38% (disabled). Use lighter tones, because saturated colors vibrate on dark. Keep accents limited — [Google codelab](https://codelabs.developers.google.com/codelabs/design-material-darktheme)
- Material 3 replaced elevation overlays with tone-based surface roles not tied to elevation (search summary) — [Material blog, 2023](https://material.io/blog/tone-based-surface-color-m3), [Flutter migration](https://docs.flutter.dev/release/breaking-changes/new-color-scheme-roles)
- Material 3 dark tones: surface 6; containers 4, 10, 12, 17, 22; body text 90; secondary text 80; primary and error both 80; outline 60; outline-variant 30. Light: surface 98; containers 100, 96, 94, 92, 90; primary and error both 40; outline 50; outline-variant 80 — [Material Web tokens v0.192](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-color.scss)
- [CALC] In dark: surface to container 1.13:1; surface to highest container 1.50:1; outline 5.9:1; outline-variant 2.0:1; body text 14.4:1; primary 10.9:1. In light: outline 4.3:1; outline-variant 1.6:1 — tones from [Material Web tokens](https://raw.githubusercontent.com/material-components/material-web/main/tokens/versions/v0_192/_md-sys-color.scss)

**Apple [VENDOR]** — [HIG Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) (last logged change 6 August 2024)
- Contrast no lower than 4.5:1; strive for 7:1 with custom colors, especially small text
- Dark colors are not necessarily inversions of light ones: backgrounds dimmer, foregrounds brighter
- iOS/iPadOS use dimmer "base" and brighter "elevated" backgrounds. This is listed under iOS/iPadOS, not macOS
- Slightly darken images with white backgrounds so they do not glow
- Avoid an app-specific appearance setting; follow the system setting
- The page read contains no rule against pure black

**Atlassian [VENDOR]** — [Elevation](https://atlassian.design/foundations/elevation)
- Four levels: sunken, default, raised, overlay. Higher is lighter in dark mode, because shadows are hard to see
- Always pair raised and overlay surfaces with their matching shadow, in dark mode too
- Flat cards get a border. Do not use raised or overlay for grouping when a border or whitespace would do
- Recheck contrast on overlay surfaces in dark mode

**IBM Carbon [VENDOR]** — [Color](https://carbondesignsystem.com/elements/color/overview/)
- Dark: each layer is one step lighter. Gray 100 theme: #161616, then #262626 (Gray 90), Gray 80, Gray 70. Light: layers alternate white and #f4f4f4
- Hover = half step, selected = one step, active = two steps. Focus = usually a 2px border, white in dark themes
- Dark themes should not use components darker than the background, except in high-contrast moments
- [CALC] #161616 to #262626 is 1.20:1 — values from [Carbon](https://carbondesignsystem.com/elements/color/overview/)

**Radix Colors [VENDOR]**
- Steps: 1-2 app and subtle backgrounds; 3-5 normal, hover, selected fills; 6 subtle separators; 7 control borders; 8 stronger borders and focus rings; 9-10 solid fills; 11-12 text — [Radix scale](https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale)
- For a harmonious feel, pair the accent with the gray nearest in hue. Sand is the warm, yellow-hued gray — [Radix palette](https://www.radix-ui.com/colors/docs/palette-composition/composing-a-palette)
- Closest published reference for this app is Sand. Light: #fdfdfc, #f9f9f8, #f1f0ef; text #63635e, #21201c — [light.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts). Dark: #111110, #191918, #222221; text #b5b3ad, #eeeeec — [dark.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/dark.ts)
- [CALC] Sand on step 2: secondary text 5.7:1 light and 8.4:1 dark; primary text 15.1:1 dark. Step 7 border 1.5:1 light and 1.9:1 dark; step 8 is 1.8:1 and 2.8:1. Step 7-8 borders therefore miss 3:1; step 9 gives 3.2:1 and 3.4:1 — values from [light.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts), [dark.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/dark.ts)

### Inferences

Practical audit ranges, drawn from the systems above (heuristics, not standards):

| Item | Suggested check |
|---|---|
| Dark base | About #111 to #1a1a1a; a warm tint is fine; pure black is a style choice, not an error |
| Surface order | Strictly lighter from page to card to popover/modal |
| Adjacent surface step | About 1.1-1.3:1; below about 1.07:1, add a border |
| Number of levels | 3-4 (sunken, page, raised, overlay) |
| Dark body text | Off-white, about 14-15:1 |
| Dark secondary text | About 7-9:1 |
| Decorative divider | About 1.5-2:1 |
| Border that alone identifies an input | At least 3:1 (WCAG) |
| Dark accent text | Lighter and less saturated than the light-theme accent |

- A vendor component library's default borders do not guarantee 1.4.11 conformance.

### Gaps
- Material 3's color roles page did not render, so its prose on outlines was not verified; values come from Google's token file.
- "Pure white on black causes halation" is common advice, but no controlled study supporting a specific limit was found.

## 4. What does controlled research say about light versus dark?

### Takeaway
Light mode has a repeatable legibility advantage for people with normal vision, greatest at small text sizes. Evidence on eye comfort is mixed. Offering both is well supported; claiming dark mode reduces eye strain is not.

### Cited Findings
- [RESEARCH] Proofreading at 8, 10, 12 and 14pt: dark-on-light was better, and the advantage grew linearly as text got smaller. The authors say to avoid light-on-dark especially at small sizes — [Piepenbrock et al., 2014, Human Factors](https://doi.org/10.1177/0018720813515509)
- [RESEARCH] The light advantage held for both younger and older adults — [Piepenbrock et al., 2013, Ergonomics](https://doi.org/10.1080/00140139.2013.790485)
- [RESEARCH] Pupils were smaller and proofreading better in light mode, consistent with a brightness explanation — [Piepenbrock et al., 2014, Ergonomics](https://doi.org/10.1080/00140139.2014.948496)
- [RESEARCH] Glance reading: dark mode in a near-dark room was slowest. In bright light, polarity made little difference — [Dobres et al., 2017](https://doi.org/10.1016/j.apergo.2016.11.001)
- [RESEARCH] A 2019 study found small pupils helped only for very small stimuli near the acuity limit, which narrows the claim (search summary) — [Mathôt and Ivanov, PeerJ](https://peerj.com/articles/8220)
- [RESEARCH] 2025 crossover, 30 women aged 18-25, one hour per mode on a tablet at 100% brightness: visual fatigue did not differ (p = 0.305); dry-eye score was slightly lower in dark (22.7 vs 24.4, p = 0.048). The authors' conclusion that dark "may help" goes beyond the null fatigue result — [Sengsoon and Intaruk, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12027292/)
- A June 2025 review of 25 articles reports light better for readability and dark more comfortable in low light (search summary, review quality not assessed) — [TIDS review](https://doaj.org/article/449f4dd4e9e14e5584f777600e5320f0)
- NN/g recommends not defaulting general audiences to dark, but offering it. Some people with cloudy eye media read better in dark — [NN/g, February 2020](https://www.nngroup.com/articles/dark-mode/)
- One study linked light mode to choroid thinning, a myopia marker, but had seven participants — [NN/g summary](https://www.nngroup.com/articles/dark-mode/)

### Inferences
- In dark mode, small light text is the main risk. Avoid important text under about 12-13px and do not make small text both thin and dim. The pixel limit is a judgment.
- Most studies used pure black/white pairs and proofreading tasks, so they do not measure warm off-white versus warm near-black.
- No evidence here shows that a warm palette itself reduces eye strain; treat warmth as an aesthetic choice.

### Gaps
- No high-quality 2026 meta-analysis was found.
- No direct study of warm-tinted themes was found; this was not searched in depth.

## 5. How many accents, and how should a red-like accent coexist with danger?

### Takeaway
No research-backed number of accent hues was found. The strongest shared rule is one meaning per color. A terracotta accent close to the danger red is a real ambiguity risk, and wording, icon, placement and button style must carry the difference.

### Cited Findings

**Accent quantity and roles**
- "Avoid using the same color to mean different things," e.g. do not use the interactive color on noninteractive text [VENDOR] — [Apple HIG Color](https://developer.apple.com/design/human-interface-guidelines/color)
- Reserve color for elements that benefit from emphasis, such as status or primary actions, and do not color the background of multiple controls. Apple says this about Liquid Glass controls [VENDOR] — [Apple HIG Color](https://developer.apple.com/design/human-interface-guidelines/color)
- A brand accent works well in apps with mostly monochromatic content [VENDOR] — [Apple HIG Color](https://developer.apple.com/design/human-interface-guidelines/color)
- Atlassian separates roles: brand = primary actions; danger = danger or serious errors; selected = its own tokens, paired with another cue such as a checkmark or underline; focus color = only focus [VENDOR] — [Atlassian Color](https://atlassian.design/foundations/color)
- Numeric caps vary and are opinion (search summaries): about 2.5% per accent — [NYC Opportunity](https://nycopportunity.github.io/standard/color); no more than 5% — [Ohio State](https://bux.osu.edu/color/accent-colors); two emphasis colors — [Juice Analytics](https://www.juiceanalytics.com/design-principles/limit-colors/)

**Red accent versus danger**
- Salesforce: red is reserved for errors, since using it elsewhere "would reduce the impact of our error messages." Red on an "Accept" button would cause hesitation (stated rationale, no data) [VENDOR] — [Salesforce](https://www.salesforce.com/blog/picking-design-colors-slds/)
- Red Hat, a red brand: brand red only as an accent, and a separate red-orange for danger and errors [VENDOR] — [Red Hat color usage](https://ux.redhat.com/foundations/color/usage)
- Apple: primary buttons use the accent and destructive buttons use system red. Never give the primary role to a destructive action, because people sometimes choose the prominent button without reading [VENDOR] — [Apple HIG Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- NN/g says undo is better still than a confirmation dialog (search summary) — [NN/g](https://www.nngroup.com/articles/confirmation-dialog/)
- Hue cannot be relied on: error state by color alone fails 1.4.1 [STANDARD] — [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [CALC] Radix tomato (terracotta-like) and red solid fills, #e54d2e and #e5484d, have the same OKLCH lightness (0.63) and near-equal chroma, differ by about 10 degrees of hue, and contrast 1.01:1 — values from [light.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts)
- [CALC] White text on #e54d2e is 3.87:1, which fails AA for normal text. On a dark surface (#191918), #e54d2e as text is 4.55:1 but only Lc 35, while the lighter #ff977d is 8.4:1 and Lc 60 — values from [light.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts), [dark.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/dark.ts)
- [CALC] Radix light accent text #d13415 is 4.7:1 on the page but 3.27:1 against near-black text #21201c — values from [light.ts](https://raw.githubusercontent.com/radix-ui/colors/main/src/light.ts)

### Inferences

Audit rules for this app (synthesis, not a standard):
1. List every use of the accent and tag it: action, selection, focus, status, decoration or danger. Flag decoration, and flag any screen where it means more than two things.
2. Aim for one filled accent button per view.
3. Never use the accent fill for delete. Default to a neutral, text-labelled Delete; apply danger color at hover or in the confirmation step; offer undo where possible.
4. Do not show the accent and danger colors side by side as the only difference between two buttons.
5. Errors need an icon or text as well as color.
6. If a separate danger red is kept, make it differ clearly in lightness or treatment as well as hue. A 10-degree hue shift is not enough. If that is impractical, use one red family and separate meaning by label, icon and placement.
7. Tune the accent per theme: a darker fill for white text in light (at least 4.5:1), a lighter tint for accent text in dark.
8. A red focus ring on an errored field is ambiguous; a neutral high-contrast ring avoids it.
9. Overdue, high-priority and similar status marks also compete with a red accent; check them in the same inventory.

### Gaps
- No controlled experiment was found on a red-like brand accent being confused with destructive actions, or on red delete buttons and error rates. Guidance conflicts and rests on convention.
- No Nielsen Norman Group number for accent hues was found.
