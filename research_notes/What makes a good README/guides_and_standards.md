# README guides, standards and GitHub Markdown rules

All pages were read on 2026-12-26. "Library-only" marks advice that does not suit a personal, local-only web app. Text under Inferences is the researcher's judgment, not a source's.

## What do the main guides recommend for content and section order?

### Takeaway
The guides agree on a core: what it is, why it is useful, how to start, and where to learn more, running from broad to specific. They disagree on strict order, on which sections are mandatory, and on whether "too long" is a real fault.

### Cited Findings

**GitHub Docs**
- A README typically covers five things: what the project does, why it is useful, how users get started, where to get help, and who maintains and contributes. — [GitHub Docs, About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- GitHub recommends a README for every repository. — [GitHub Docs, Best practices for repositories](https://docs.github.com/en/repositories/creating-and-managing-repositories/best-practices-for-repositories)
- If there are several READMEs, GitHub shows the one in `.github` first, then root, then `docs`. — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)

**Open Source Guides (run by GitHub)**
- Four questions: What does this project do? Why is it useful? How do I get started? Where can I get more help? — [Starting an Open Source Project](https://opensource.guide/starting-a-project/)
- "If you don't want to accept contributions, or your project is not yet ready for production, write this information down." — [same](https://opensource.guide/starting-a-project/)
- If the goal is only to show off work, you may not want contributions and can say so in the README. — [same](https://opensource.guide/starting-a-project/)

**Make a README**
- Suggested sections, in order: Name, Description, Badges, Visuals, Installation, Usage, Support, Roadmap, Contributing, Authors and acknowledgment, License, Project status. The copyable template has only name/description, Installation, Usage, Contributing, License. — [Make a README](https://www.makeareadme.com/)
- The list is optional: "Every project is different, so consider which of these sections apply to yours." — [same](https://www.makeareadme.com/)
- A features list can go in the description; link anything readers may not know. — [same](https://www.makeareadme.com/)
- Commands to lint and run tests are worth documenting, and setup steps "could also be useful to your future self." — [same](https://www.makeareadme.com/)

**Standard Readme (library-only by its own statement)**
- "Standard Readme is designed for open source libraries." — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Fixed order: Title, Banner, Badges, Short Description, Long Description, Table of Contents, Security, Background, Install, Usage, Extra Sections, API, Maintainers, Thanks, Contributing, License. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Required: Title, Short Description, Install and Usage (except in documentation-only repositories), Contributing, License; also a table of contents at 100 lines or more. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- The short description must be under 120 characters, on its own line, and match both GitHub's description and the package manager's `description` field. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- The title must match the repository, folder and package names, or show the other name beside it in italics and parentheses; a mismatch must be explained in the long description. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- No broken links allowed. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)

**Art of README (written for Node modules)**
- Four jobs: tell them what it is with context, show what it looks like in action, show how to use it, tell any other relevant details. — [Art of README, archived copy](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- "Cognitive funneling": broadest and most pertinent details first, then specifics, with background and credits at the bottom. — [same](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- Its order is Name, One-liner, Usage, API, Installation, License. Library-only: it assumes a reader comparing modules. — [same](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- The README should let people judge the project objectively, not "sell" it. — [same](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)

**Google**
- A README is "a short summary of the contents of a directory." Package-level READMEs should include or point to: what it is and what it's for, points of contact, status, how to use it, and links to documentation. — [Google READMEs guide](https://google.github.io/styleguide/docguide/READMEs.html)
- It should orient a new user, say which files to look at first, and point to more detailed guides. — [Google documentation best practices](https://google.github.io/styleguide/docguide/best_practices.html)
- General Markdown layout: one H1 title, a 1–3 sentence introduction for a complete newcomer, table of contents, H2 topics, then "See also" links. — [Google Markdown style guide](https://google.github.io/styleguide/docguide/style.html)
- Give every heading, including sub-sections, a unique and fully descriptive name, because anchors are built from headings. — [same](https://google.github.io/styleguide/docguide/style.html)

**Write the Docs**
- Know which audience you are writing for: users, who "don't care how it works", or developers, who want to contribute. — [Beginner's guide](https://www.writethedocs.org/guide/writing/beginners-guide-to-docs/)
- State what problem it solves, show a small example, link to code and issue tracker, and cover support, contributing, installation and license. Its template order is description with example, Features, Installation, Contribute, Support, License. — [same](https://www.writethedocs.org/guide/writing/beginners-guide-to-docs/)
- Do not lean on FAQs; they go stale and collect unrelated content. — [same](https://www.writethedocs.org/guide/writing/beginners-guide-to-docs/)

**Where they agree and disagree**

| Topic | Positions |
|---|---|
| Opening | All the README guides put what the project is first; most also want why |
| Install vs usage | Install first: Standard Readme, Make a README. Usage or example first: Art of README, Write the Docs template |
| Fixed order | Required by Standard Readme. Optional in Make a README. Art of README wants predictability but not one format |
| Contributing | Required by Standard Readme; the Open Source Guides accept a note that contributions are not wanted |
| License position | Last: Standard Readme. Possibly higher, and at the very top if non-permissive: Art of README |

(Each cell summarizes the sources cited above.)

### Inferences
- For this app, "usage" is best shown by a screenshot and a feature list, not a code sample. API, import examples, npm keywords, package-name matching and version badges are library-only.
- A sensible order: name, one-line description, screenshot, features, install, updating and data safety, development, status/license.
- Users and developers are separate audiences, so the install path should come before project layout and internals.
- The 120-character one-liner is still useful for an app because it can be reused as GitHub's repository description. The current opening line is 178 characters, but its first sentence alone is 97 and would fit.
- Contact and maintainer sections add little to a one-person repository; GitHub already shows the owner.

### Gaps
- None of these guides addresses an installed web app or a local-only personal project directly.
- Art of README's live repository returned 404 on the access date, under both the `hackergrrl` and `noffle` accounts. The notes use a Wayback Machine capture from January 2026, which shows the repository was archived in August 2022. Do not link the live URL.

## What do they say about splitting docs, length, a table of contents, licenses and status?

### Takeaway
Every guide that discusses length supports moving detail to separate pages. They differ on how hard to cut. A README under 100 lines does not need a hand-written table of contents.

### Cited Findings

**Splitting and length**
- GitHub: "A README should only contain information necessary for developers to get started using and contributing to your project. Longer documentation is best suited for wikis." — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- Art of README: "The ideal README is as short as it can be without being any shorter. Detailed documentation is good -- make separate pages for it!" — [archived copy](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- Make a README leans the other way: "too long is better than too short"; if it is too long, use another form of documentation "rather than cutting out information." — [Make a README](https://www.makeareadme.com/)
- Google: "A small set of fresh and accurate docs is better than a large assembly." Cut anything unnecessary, outdated or redundant, and change docs in the same change as the code. — [best practices](https://google.github.io/styleguide/docguide/best_practices.html)
- Google puts getting started, running tests, debugging and releasing in the `docs` directory, while the README orients and points there. — [same](https://google.github.io/styleguide/docguide/best_practices.html)
- Google: at a minimum, a README should link to the user- or team-facing documentation. — [READMEs guide](https://google.github.io/styleguide/docguide/READMEs.html)
- Standard Readme quotes perlmodstyle: someone slightly familiar should be able to refresh their memory "without hitting 'page down'." — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Contribution rules can move to `CONTRIBUTING.md`; GitHub links it when someone opens an issue or pull request. — [Make a README](https://www.makeareadme.com/); [Open Source Guides](https://opensource.guide/starting-a-project/)

**Diátaxis**
- Four kinds of documentation, each written differently: tutorials (learning), how-to guides (a goal), reference (facts), explanation (why). Blurring them causes many documentation problems. — [Start here](https://diataxis.fr/start-here/)
- Keep explanation minimal inside practical material and link to the longer version (said of tutorials). — [same](https://diataxis.fr/start-here/)
- Do not create empty sections for the four types; improve in small steps and let structure emerge. — [How to use Diátaxis](https://diataxis.fr/how-to-use-diataxis/)

**Table of contents**
- Standard Readme: required, but optional under 100 lines; when present it must link to every level-two heading. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Google: use one unless all content fits above the fold on a laptop, placed after the introduction. The `[TOC]` directive only works on hosts that support it, such as Gitiles. — [Markdown style guide](https://google.github.io/styleguide/docguide/style.html)
- GitHub generates one automatically from headings, under the "Outline" menu icon. — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)

**License**
- You are under no obligation to choose a license. Without one, default copyright applies: nobody may reproduce, distribute or make derivative works. In a public repository, GitHub's terms still let other users view and fork it. — [Licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
- GitHub's best practice is to include the license file itself, usually `LICENSE.txt` or `LICENSE.md` in the root. Some READMEs also carry a one-line note. — [same](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
- Open Source Guides: a license is a must when launching an open source project. — [Starting a project](https://opensource.guide/starting-a-project/)
- Standard Readme: License is required, last, with the SPDX name and owner; use `UNLICENSED` if there is none. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- npm: `"license": "UNLICENSED"` means you grant no rights to use a private or unpublished package; `"private": true` makes npm refuse to publish it. — [npm package.json docs](https://docs.npmjs.com/cli/v11/configuring-npm/package-json)

**Project status**
- Make a README: if development has slowed or stopped, say so at the top. — [Make a README](https://www.makeareadme.com/)
- Google: state whether the package is deprecated or not for general release. — [READMEs guide](https://google.github.io/styleguide/docguide/READMEs.html)
- Open Source Guides: say if it is not ready for production or not accepting contributions. — [Starting a project](https://opensource.guide/starting-a-project/)

### Inferences
- The existing split, a short README plus `docs/guide.md`, already matches this advice. A relative-linked `docs/` file is a better fit than the wiki GitHub suggests, since it is versioned with the code.
- The README was 75 lines when checked, so a manual table of contents is unnecessary. The outline covers it.
- The strongest candidates to move out are the project layout tree and "Good to know" internals, for example to `docs/development.md`. They are reference and explanation for developers. The guides support the move but do not demand it; Google does want a README to say which files to look at first, so keep one or two lines.
- Whether to add a license is the owner's decision. `package.json` has `"private": true` and no `license` field, and the README does not mention a license. A single line stating the choice would settle it. Do not write "MIT" or "open source" unless the owner chooses that.
- One status line such as "a personal project; not looking for contributions" would cover status and contributing together, but only if the owner agrees that it is true.

### Gaps
- No guide gives an evidence-based ideal length. The 100-line figure is only Standard Readme's table-of-contents threshold.
- Diátaxis's start and how-to-use pages do not mention READMEs; applying it here is an inference.

## Which GitHub Markdown features help, and what are their rules and limits?

### Takeaway
Alerts, `<picture>`, relative links, alt text, the outline and `<details>` are all documented and supported now. The rule most likely to be broken is GitHub's advice to use only one or two alerts.

### Cited Findings

**Alerts**
- Five types: `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`, written as `> [!NOTE]` followed by `>` lines. — [Basic writing and formatting syntax](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts)
- Use only when "crucial for user success", limit to one or two per article, avoid placing them consecutively, and they "cannot be nested within other elements." — [same](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts)
- Meanings: IMPORTANT is key information needed to achieve a goal; WARNING is urgent information to avoid problems; CAUTION is about risks or negative outcomes of an action. — [same](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts)

**Light and dark images**
- `<picture>` is supported. — [Basic syntax, Picture element](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#the-picture-element)
- GitHub's documented pattern, where the `<img>` is the fallback and carries the alt text — [Quickstart for writing on GitHub](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/quickstart-for-writing-on-github):

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="YOUR-DARKMODE-IMAGE">
  <source media="(prefers-color-scheme: light)" srcset="YOUR-LIGHTMODE-IMAGE">
  <img alt="YOUR-ALT-TEXT" src="YOUR-DEFAULT-IMAGE">
</picture>
```

- Generally available since August 15, 2022; the changelog example uses only a dark `<source>` plus the `<img>`. — [GitHub Changelog](https://github.blog/changelog/2022-08-15-specify-theme-context-for-images-in-markdown-ga/)

**Relative links and images**
- GitHub recommends relative links for files in the repository. They follow the current branch and work in clones; absolute links may not. — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- A leading `/` means the repository root; `./` and `../` work; link text must be on a single line. — [same](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- Use relative links for images in the repository too. — [Basic syntax, Images](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#images)

**Alt text**
- GitHub: alt text is "a short text equivalent of the information in the image." — [Basic syntax, Images](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#images)
- Google: at most 155 characters, a full sentence or noun phrase, punctuated, no "Image of", and empty alt for decorative images. Put longer descriptions in the text. — [Google developer style, Images](https://developers.google.com/style/images)

**Outline and anchors**
- The outline is built from section headings in any rendered Markdown file. Custom `<a name>` anchors do not appear in it. — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes); [Basic syntax, Custom anchors](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#custom-anchors)
- Heading anchors: lower-cased, spaces become hyphens, other punctuation removed, markup stripped, duplicates get `-1`, `-2` and so on. Renaming a heading therefore changes its link. — [Basic syntax, Section links](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#section-links)

**Collapsible sections**
- `<details>` with a `<summary>` label; it can hold headings, text, images and code; add `open` to show it expanded. GitHub suggests it for detail that is not relevant to every reader. — [Collapsed sections](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections)

**Size limits**
- README content beyond 500 KiB is truncated. — [About READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)
- Recommended maximum for a single file in Git is 1 MB, enforced at 100 MB. — [Repository limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits)

**Images and badges in the guides**
- Make a README: screenshots or video can be a good idea, "depending on what you are making." — [Make a README](https://www.makeareadme.com/)
- Standard Readme: a banner must be a local image in the repository and come directly after the title. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Art of README: images hosted elsewhere may vanish, so keep anything essential in the repository. — [archived copy](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- Google: do not use images for code, text or terminal output. — [Images](https://developers.google.com/style/images)
- Badges are optional in Standard Readme and mentioned neutrally by Make a README. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md); [Make a README](https://www.makeareadme.com/)
- Art of README is skeptical: be judicious, they add visual noise, and ask "what real value is this badge providing to the typical viewer?" — [archived copy](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)

### Inferences
- A light and dark board screenshot in `<picture>` suits an app that has both themes. It is optional: two images must be kept current instead of one.
- Badges have nothing useful to say here: no published package, no version or download count. Skip them unless there is CI worth showing.
- One alert, for data being erased with Chrome's site data, is a proper use and within the limit. `WARNING` or `CAUTION` arguably fits data loss better than `IMPORTANT`, going by GitHub's definitions.
- Use `<details>` only for optional developer detail. Do not hide install steps or the data warning in it.
- If a guide heading is renamed, check links such as `docs/guide.md#backups`.

### Gaps
- GitHub's docs do not say whether the older `#gh-dark-mode-only` image suffix still works. The current docs show only `<picture>`, so use that.
- GitHub's docs do not say whether relative paths work inside `<picture>`'s `srcset`. The documented examples use full URLs. Check on GitHub after pushing.
- No documented maximum number of images or image size specific to READMEs was found.

## What do guides say about install steps and prerequisites?

### Takeaway
State requirements up front, give specific copyable steps for the ordinary case, say what each command does and what the reader should see, and link out for caveats.

### Cited Findings
- Make a README: assume the reader may be a novice. Specific steps remove ambiguity. Add a Requirements subsection if it needs a particular language version, operating system or manually installed dependency. — [Make a README](https://www.makeareadme.com/)
- Make a README: show expected output where you can. — [same](https://www.makeareadme.com/)
- Write the Docs: "Keep your install instructions to a couple of lines for the basic case. Link to a page with more information and any caveats." — [Beginner's guide](https://www.writethedocs.org/guide/writing/beginners-guide-to-docs/)
- Standard Readme: Install needs a code block. A Dependencies subsection is required for unusual or manually installed dependencies. It suggests linking to prerequisite sites, noting system-specific information, and adding an Updating section where there are multiple versions. — [spec](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)
- Art of README: show the install command even when it is an ordinary `npm install`, since some readers are new to Node. — [archived copy](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)
- Google, on procedures — [Google developer style, Procedures](https://developers.google.com/style/procedures):
  - Use numbered steps, generally one action per step, in the order the reader follows them.
  - Start each step with an imperative verb. State the goal and the location before the action, and the result after it.
  - Mark optional steps with "Optional:" at the start.
  - Avoid introducing code with "run the following command"; say what the command does.
  - A procedure with one step can be a plain sentence.

### Inferences
- The install flow mixes terminal commands with browser clicks (install, build and open, click the install icon, stop the server, open from Spotlight). By Google's rules that is a numbered list, not the current paragraph after one code block.
- Prerequisites (Node 20 or later, Chrome) already come first; linking each to its download page follows Standard Readme's suggestion.
- A `git clone` and `cd` step is missing from the current install block. No guide read here requires it by name, but it follows from writing for novices.
- The existing "To update it" paragraph is worth keeping; it plays the part of Standard Readme's Updating section.
- Advice about package managers, publishing and import examples is library-only.

### Gaps
- No guide covers installing a site as a Chrome app. Chrome's own help pages were outside this assignment and were not checked, so the wording about the install icon needs checking in Chrome.
- The commands were not run and the Node version requirement was not verified.
