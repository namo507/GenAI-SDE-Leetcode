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

The seed data includes 50 ranked universities, 90 doctoral routes, and faculty leads in computer science, information science, data science, biostatistics, public health, and related disciplines. The names and ranks use EduRank’s March 2026 U.S. Data Science research-performance list. [Ranking and methodology](https://edurank.org/cs/data-science/us/)

The tracker checks the specific program's GRE policy and displays separate evidence for faculty recruiting and application deadlines. GRE-optional routes allow an application without scores. Each hourly Cloudflare job rotates through a bounded batch of cited admissions, recruiting, and directory pages. It flags material differences and newly linked faculty for review. A changed page or a newly linked profile needs human review before it can support an eligibility or recruiting claim.

The tracker uses [progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) to put eligibility and recruitment in search results, with research fit, evidence, and source dates in the detail panel. The monitor surfaces freshness and failed checks alongside the underlying sources. [Visibility of system status](https://www.nngroup.com/articles/visibility-system-status/)

## Drafts and evidence

Select an eligible faculty member or program and choose **Tailor application**. The Studio creates editable drafts by target and document type. The settings control emphasis, voice, evidence, and document length. Generation preserves past edits as versions. Download the displayed draft as text or use **Print / PDF** for a formatted copy. Personal statements and supplements use placeholders until you supply the relevant story or response.

Use **Evidence Library → Import evidence** to review a JSON array before saving it on this device. Items require `title` and `summary`, with optional `kind`, `details`, `themeIds`, and `year`. Shortlists, notes, private evidence, and drafts are browser-local and browser-specific. Optional Cloudflare AI polish reconstructs the template from public evidence and selected settings. Imported facts, document edits, and personal input stay on the device.

## Deployment

The bundle in `build/worker.mjs` serves only the workspace assets and public seed data. It expects optional bindings named `UPDATES` (Workers KV) and `AI` (Workers AI). Production sets `REQUIRE_ACCESS=true` and requires a Worker-level Access policy. The scheduler runs at minute seven of each hour in UTC. Deploy the single Worker bundle through the authorized Cloudflare connection. The `PhD/` documents are outside the deployment bundle.
