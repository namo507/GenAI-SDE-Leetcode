# PhD Workspace

A private workspace for researching doctoral programs and tailoring application documents. It runs separately from the repository’s interview-prep app.

## Open the workspace

- [Private Cloudflare deployment](https://namit-phd-workspace.namit507.workers.dev/) uses Cloudflare Access with the Cloudflare account owner’s email.
- The [Mac app](../macos/README.md) needs no server or sign-in and keeps drafts and private files on the Mac. `node macos/build.mjs phd --install` puts it in `/Applications`.
- To start the same application locally, install the root repository dependencies with `npm ci` and run the commands below. Open `http://127.0.0.1:4177/` in VS Code’s integrated browser (set `PORT` to use another port). The `--watch` flag enables in-memory source monitoring for the preview.

```sh
node phd-workspace/scripts/build.mjs
node phd-workspace/scripts/dev.mjs --watch
node phd-workspace/scripts/verify.mjs
```

### Open automatically in VS Code

A small local extension in `.vscode/phd-workspace-preview/` starts the workspace when VS Code opens this repository. It builds, starts `dev.mjs --watch` on port 4178 in a terminal named **PhD Workspace preview**, and opens `http://127.0.0.1:4178/` in the integrated browser. If a tab from the last session is still open, it reuses that tab. It only runs where `.vscode/settings.json` sets `"phdWorkspace.autoPreview.enabled": true`, and only in a trusted workspace. Install it once by linking it into VS Code’s extensions folder:

```sh
ln -s "$PWD/.vscode/phd-workspace-preview" ~/.vscode/extensions/local.phd-workspace-preview-0.0.1
```

- The server stops when VS Code closes. Closing its terminal stops it too.
- If the server stops some other way, for example a crash or a `kill` after a rebuild, the extension rebuilds and restarts it within about ten seconds.
- The command palette has **PhD Workspace: Open preview**, plus **PhD Workspace: Rebuild and restart preview**, which also stops a server started outside VS Code.
- The TechPrep preview (`techprep.autoPreview.enabled`) opens in its own tab. The PhD workspace tab opens after it, so it is the tab in front.

## Research coverage

The catalog covers 50 ranked universities, 135 doctoral routes, and 129 faculty in computer science, information science, data science, statistics, biostatistics, public health, survey methodology, HCI, and related disciplines. Researched faculty records carry a six-part fit rating (research question 30, methods 25, domain 15, your evidence 15, new training 10, environment 5), the reasoning behind it, and research bridges that link a specific piece of your evidence to their work. Other records are scored from their public text and recent papers. The names and ranks use EduRank’s March 2026 U.S. Data Science research-performance list. [Ranking and methodology](https://edurank.org/cs/data-science/us/)

The tracker checks the specific program's GRE policy and displays separate evidence for faculty recruiting and application deadlines. GRE-optional routes allow an application without scores. Each hourly Cloudflare job rotates through a bounded batch of cited admissions, recruiting, and directory pages. It flags material differences and newly linked faculty for review. A changed page or a newly linked profile needs human review before it can support an eligibility or recruiting claim.

What the catalog keeps apart, each with its source and the date it was read:

- **Deadlines:** the last day to apply, with priority or funding dates in the note beside it. A program can also be paused for the intake, closed, or past its date while it still considers late applications. The tracker shows each of these differently.
- **Professors who moved:** someone who now works at another university stays listed, marked “Now at …”, and does not count as an adviser for the old program.
- **Papers:** each professor is linked to their OpenAlex author record by ID, checked by hand, so papers by someone with the same name stay out.
- **AI in applications:** eight graduate schools and several programs state what applicants may do with AI. The detail panel and the Studio quote each rule and say whether it bans, limits or allows something. Where a program and its graduate school differ, the stricter rule applies. “No policy found” is not permission.

The tracker uses [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) to put eligibility and recruitment in search results, with research fit, evidence, and source dates in the detail panel. The monitor surfaces freshness and failed checks alongside the underlying sources. [Visibility of system status](https://www.nngroup.com/articles/visibility-system-status/)

## Refreshing openings

**Refresh openings** on the tracker runs the scraper in the local preview (`dev.mjs`) and shows its progress. Choose a depth and a scope:

- **Quick:** confirmed openings and a sample of admissions pages, in about a minute.
- **Standard:** every PI page plus one linked “join us” page, faculty directories and recent papers.
- **Deep:** every PI page with up to three linked pages each, all admissions and AI-policy pages, directories, new leads, and recent papers with abstracts. It takes about five to ten minutes.
- **Scope:** all PIs, your shortlist, or only the selected PI. Each detail panel and PI Radar also has **Re-read their pages** for one PI.

The scraper reads each PI's profile, homepage, lab site and recruiting pages, and it follows only links that belong to that person. A page that lists many people (a lab directory or a program's “who is recruiting” roster) is read only where it names the PI, so another lab's opening is never attributed to them. Every finding keeps the exact sentence, its page and the time it was read:

- recruiting statements, sorted into an opening for the chosen intake, an opening with no intake, a general invitation, or a closure
- rules for contacting the PI
- the steps they list for applicants
- their stance on AI-written email, and a warning where a page carries text aimed at AI assistants (that text is left out)
- what the program and graduate school let applicants do with AI
- the GRE rule and the PhD deadline on each admissions page, compared with the catalog
- recent papers from OpenAlex
- faculty in the official directories who fit and are not in the tracker yet; a deep refresh reads earlier leads again after a week

An opening stated for the chosen intake confirms the PI's recruiting status. A stated closure sends a catalog opening to review, and so does a page that places the PI at another university. An opening the PI only hopes for counts as a general invitation. A GRE rule or deadline that no longer matches the catalog is flagged for review and never changed by itself. Results appear under **Openings**, in each detail panel, and in the Studio.

The scraper respects robots.txt and its Crawl-delay, reads one page at a time per university, and never bypasses a login, a 403 or a CAPTCHA. Some university sites refuse the terminal's reader but accept the Mac app, which uses macOS networking under the same name. Pages that show their text only in a browser are listed as unreadable, with a link. A page that fails to load never replaces findings that were verified earlier, and the tracker says when the last try failed. A page that no longer exists does replace them. Results go to `data/live/live.json` and a readable `data/live/CHANGES.md`. Findings for custom targets stay in the gitignored `private/live-custom.json`. The curated catalog is never edited. The same refresh runs from the terminal:

```sh
node phd-workspace/scripts/scrape.mjs --deep            # what the Deep button runs
node phd-workspace/scripts/scrape.mjs --quick           # small sample
node phd-workspace/scripts/scrape.mjs --ids=yifan-peng  # selected PIs or programs
node phd-workspace/scripts/scrape.mjs --cycle="Fall 2028"
```

Set `OPENALEX_API_KEY` to use your own OpenAlex key instead of the shared free daily budget. The scheduled GitHub workflow (`.github/workflows/phd-refresh.yml`) is paused; run `gh workflow enable "PhD tracker refresh"` to resume it. The hosted Cloudflare copy cannot run a refresh. It shows the results bundled at build time.

## Academic CV tailoring

Select a professor or program in the [PI & Program Tracker](http://127.0.0.1:4178/#tracker) and choose **Tailor CV**. **Audience** switches between the committee and the PIs in the selected program. **Active target** switches schools. Drafts and manual edits stay in the current browser, keyed by intake and target. The formatted editor is separate from the Application Studio's existing plain-text drafts.

- **Tailor** ranks material from the reference CV and Evidence Library by the program, PI research, recent work, and the links between your projects and faculty papers. Paste current instructions or add terms to change the ranking. The editor never copies the prompt into a claim. The program card links to a published source. Where only broader review criteria were found, the card says **Admissions priorities**.
- **Edit CV** lets you select a preview line, change the section order, add entries or replace individual bullets. Edited entries stay pinned while the layout drops lower-priority material. Use the buttons in the entry editor to reuse corrected citations, dates or contact details across applications. Existing target edits take precedence. Imported evidence and opted-in lab items are available under their respective sections and must be selected for inclusion.
- **Review** shows terms actually present, missing terms, measurements, relevant faculty work, possible omissions and facts to verify. Check the current portal and authorship requirements. In particular, confirm the AAPOR title and the May 2026 start date before submitting.
- **Download** offers PDF, Word, LaTeX and plain text. The preview and direct PDF share Folio's text measurements, line breaks and link positions. A PDF that exceeds the selected page target requires editing or a longer permitted target. Word and LaTeX may paginate differently.

### CV Builder

Open **CV Builder** in the sidebar ([#cv](http://127.0.0.1:4178/#cv)) to work on one master CV or on a CV for any professor or committee (`#cv?for=<target id>`). It uses the same editor, exports and page measurements as **Tailor CV**, with a **Build** tab first:

- **Sections** list every entry from `data/work.json`, newest first within each dated section. Projects sit under category headings (survey design, language models and text, statistical modeling, machine learning, environment, research software). Tick an entry to keep it, untick to leave it out, and choose which bullets print. The bullets suggested for the current target are marked; bullets marked **Check first** are never chosen automatically. Older or smaller work is folded away under **Show older or smaller items** and comes with advice on whether to include it.
- **Instant recommendation** compares the CV you are editing with the automatic CV for a professor or committee: what to lead with (with the paper it pairs with), what it would add, leave out, or swap to a different bullet, and what else matches but stays off by default. On the master CV, **Create tailored CV** saves a separate copy for that target from your master choices. On a target's CV, **Apply recommendation** changes only which entries and bullets appear, and **Undo** restores them. Your own edits and added entries always stay.
- **Review** runs guideline checks on the exact file you will download: page fit, newest-first order, missing dates, personal data, first person, weak or repeated bullet openings, tense, two-line bullets, team credit, the AAPOR author order and title, figures that conflict with your source documents, and program-specific rules.

`data/work.json` is the single dated record behind the builder, the matcher (`src/match.mjs`, using the topics in `src/concepts.mjs`) and the tracker's **Explain my work** view. Each item has its dates, category, credit, a plain-words summary, the story, what was learned, its limit, a likely interview question with a good answer, and its CV bullets. Change a fact there and every surface follows. The optional `private/claim-audit.json` adds detail to the disputed-figure checks in the local preview; it stays out of Git.

### Explain my work

In the tracker, **Explain my work** lists every role, paper and project, newest first, for the selected professor or committee. Each card gives the work in one plain sentence, how it relates to that target, the paper it pairs with, and, under **How to explain it**, the story, the limit to admit and the question you are likely to be asked. Reviewed links name the paper; papers found by word overlap are marked **Read it before you mention it**. **Copy notes** copies talking points for your own outline, and **Add to CV** pins the work on that target's CV. The fit panel now also shows the three strongest pairings of your work with each professor's work.

### How to choose a length

Start with **two pages**. The [Stanford CS student guide](https://www.cs.stanford.edu/sites/g/files/sbiybj28076/files/media/file/general-advice-for-cs-phd-applicants.pdf#page=2) describes one to two pages as typical and recommends placing research, education and publications early. [UChicago](https://ccrf.uchicago.edu/node/2424) and [Pitt](https://careercentral.pitt.edu/resources/writing-an-effective-cv-for-your-graduate-school-application-and-how-this-differs-from-a-resume/) support longer CVs when the record merits space. Auto allows three pages for some comprehensive histories. A short introduction or an explicit one-page request can use one page.

Program instructions take priority. [Ohio State CSE](https://cse.osu.edu/graduate/cse-graduate-admissions) caps the CV at two pages, [Carnegie Mellon Heinz](https://www.heinz.cmu.edu/programs/phd-programs/admissions-how-to-apply) asks for one or two including all employment, and [UW Allen](https://www.cs.washington.edu/academics/graduate/phd-program/phd-admissions/how-apply/) explicitly allows more than one page without a fixed limit. Auto recognizes simple CV-specific page limits in pasted text. Check the displayed length for ambiguous language. The program's published ceiling also applies to manual page targets.

### Sources and maintenance

The December 21, 2026 review in `data/cv-guidance.json` covers all 134 program IDs. It is a dated snapshot. The source monitor does not rewrite these notes. Update the note, source URL, section emphasis and any verified CV page ceiling together when requirements change. The original Folio file is unchanged. The adapted PDF and editable export code lives in `src/cv/`.

The optional `private/cv-reference.json` supplies the original email and 58 reference bullets for the local preview only. It stays out of Git and the deployment bundle. To restore this local file from the identical seven-page reference, run `python3 phd-workspace/scripts/restore-cv-reference.py` with PyMuPDF installed. The script checks the PDF fingerprint before assigning text to entries. The editor also works without the private file. Authorship-sensitive programs use available reference bullets and factual labels. Write missing descriptions yourself.

Run `node --test phd-workspace/scripts/verify*.mjs` from the repository root to check program coverage, source attribution, page limits, draft isolation, the document exports, the work record and its chronology, builder choices, guideline checks, recommendations, matching, and existing tracker behavior.

## Application Studio

The Studio is a research-fit coach, not a ghostwriter. It works in four steps for each target:

1. **PI Radar:** what this PI asks for, with sources. It shows recruiting, contact and AI-stance quotes, their instructions and listed steps, recent papers newest first, the program's AI policy, and red and green flags. Where their pages say nothing, it shows general guidance, labelled as such.
2. **Read & Think:**
   - A reading protocol for their most relevant recent papers: questions first, a reading timer, and comprehension probes from the abstract. A paper counts as read after four real answers and ten minutes.
   - An idea forge with research questions built from your projects across data science, social data science, people analytics, clinical research and public health. Rewrite the one you would defend.
   - Skill-transfer frames and the Why-PhD interview.
   - A writing sample used for voice matching.
3. **Write:** each document is built slot by slot from what this PI looks for, then assembled. The Slop-O-Meter reviews every draft:
   - interchangeability: the swap test against the 50 most similar professors, aiming for under 20
   - engagement depth from L0 to L4, with at least one L3 or L4 sentence in an email and two in an SOP
   - claim, source and date checks on every fact
   - stock AI phrases and the human-token share
   - voice match, the fit argument, and the PI's 30-second read

   A checklist blocks **Mark ready to send** until the PI's instructions are met.
4. **Send & Follow-up:** the pipeline from Discover to Outcome, follow-up timing, and a table that shows whether your emails to different PIs say different things.

Coach Mode is the default: you write every sentence. **Draft Mode** is opt-in per target, after you confirm the program and PI allow AI-drafted text. It marks generated paragraphs `[APPLICANT TO REWRITE: …]`, and export stays locked until you rewrite them. A PI who discourages AI-written email, or a program that prohibits AI drafting (Rackham), keeps Coach Mode locked. A program that prohibits AI outlines (Cornell) switches statements to Compliance mode, which only checks writing you did yourself. Exports also stay locked until you have read one of the PI's recent papers (for emails, the SOP and the research statement) and answered the Why-PhD interview (for statements). A logged **Export anyway** override is available. The CV is always generated from your verified record. Reading notes, ideas, answers and drafts stay in this browser.

## Evidence

Use **Evidence Library → Import evidence** to review a JSON array before saving it on this device. Items require `title` and `summary`, with optional `kind`, `details`, `themeIds`, and `year`. Shortlists, notes, private evidence, and drafts are browser-local and browser-specific. Sanitized lab evidence in the gitignored `private/` folder loads only in the local preview and stays out of drafts until you turn on **Use lab evidence in tailored drafts** in the Evidence Library. Optional Cloudflare AI polish, available only in Draft Mode, rebuilds a draft from public evidence and marks every paragraph for rewriting. Imported facts, document edits, and personal input stay on the device.

## Deployment

The bundle in `build/worker.mjs` serves only the workspace assets and public seed data. It expects optional bindings named `UPDATES` (Workers KV) and `AI` (Workers AI). Production sets `REQUIRE_ACCESS=true` and requires a Worker-level Access policy. The scheduler runs at minute seven of each hour in UTC. Deploy the single Worker bundle through the authorized Cloudflare connection. The `PhD/` documents are outside the deployment bundle.
