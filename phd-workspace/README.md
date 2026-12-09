# PhD Workspace

A private workspace for researching doctoral programs and tailoring application documents. It runs separately from the repository’s interview-prep app.

## Open the workspace

- [Private Cloudflare deployment](https://namit-phd-workspace.namit507.workers.dev/) uses Cloudflare Access with the Cloudflare account owner’s email.
- To start the same application locally, install the root repository dependencies with `npm ci` and run the commands below. Open `http://127.0.0.1:4177/` in VS Code’s integrated browser. The `--watch` flag enables in-memory source monitoring for the preview.

```sh
node phd-workspace/scripts/build.mjs
node phd-workspace/scripts/dev.mjs --watch
node phd-workspace/scripts/verify.mjs
```

## Research coverage

The catalog covers 50 ranked universities, 134 doctoral routes, and 128 faculty in computer science, information science, data science, statistics, biostatistics, public health, survey methodology, HCI, and related disciplines. Researched faculty records carry a six-part fit rating (research question 30, methods 25, domain 15, your evidence 15, new training 10, environment 5), the reasoning behind it, and research bridges that link a specific piece of your evidence to their work. Other records are scored from their public text and recent papers. The names and ranks use EduRank’s March 2026 U.S. Data Science research-performance list. [Ranking and methodology](https://edurank.org/cs/data-science/us/)

The tracker checks the specific program's GRE policy and displays separate evidence for faculty recruiting and application deadlines. GRE-optional routes allow an application without scores. Each hourly Cloudflare job rotates through a bounded batch of cited admissions, recruiting, and directory pages. It flags material differences and newly linked faculty for review. A changed page or a newly linked profile needs human review before it can support an eligibility or recruiting claim.

The tracker uses [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) to put eligibility and recruitment in search results, with research fit, evidence, and source dates in the detail panel. The monitor surfaces freshness and failed checks alongside the underlying sources. [Visibility of system status](https://www.nngroup.com/articles/visibility-system-status/)

## Daily scraper

`scripts/scrape.mjs` reads the official GRE, recruiting, and faculty-directory pages named in the catalog, refreshes recent papers from OpenAlex, and scores newly listed faculty against the profile. It respects robots.txt, reads one page at a time per site, and caps each run. Results go to `data/live/live.json` and a readable `data/live/CHANGES.md`. It never edits the curated catalog. Changed wording appears as a review flag in Live Monitoring and in the target's detail panel, and new faculty appear under **New leads**.

```sh
node phd-workspace/scripts/scrape.mjs          # full run, about three minutes
node phd-workspace/scripts/scrape.mjs --quick  # small sample
```

`.github/workflows/phd-refresh.yml` runs the scraper and the tests every morning and commits changes in `data/live`. GitHub runs scheduled workflows only from the default branch, so merge the workflow to `main`. To refresh another branch, set the repository variable `PHD_WORKSPACE_BRANCH`. The local server reads `data/live/live.json` on every request, so `git pull` is enough to see new results. The Cloudflare bundle includes the copy present at build time.

## Drafts and evidence

Select an eligible faculty member or program and choose **Tailor all documents**. The Studio builds a coach brief for that target (positioning, lead research question, opening, research bridges, talking points, risks, and a checklist), then drafts the CV, SOP, personal statement, research statement, supplemental essay, outreach email, follow-up email, and a one-page research snapshot from it. Openings, research questions, and reflections come from your own drafts where possible. The CV keeps every role and reorders bullets and projects by relevance to the target. Strategy settings apply to all eight documents for a target. The settings control emphasis, voice, evidence, and document length. Generation preserves past edits as versions. Download the displayed draft as text or use **Print / PDF** for a formatted copy. Personal statements and supplements use placeholders until you supply the relevant story or response.

Use **Evidence Library → Import evidence** to review a JSON array before saving it on this device. Items require `title` and `summary`, with optional `kind`, `details`, `themeIds`, and `year`. Shortlists, notes, private evidence, and drafts are browser-local and browser-specific. Sanitized lab evidence in the gitignored `private/` folder loads only in the local preview and stays out of drafts until you turn on **Use lab evidence in tailored drafts** in the Evidence Library. Optional Cloudflare AI polish reconstructs the template from public evidence and selected settings. Imported facts, document edits, and personal input stay on the device.

## Deployment

The bundle in `build/worker.mjs` serves only the workspace assets and public seed data. It expects optional bindings named `UPDATES` (Workers KV) and `AI` (Workers AI). Production sets `REQUIRE_ACCESS=true` and requires a Worker-level Access policy. The scheduler runs at minute seven of each hour in UTC. Deploy the single Worker bundle through the authorized Cloudflare connection. The `PhD/` documents are outside the deployment bundle.
