# Keep the README, fix its setup

**Study Desk's README already has the right shape, so it needs corrections and a few additions, not a rewrite.** A good README says what the project is, shows it, gets a newcomer running with steps that work, and links out for detail. This one does most of that in 75 lines. Its most serious problem is accuracy: it asks for "Node 20 or later", but the code needs a newer version. It also skips the step that downloads the project, and parts of the install only work as described on a Mac. The clearest content gap is why the app exists, which only the owner can write. The research supports these priorities but doesn't prove them: no study found tested whether a better README helps people understand or install a project.

Statements about this project come from reading its files on December 26, 2026. I didn't run the commands or test the install in Chrome.

## Studies back clear setup, not longer pages

**Most substantial READMEs cover what and how, but few cover why.** In a hand-coded sample of 393, 97% said what the project was and 88.5% how to use it. Only 25.7% said why it existed, and 21.4% gave its status ([Prana et al.](https://arxiv.org/pdf/1802.06997)). That shows what is common, not what works. In a 10-language study, "why" and status had no significant link to popularity ([Venigalla and Chimalakonda](https://arxiv.org/pdf/2206.10772)). The case for adding them is usefulness to readers.

**Setup problems have the most direct evidence.** In 24 observed installation sessions, novices were held up by unclear or broken instructions, version confusion, and no sign of whether the install had worked ([Salerno et al.](https://arxiv.org/pdf/2404.14637)). They were students using larger tools, but the same three problems can happen here.

**Outdated details are common and last for years.** Among the 1,000 most popular GitHub projects, 28.9% had documentation naming code that no longer existed ([Tan et al.](https://arxiv.org/pdf/2212.01479)). Every version number, path and file list in a README is one more thing to keep true.

**Length is a poor target.** Popular READMEs are longer, but length mattered little once project traits were taken into account ([Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)). On general websites, people spend 57% of viewing time on the first screen ([NN/g](https://www.nngroup.com/articles/scrolling-and-attention/)), so the opening matters more than the total.

## Guides agree on the core, not the order

This section is expert advice, not measured evidence. GitHub says a README typically covers what the project does, why it is useful, how to start, where to get help, and who maintains it ([GitHub Docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)). The guides differ on whether install or usage comes first, and no study found tested section order.

| Topic | What the sources say | What it means here |
|---|---|---|
| Order | Broad to specific ([Art of README](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)) | Keep the current order; add the "why" after the opening |
| Length | As short as it can be, with detail on separate pages ([same](https://web.archive.org/web/20260117021147/https://github.com/hackergrrl/art-of-readme)); too long beats too short ([Make a README](https://www.makeareadme.com/)) | At about 730 words, it is in the range of three smaller comparable apps (523 to 834). Don't let it grow much |
| Contents list | Optional under 100 lines ([Standard Readme](https://github.com/RichardLitt/standard-readme/blob/main/spec.md)); GitHub makes an outline itself | Skip it |
| Screenshots | Studies disagree on still images and found almost no link for GIFs ([Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf), [Venigalla and Chimalakonda](https://arxiv.org/pdf/2206.10772)) | Keep the board image, because there is no live demo. Skip GIFs |
| Badges | Those backed by a real check are the more reliable signals ([Trockman et al.](https://www.cs.cmu.edu/~ckaestne/pdf/icse18badges.pdf)) | Use none: there is no published package or automated check to report |
| Install steps | Numbered, with one action each and the result after it ([Google](https://developers.google.com/style/procedures)) | Turn the install paragraph into steps |
| Alerts | One or two at most, only when crucial ([GitHub Docs](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts)) | Keep the single data-loss alert |

[Pomotroid](https://github.com/Splode/pomotroid#readme), a Pomodoro app, is the closest model: a screenshot and one-line description, no badges, a one-sentence stack and a short development section. It has thousands of stars, so scaling its approach down is my judgment.

## Three readers need different things

**Visitors** want to know what the app is and whether they can use it. The opening, screenshot and feature list handle this well. The missing pieces are a download step and which systems the instructions fit.

**Recruiters and engineers** vary, and no reliable figure shows how many open a repository. In interviews with seven people on the employer side, they favored signs that were quick to check, and many read personal projects as a sign of interest and willingness to learn ([Marlow and Dabbish](https://www.cs.cmu.edu/~xia/resources/Documents/Marlow-cscw13.pdf)). That study is from 2013 and never mentions READMEs. In a 2017 thread, one hiring manager said they rarely open GitHub links but would look at [finished products](https://news.ycombinator.com/item?id=14881735). Another commenter wanted to know [how to run the project and where the code starts](https://news.ycombinator.com/item?id=14881315). My reading is that the picture, the "why" and a few real design decisions will do more than a longer feature list.

**The future maintainer** needs the purpose, the commands and the reasons behind decisions. That is consistent [practitioner opinion](https://mostlypython.substack.com/p/resuming-work-on-a-stale-project), not research. "Good to know" already does this job by explaining the old `productivity` names, storage and timing, so it should stay.

## Four statements don't match the project

**The Node version is wrong.** `vite.config.ts` imports `globSync` from Node's file module, which the installed type definitions date to Node 22.0. The build tools need 22.12 or later within version 22, and the test tools need 22.13. Versions 23 and 25 fall outside what the test runner supports. "Node 22.13 or later in version 22, or Node 24 or 26" fits everything installed today.

**The install is partly Mac-only.** `scripts/openApp.js` opens Chrome only on macOS; elsewhere it just prints the address. Spotlight and the Dock are Mac features too.

**The storage note leaves something out.** It says every save except images goes through `StorageAdapter`. The chosen backup folder is also kept separately, in IndexedDB.

**The layout tree overstates one folder.** It gives `todo/` the "same layout" as the others, but that folder has no `services/`.

There is also a publishing risk. **`docs/` isn't in Git yet**, so pushing the README without it would break the screenshot and every guide link.

## Make these changes in this order

**Do first: errors and blockers**

1. **Correct the Node version**, and link Node and Chrome to their download pages.
2. **Add the download step and number the install.** Suggested text, with the code indented under step 1:

   > 1. Download the project and start it:
   >    `git clone https://github.com/hoganngu756/productivity.git`
   >    `cd productivity`
   >    `npm install`
   >    `npm run app`
   > 2. Chrome opens Study Desk at `http://localhost:4827`. On Windows or Linux, open that address in Chrome yourself.
   > 3. Click the install icon at the right of the address bar. Study Desk opens in its own window.
   > 4. Press Ctrl+C in the terminal. The installed app doesn't need it.
   > 5. From then on, open **Study Desk** like any other app, for example from Spotlight or the Dock on a Mac.

   Check steps 2 to 5 in Chrome first. The Windows and Linux wording comes from the script, not a test.
3. **Commit `docs/` together with the README**, then check the image and links on GitHub.
4. **Correct the storage note and the `todo/` line.**

**Do next: missing content**

5. **Add one or two sentences on why it exists**, right after the opening. *Owner decides: the reason has to be theirs, so don't draft a motive.*
6. **Add a short status line**, such as "A personal project; I'm not looking for contributions." *Owner decides whether that is true.*
7. **State the license.** The repository is public and has none, so others can view and fork it on GitHub but not otherwise reuse it ([GitHub Docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)). *Owner decides: add a license file, or say that no reuse is granted.*

**Then: polish**

8. **Shorten the project layout.** Name `src/main.tsx` as the starting point, keep one line per top-level folder, and describe the shared feature layout once. Keep it in the README, because `docs/guide.md` is written for people using the app.
9. **Change the alert from `IMPORTANT` to `WARNING`**, GitHub's label for urgent information that helps avoid problems.
10. **Optional: add one screenshot of LeetCode or Notes** beside its feature. The board image shows only the to-do part. Use sample data.
11. **Fill in GitHub's empty description** with the README's first sentence. *Owner decides, since it is a setting on GitHub.*
12. **Consider renaming the repository to `study-desk`.** If it stays `productivity`, say so beside the clone step. *Owner decides; a rename would also change the clone address in step 1.*

**Leave alone:** the opening, the four-part feature list, the update instructions, the backup link, "Good to know" apart from the storage fix, and the split between README and guide. Don't add badges, a contents list, a roadmap or a contributing section.
