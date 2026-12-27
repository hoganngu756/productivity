# Empirical evidence on what makes a GitHub README effective

Conventions used below:
- **Evidence tags:** [Descriptive] = counts of what exists; [Correlation] = association only, no causal claim supported; [Observed behaviour] = people were watched or logged; [Self-report] = survey.
- **Transfer tags:** how well the finding carries over to a small, personal, local-only React + TypeScript + Vite app (not a library, few or no outside contributors). These tags are the researcher's judgement, not the sources'.
- "Stars" or "popularity" is the outcome in most README studies. It is not a measure of whether readers understood the project or got it running.

## What do studies of README content find, and which sections are common or missing?

### Takeaway
Nearly all substantial READMEs (over 2 KB) say what the project is and most say how to use it; far fewer say why it exists or what state it is in. Every README-to-popularity link found is correlational, and no study found measured reader comprehension or setup success.

### Cited Findings

**What READMEs contain (Prana et al., Empirical Software Engineering; 393 randomly sampled English READMEs, 4,226 sections, hand-coded)** [Descriptive, fairly strong: about ±5 points at 95% confidence]
- Share of files with at least one section of each type: What 97.0%, How 88.5%, References 60.8%, Who (includes licence, contact, credits) 52.9%, Contribution 27.8%, Why 25.7%, When (status, versions, roadmap) 21.4% — [Prana et al.](https://arxiv.org/pdf/1802.06997)
- By share of sections, "How" dominates at 58.4%. It covers getting started, running, installing, configuration, requirements, demo, and errors/bugs. "What" is 16.7% and "Why" 2.7% — [Prana et al.](https://arxiv.org/pdf/1802.06997)
- Median is 7 sections per README; the middle half have 5 to 12 — [Prana et al.](https://arxiv.org/pdf/1802.06997)
- 42% of the sample were application-type projects (client/server apps, apps/games, etc.) and 27.9% libraries. "How" was the most common section type in every project type, so this sample is not library-only — [Prana et al.](https://arxiv.org/pdf/1802.06997)
- Important caveat: the sample excluded READMEs under 2 KB as "very small", so these figures describe READMEs that already have some substance and overstate coverage across all repositories — [Prana et al.](https://arxiv.org/pdf/1802.06997). For scale, the median README among 0-star repositories in a later study was only 1,403 characters — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- In a survey of 20 developers comparing two versions of a README, 12 found the version with a visible what/why/how-type label beside each section heading easier for finding information, 6 were neutral, 2 preferred the unlabelled one — [Prana et al.](https://arxiv.org/pdf/1802.06997) [Self-report, weak: n=20, perceived ease only]

**Coverage in ordinary repositories is much lower (Liu, Noei and Lyons; 14,901 Java repositories, of which 11,594 English READMEs were checked against GitHub's then-recommended sections)** [Descriptive, large sample, Java only, keyword matching of headings]
- Included: description 41%, usage 31%, installation 21%, licence 13%, contributing 5%, credits 4%, table of contents 2% — [Liu et al.](https://enoei.github.io/papers/liu2022readme.pdf)
- About 83% on average did not include the recommended sections — [Liu et al.](https://enoei.github.io/papers/liu2022readme.pdf)
- These figures conflict with Prana et al. on the surface. The likely reasons are method: different samples and filters (including Prana's 2 KB minimum), and matching specific headings versus humans coding the content.

**Links between content and stars**
- Repositories with each recommended section had more stars. Effect sizes (Cohen's d): licence 0.416, contributing 0.415, usage 0.314, installation 0.311, credits 0.287, table of contents 0.219, description 0.039 (negligible) — [Liu et al.](https://enoei.github.io/papers/liu2022readme.pdf) [Correlation]
- Direction of the link is unclear. In a Granger time-series test on 182 repositories, star increases followed section additions in 58.2%, and preceded them in 29.1% — [Liu et al.](https://enoei.github.io/papers/liu2022readme.pdf) [Correlation with timing; the best directional evidence found, but a small selected subset, and it does not rule out a shared cause such as a general push on the project]
- Wang, Wang and Chen compared 756 popular (>100 stars) and 810 non-popular (0 stars) repositories. Heading topics were NOT significantly important in their model; 11 of the top 15 heading words were the same in both groups (licence, install, contribute, start, usage…) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf) [Correlation]
- Venigalla and Chimalakonda (2,000 repositories, 10 languages, 1,000 popular and 1,000 not; about 1,950 READMEs analysed): "How" content did not separate popular from non-popular in 9 of 10 languages because almost everyone has it. "Why" and "When" showed no significant association in any language. Functionality description ("What"), contribution guidelines and references did, in most languages — [Venigalla & Chimalakonda](https://arxiv.org/pdf/2206.10772) [Correlation]
- READMEs do not appear to cause growth in contributors. In 4,226 Debian-packaged projects the median README arrived the same day as the first commit, was short, and focused on technical use. The authors found no evidence that introducing the document catalysed later contribution — [Gaughan et al.](https://arxiv.org/pdf/2502.18440v2) [Longitudinal but, per the authors, not a causal design; mature projects only]

### Inferences
- Safe core for this app: what it is, then how to run it. This rests on near-universal practice (reader expectation), not on proof of effect. Transfer: good.
- "Why" and "status" are the commonly missing pieces. Absence does not prove they are needed: Venigalla found no popularity link for either. The case for a one-line "why" or "local-only, personal project" status note is reader usefulness, not star data. Transfer: reasonable judgement call.
- Contributing guides, credits and tables of contents correlate with stars most plausibly because larger projects have them. Transfer: poor for a small personal app.
- Licence has the strongest section-level association and separate survey support (see last section), but both concern projects others want to reuse. Transfer: partial; matters if the repository is public and reuse is welcome.

### Gaps
- No controlled experiment was found that varied a README and measured stars, comprehension or setup success. One targeted search returned none; this is not an exhaustive review.
- No study was found that isolates small personal applications.
- No study was found that tests section ORDER directly. Order advice has to be inferred from web-reading research (last section).

## What is known about length, structure, images or GIFs, badges and outdated instructions?

### Takeaway
Popular repositories have longer, more list-heavy, more linked and more recently updated READMEs, but this is correlation and largely tracks project size and activity. Animated GIFs show almost no association; still images show a mixed one; badges help mainly when they report a real check. Outdated references are common and persist for years.

### Cited Findings

**Length** [Correlation]
- Popular READMEs averaged 12,396 characters (median 6,459) versus 3,116 (median 1,403) for non-popular; Cliff's delta 0.63, large — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- After controlling for repository topics, licence, language and size, length was still significant but minor (importance 0.047, versus 0.49 for topic tags, 0.22 for licence, 0.16 for number of lists) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- Counterweight: 35% of 146 practitioners rated "lengthy files" an important documentation problem, 55% "superfluous content", 49% lack of conciseness — [Aghajani et al., ICSE 2020 survey as reported in the first author's thesis](https://folia.unifr.ch/documents/319169/files/2020INFO014.pdf) [Self-report]

**Structure: lists, links, code blocks, headings** [Correlation]
- Number of lists was the most important README factor after repository-level controls. The estimated probability of being popular rises sharply up to about 3 lists and about 30 links, then levels off — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- Code-block count differed between groups (mean 6.2 vs 2.3, small effect) but was not significant after controls (p=0.62) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- 29% of non-popular READMEs had no headings at all versus 6% of popular ones. A table of contents appeared in 71 of 756 popular and 11 of 810 non-popular repositories, so it is uncommon even among popular projects — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- Links had the largest effect across all 10 languages in a second study — [Venigalla & Chimalakonda](https://arxiv.org/pdf/2206.10772)

**Images and GIFs** [Correlation; studies disagree on images]
- For: images strongly associated with popularity across languages, with larger effects in most — [Venigalla & Chimalakonda](https://arxiv.org/pdf/2206.10772). Image count was among the top three separating features in academic AI repositories (Cliff's delta 0.35 to 0.43, medium) — [Fan et al.](https://arxiv.org/pdf/2010.02472)
- Against: popular repositories had more images (mean 4.3 vs 0.8, medium effect), but image count was not significant once repository factors were controlled (p=0.22) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)
- Animated images, videos and tables: almost negligible association in both studies that measured them. Most repositories in either group had no GIF, so the data are thin rather than proof that GIFs do nothing — [Venigalla & Chimalakonda](https://arxiv.org/pdf/2206.10772); [Fan et al.](https://arxiv.org/pdf/2010.02472) (animated images: negligible to small, 0.06 to 0.16)
- Outdated screenshots were rated important by only 29% of practitioners, well below outdated installation instructions (54%) — [Aghajani et al. 2020, thesis version](https://folia.unifr.ch/documents/319169/files/2020INFO014.pdf) [Self-report]

**Badges**
- 46% of 294,941 npm packages had at least one badge; build status (Travis CI, 31.5%) and version (21.8%) were most common — [Trockman et al., ICSE 2018](https://www.cs.cmu.edu/~ckaestne/pdf/icse18badges.pdf) [Descriptive]
- Badges backed by a real check (tests, coverage, dependency status) were the more reliable signals: 93.5% of packages with quality-assurance badges had tests, while no test code was detected in 39.3% of all packages. Badges that only state information added little — [Trockman et al.](https://www.cs.cmu.edu/~ckaestne/pdf/icse18badges.pdf) [Correlation, large sample, with before/after analysis; effects small and often fading]
- Too many badges: some surveyed developers called heavy badge use cluttered or "trying too hard". The model predicts downloads turning down beyond about 5 badges in popular packages, with a negligible effect in less popular ones — [Trockman et al.](https://www.cs.cmu.edu/~ckaestne/pdf/icse18badges.pdf) [Correlation]
- On GitHub generally, 30% of popular and 6.7% of non-popular repositories had a badge, but badge count had almost no importance in the model (0.007) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf)

**Freshness and outdated instructions**
- Time since last README update and update interval had the largest raw differences between groups (Cliff's delta 0.91 and 0.90). 9% of popular vs 35% of non-popular READMEs had never been updated — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf) [Correlation; heavily confounded with overall project activity]
- Link between installation-related README commits and stars is weak: Pearson r = 0.19 in 400 sampled repositories — [Adapting Installation Instructions](https://arxiv.org/pdf/2312.03250) [Correlation]
- 28.9% of the 1,000 most popular GitHub projects currently had at least one documentation reference to a code element that no longer exists; 82.3% had one at some point. Current ones had been outdated for 4.7 years on average — [Tan et al.](https://arxiv.org/pdf/2212.01479) [Descriptive, strong for prevalence; covers README and wiki; detects only deleted code names, so wrong commands or steps are missed]
- "How" content was the largest category of README updates in non-popular repositories (34%); in popular ones it was references (47%) — [Wang et al.](https://petertsehsun.github.io/papers/jss_2023_readme.pdf) [Descriptive]

### Inferences
- Do not lengthen the README to imitate popular projects. Length tracks how much there is to explain. Transfer: poor.
- Short lists, clear headings and copyable command blocks are sensible, but the star data alone do not prove it; the reading research below is the better reason. Transfer: good.
- One or two still screenshots are reasonable for a visual app, because the interface is the product. The studies do not separate UI screenshots from logos, diagrams or badge images, so support is indirect. A GIF has no measured advantage. Transfer: partial.
- For a local-only app with no published package, version, download and coverage badges have little to signal. Zero badges, or one real CI badge if CI exists, fits the evidence. Transfer: npm findings mostly do not transfer.
- Freshness is the most actionable item: check each command, script name, path and feature against the current code, and leave out detail that will go stale (file listings, counts, versions). Prevalence figures come from large projects; a small repository has fewer references but also nobody else to report errors. Transfer: good.

### Gaps
- No evidence was found for an optimal README length, or for the ideal number or position of screenshots.
- No study was found that measures the harm to readers from an outdated README specifically.
- Badge evidence is from 2018 and largely about packages chosen as dependencies.

## What does research on web reading and developer documentation imply for a README?

### Takeaway
People spend most viewing time near the top and scan unless formatting guides them, and developers' leading complaints are unclear, missing or wrong setup information. That supports purpose first, quick start early, descriptive headings and verified commands, though none of this research tested READMEs.

### Cited Findings

**Attention and scanning**
- 57% of viewing time was above the fold and 74% within the first two screenfuls (120 participants, over 130,000 fixations, 1920×1080 screen, 2018). On general pages, over 42% of viewing time went to the top 20% of the page — [NN/g, Scrolling and Attention](https://www.nngroup.com/articles/scrolling-and-attention/) [Observed behaviour, moderate to strong; general websites, not GitHub]
- F-shaped scanning, which skips content low and to the right, occurs when text has little formatting, the reader wants efficiency, and interest is limited. Recommended counters: key points in the first two paragraphs, distinct headings starting with meaningful words, bold key phrases, lists, descriptive link text, cutting unneeded content — [NN/g, F-Shaped Pattern](https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content/) [Observed behaviour for the pattern; the counters are expert recommendations]
- On an average visit users have time to read at most 28% of the words on a page, more likely about 20% — [NN/g, How Little Do Users Read?](https://www.nngroup.com/articles/how-little-do-users-read/) [Modelled from logs of 25 users collected in 2005; old, and an estimate]

**How developers use documentation**
- Observing 11 developers with an unfamiliar API, researchers saw some work "systematically" (understand first) and others "opportunistically" (start from code, skip prose). They recommend clearly separated, working code examples, enabling fast first use, and repeating critical information next to the code — [Meng et al. 2019](https://mangold-international.com/resources/meng-et-al-how-developers-use-api-documentation-2019.pdf) [Observed behaviour, small exploratory study, API docs]
- In 24 think-aloud installation sessions (18 participants, 7 tools), novices were hampered by unclear or broken documentation, version confusion and no feedback on whether installation had succeeded. In a follow-up survey 88 of 144 students (61%) had met unclear installation instructions — [Salerno et al.](https://arxiv.org/pdf/2404.14637) [Observed behaviour plus self-report; students, larger tools than this app]

**What goes wrong in documentation**
- In a mined set of 878 documentation-related artifacts, completeness made up 55% of content issues and out-of-dateness 39%. Half of usability issues were about not finding information that existed. Installation guides were the second most affected type for correctness problems (20%), after code examples (50%) — [Aghajani et al., ICSE 2019](https://emadpres.github.io/pdfs/icse2019.pdf) [Descriptive; shows what people report, not what costs readers most]
- Issues rated important by 146 practitioners (125 from one company): clarity 88%; missing docs for a new feature 69%; missing installation/deployment information 68%; faulty tutorial 65%; findability 65%; outdated references 64%; inappropriate installation instructions 63%; outdated installation instructions 54%; information organisation 49%. Inappropriate installation instructions was the most frequently met correctness issue — [Aghajani et al. 2020, thesis version](https://folia.unifr.ch/documents/319169/files/2020INFO014.pdf) [Self-report; mostly one employer]
- 93% of respondents had observed incomplete or outdated documentation as a pervasive problem, and 64% said an open source licence is very important when deciding whether to use a project (5,500 respondents from over 3,800 repositories, 2017) — [GitHub Open Source Survey](https://opensourcesurvey.org/2017/) [Self-report, large, self-selected respondents, dated]

### Inferences
Suggested order for this app (inferred; not tested by any study found):
1. Name plus one or two plain sentences: what it is, who it is for, that it runs and stores data locally.
2. One screenshot, sized so it does not push the quick start far down.
3. Quick start: prerequisites with versions, copyable commands, and what the reader should see when it works (e.g. the local address). The "what success looks like" line answers the missing-feedback problem directly.
4. Short feature list.
5. Facts a user could be hurt by missing, such as where data lives and how to back it up. Supported by the completeness findings in general, not by a README-specific study.
6. Development notes (scripts, tests, structure), then licence if any.

- Put any critical warning beside the command it affects, since code-first readers skip prose. Transfer: good.
- Headings should name the task ("Run it locally") rather than be clever. Transfer: good.
- API-learning findings about conceptual documentation transfer weakly: this app has no API to learn.

### Gaps
- No eye-tracking or usability study of README reading was found; the GitHub eye-tracking work surfaced concerned issues and code review.
- NN/g figures are for general websites. GitHub shows the file list above the README on desktop, so the README's own first screen starts lower than on a normal page; no measurement of that effect was found.
- The Aghajani 2020 figures were read in the first author's thesis chapter because the paper PDF could not be downloaded.
