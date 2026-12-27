# Readers of a personal project's README, and how comparable apps build theirs

Evidence labels: **[Study]** = published research; **[First-hand]** = one person describing their own practice; **[Opinion]** = advice without data; **[Observed]** = read directly from the raw README on 2026-12-26.

## What do hiring managers, recruiters and engineers say about reading GitHub projects and READMEs? How reliable is it?

### Takeaway
Whether anyone opens a candidate's repo varies by person, and no reliable percentage was found. Those who do look favour cues that are quick to check. Nothing found measures the effect of a README itself on hiring.

### Cited Findings

**Research**
- [Study] Marlow & Dabbish (CSCW 2013) interviewed 13 GitHub users: 7 on the employer side and 6 job seekers. The employers had all asked candidates for GitHub links or actively searched GitHub, so they were already inclined to look. — [Marlow & Dabbish PDF](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)
- [Study] Employers "favored cues that took less effort to access and verify", such as owned versus forked repos. — [same](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)
- [Study] For many of these employers, personal projects signalled love of programming and willingness to learn. One employer said owned projects gave "a better sense of his long-term design skills". — [same](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)
- [Study] Employers did not trust watcher/follower counts as a quality signal. — [same](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)
- [Study] Telling whether something is a "side project" may need follow-up with the author, "depending on how the repository is described in its textual summary". This is the nearest it comes to READMEs: a text search of the PDF finds zero uses of the word "README". — [same](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)

**First-hand accounts (one 2017 Hacker News thread; quotes checked against the HN API)**
- Against: funkaster, a hiring manager: "if I see a github link in a CV, there's little chance I will visit it", for lack of time. They would be "more than happy to look at a portfolio showing products built by them". — [HN 14881735](https://news.ycombinator.com/item?id=14881735)
- For: deadsy, "an engineer hiring engineers": given a URL, "I'm going to take a look". — [HN 14881458](https://news.ycombinator.com/item?id=14881458)
- For: tschellenbach: "as an interviewer I will definitely read your code on Github"; even a 1-star repo shows code quality and style. — [HN 14882095](https://news.ycombinator.com/item?id=14882095)
- For, low volume: GordonS hires "maybe 3-4 devs each year and would definitely spend time looking". — [HN 14882008](https://news.ycombinator.com/item?id=14882008)
- Hard to parse: mnutt often sees unchanged forks and scaffolding; "There might be something there but it's really hard to dig through and find". — [HN 14882165](https://news.ycombinator.com/item?id=14882165)
- Reviewer advice from ashark (does not say they hire): "Tell me how to run it locally" and "where the code's entry point is". They dislike not knowing which files the author wrote versus boilerplate, and say a small to-do app in a large framework earns few points. — [HN 14881315](https://news.ycombinator.com/item?id=14881315)

**Weak or commercial sources (do not use as evidence)**
- Underdog.io (sells recruiting services) says "15 to 20%" of reviewed profiles hold substantive code, credited only to unnamed "analyses". — [Underdog.io](https://underdog.io/blog/why-github-wont-help-you-with-hiring)
- SlateGit's claims about what recruiters notice cite no data, and the company sells README rewriting. — [SlateGit](https://slategit.com/blog/recruiters-can-tell-your-github-readme-is-ai-generated)

### Inferences
- Write for a skimmer: what it is, a picture, and why it exists before any setup. The low-effort-cue finding supports this indirectly; it was not tested on READMEs.
- funkaster's preference for products over source suggests a screenshot may reach readers who will never open the code.
- A to-do/Pomodoro app is a familiar genre, so what is specific (the combination, local-only storage, design decisions, tests) matters more than the category.
- Naming the entry point and code layout in a line or two answers ashark's request cheaply.

### Gaps
- No representative survey of how often recruiters or managers open repos or READMEs was found. Search surfaced small Blind polls and vendor posts only; these were not opened.
- No evidence was found separating recruiters from engineering managers.
- The study is from 2013 and the thread from 2017; both predate AI-written READMEs.

## What does a maintainer returning after months need?

### Takeaway
Accounts agree on four things: why the project exists, how to run/test/deploy it, why key decisions were made, and what was next. This is consistent practitioner opinion, not measured evidence.

### Cited Findings
- [Opinion] Eric Matthes (2023) recommends a one-paragraph README on the project's specific purpose, plus notes on new-machine setup, adding features and running tests. He puts unfinished work in issues ("Current Tasks", "Start here"), not the README. — [Mostly Python](https://mostlypython.substack.com/p/resuming-work-on-a-stale-project)
- [First-hand] In a DEV thread, Gerard Klijs keeps at least a minimal README on how to run, test and deploy; Antonio Radovcic keeps current todos and build instructions there. — [DEV thread](https://dev.to/chrisvasqm/how-do-you-get-back-into-a-side-project-after-months-4pkl/comments)
- [First-hand] Frederik Held asks "which questions will my future self ask?"; dave medlock records what failed and why, plus a "what's next?" note. — [same](https://dev.to/chrisvasqm/how-do-you-get-back-into-a-side-project-after-months-4pkl/comments)
- [Observed] Super Productivity's README faults auto-generated docs because they describe "what code does, not why decisions or tradeoffs were made" and "always lag behind the code". — [Super Productivity](https://github.com/super-productivity/super-productivity#readme)

### Inferences
- For this app the likely forgotten facts are: dev/build/test commands, how the Chrome-app install and launch script work, where data is stored, how to back up and restore, and where each feature lives.
- Data location and backup deserve a visible place because the app is local-only. Memos does this in one line (see below).
- Sources split on todos in the README. Issues or a separate file avoid stale text on the front page.

### Gaps
- No study of returning solo maintainers was found.

## How are the READMEs of comparable end-user apps built?

### Takeaway
The shared core is a one-line description, an early visual, features, install, a short development section and links out. Pomotroid is the closest model for this project. Most of the rest (badge rows, sponsors, community links, store buttons) serves scale this app does not have.

### Cited Findings

All [Observed]. Lines/words are raw-file counts, including HTML and links; stars are from the GitHub API on the same date. Image contents were judged from alt text and filenames, not viewed.

| App (stars) | Lines / words | First screen | Section order | Install | Detailed docs |
|---|---|---|---|---|---|
| [Pomotroid](https://github.com/Splode/pomotroid#readme) (5.7k) | 144 / 834 | Title image, app screenshot, one-line tagline, contents list. No badges | Overview, Features, Statistics, Themes, Install, Custom Themes, WebSocket API, Development, License | Releases link, OS notes, one Homebrew command; warns the app is unsigned | THEMES.md, CONTRIBUTING.md |
| [Pomatez](https://github.com/zidoro/pomatez#readme) (4.9k) | 112 / 741 | Logo, slogan, section links, 4 badges, app preview | Features (18 bullets), Installation, Contributing & Dev Setup, License | Releases link, Snap, Homebrew | CONTRIBUTING.md |
| [flatnotes](https://github.com/dullage/flatnotes#readme) (3.3k) | 123 / 523 | Logo, 1 badge, one-sentence description, demo-site link. No screenshot | Contents, Design Principle, Features, Getting Started, Roadmap, Contributing, Sponsorship, Thanks | Hosted button, then docker run / compose | Wiki |
| [Memos](https://github.com/usememos/memos#readme) (65k) | 83 / 523 | Sponsor line, logo, tagline, 2-sentence description, 4 links, 2 badges, light/dark screenshot | About, Quick start, Upgrading, Around Memos, Sponsors, Help and contributing, Star History, License | One docker command, URL to open, what to back up | Docs site |
| [Actual Budget](https://github.com/actualbudget/actual#readme) (31k) | 83 / 450 | One demo image, then "Getting Started" with the description | Getting Started, Key Links, Installation, Ready to Start Budgeting?, Documentation, Contributing, Sponsors | Four options, each linking out | Docs site |
| [Homepage](https://github.com/gethomepage/homepage#readme) (34k) | 181 / 879 | Banner, description, screenshot, 6 badges | Features, Getting Started, Configuration, Development, Documentation, Support | Docker compose, docker run, from source | Docs site |
| [Excalidraw](https://github.com/excalidraw/excalidraw#readme) (138k) | 165 / 1,044 | Light/dark banner, 5 links, 6 badges, description | Features, Excalidraw.com, Quick start, Excalidraw+, CLI, Documentation, Contributing, Integrations, Who's integrating, Sponsors | npm package for embedders; app use is a link | Docs site |
| [Super Productivity](https://github.com/super-productivity/super-productivity#readme) (25k) | 265 / 1,579 | Banner, one-line description, web/download links, badges, trust line, workflow GIF | How it works, Downloads & Install, Features, How it compares, Documentation, Community, docs policy | Store buttons plus a docs link | Docs site |
| [Logseq](https://github.com/logseq/logseq#readme) (46k) | 233 / 1,537 | Logo, tagline, 4 links, download button, 8 badges, contents list; demo GIF arrives later under "Why Logseq?" | Database Version, Why, How can I use it, Learn more, Support, Feature requests, Plugin API, Contributing, Inspiration, Thanks, Sponsors | Releases link, 3 steps, Linux script | Docs site |

**Wording and patterns worth copying**
- Pomotroid's tagline: "Simple and visually-pleasing Pomodoro timer." Its stack is one sentence: "Built with Tauri 2, Rust, and Svelte 5." — [Pomotroid](https://github.com/Splode/pomotroid#readme)
- Pomotroid places later screenshots beside the feature they show (Statistics, Themes). Development is three commands plus a CONTRIBUTING link. — [Pomotroid](https://github.com/Splode/pomotroid#readme)
- Super Productivity explains use as a four-step day (capture, plan, focus, finish) before its feature list, and states scope: "Built for one person's focused work, not team management. Your data stays on your device unless you choose to sync it." — [Super Productivity](https://github.com/super-productivity/super-productivity#readme)
- Its trust line: "No account · No tracking · Works offline". — [same](https://github.com/super-productivity/super-productivity#readme)
- Memos ends install with the result and the data: "Open http://localhost:5230 … Everything Memos keeps is in `~/.memos`, so back up that one folder." — [Memos](https://github.com/usememos/memos#readme)
- flatnotes gives its reasoning before features in "Design Principle", and says it is deliberately "limiting new features". — [flatnotes](https://github.com/dullage/flatnotes#readme)
- Memos and Excalidraw serve separate light and dark images with `<picture>`. — [Memos](https://github.com/usememos/memos#readme), [Excalidraw](https://github.com/excalidraw/excalidraw#readme)
- The awesome-readme list most often praises a clear description, screenshots/GIFs, simple install steps, a table of contents and badges. It is curated taste, not evidence. — [awesome-readme](https://github.com/matiassingers/awesome-readme)

### Inferences
- **Shared by nearly all nine:** plain description near the top, a features or "about" list, install before development, long material linked out. Seven of nine show an apparent product image or GIF; flatnotes offers a live demo instead, and Excalidraw's banner contents were not checked.
- **Only makes sense at their size:** sponsors, star history, community badges, store buttons, contributor walls, translation programmes, multiple deployment routes, separate docs sites.
- **Length:** the three smaller apps run 523 to 834 words. A personal app can reasonably aim at or below that; this is a judgement, not a tested threshold.
- **Suggested order for this app:** name and one-line description; screenshot; why it exists; features by area (4 short items); install and open as a Chrome app; data and backup; development commands and code layout; link to docs. A contents list is probably unnecessary at this length.
- With no hosted demo, screenshots carry the whole burden of showing the app. Use sample data, not real notes or tasks.

### Gaps
- All nine have thousands of stars. No admired README from a truly single-user app was examined, so scaling down is inference.
- Star counts reflect the product, not README quality.

## What common mistakes appear in personal project READMEs?

### Takeaway
The best-supported gap is the missing "why": only about a quarter of sampled READMEs had it. The other complaints are recurring opinion.

### Cited Findings
- [Study] Prana et al. hand-labelled 393 GitHub READMEs. Share containing each type: What 97.0%, How 88.5%, References 60.8%, Who 52.9%, Contribution 27.8%, **Why 25.7%**, **When/status 21.4%**. The authors suggest adding purpose and status can help a repo stand out. — [Prana et al.](https://arxiv.org/html/1802.06997)
- [Study] Caveat: the sample excluded software READMEs under 2 KB and non-English ones, and was not limited to personal projects. — [same](https://arxiv.org/html/1802.06997)
- [Study] In the same paper, 12 of 20 professionals preferred READMEs with section labels, 6 were neutral and 2 preferred none. — [same](https://arxiv.org/html/1802.06997)
- **Generic template text:** Vite's React + TypeScript starter ships a README titled "React + TypeScript + Vite" about plugins, the React Compiler and lint configuration. Left in place, it says nothing about the app. — [create-vite template](https://github.com/vitejs/vite/blob/main/packages/create-vite/template-react-ts/README.md)
- **AI-sounding copy** [Opinion, commercial]: listed signs are emoji on every heading, "fast, scalable, user-friendly" bullets, unexplained badge rows, install steps that fit any project, a Contributing section on a solo project, and no tradeoffs. Its useful test: would the text still fit if you swapped the project name? — [SlateGit](https://slategit.com/blog/recruiters-can-tell-your-github-readme-is-ai-generated)
- **Emoji as a tell is not proof:** Logseq puts emoji on most headings and Super Productivity on many. — [Logseq](https://github.com/logseq/logseq#readme), [Super Productivity](https://github.com/super-productivity/super-productivity#readme)
- **Feature walls** [Observed]: Pomatez lists 18 features at one level, from the task list to "Toggle native titlebar", many phrased "once enabled, …". — [Pomatez](https://github.com/zidoro/pomatez#readme)
- **Badges** [Opinion]: thoughtbot encourages them but warns they "reflect on your project", and a failing build can put people off. — [thoughtbot](https://thoughtbot.com/blog/how-to-write-a-great-readme)

### Inferences
- For a local-only solo app, most badges have nothing to report; zero is a sound default, as Pomotroid shows.
- Group features by the four areas and describe behaviour specific to this app, not adjectives.
- State limits plainly (one browser profile, no sync, if true). It is honest and also answers the "no tradeoffs" complaint.
- The "why" must come from the owner. A drafted motive would be invented, so confirm it with them.

### Gaps
- No study measuring the effect of missing screenshots, badge count or AI-style prose on readers was found.
- Search surfaced several DEV posts calling screenshots and "why I built this" essential; they were seen only as search summaries, so they are not cited as findings.
