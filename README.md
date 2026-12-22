# TechPrep OS

A minimal, professional 16-week study dashboard for software engineer, data scientist, data analyst, ML engineer, data engineer, GenAI engineer, people data scientist, people analytics analyst, social data scientist, public health data scientist and informatics scientist interviews. Every topic is explained twice (ELI5 and Senior), animated step by step and taught again as a narrated animated lesson. The 122 applicable topics include **Python and R programs that print identical output and run in your browser**, with a line-by-line "Explain like I'm 5" tour of the code.

- 16 weeks × 7 days = 112 planned days in chronological order, each with a fixed job: concept map, theory lab, implementation, applied practice, production lens, interview simulation, review
- 124 topics in 12 categories: foundations, DSA, SQL and data modeling, statistics and experimentation, analytics and BI, machine learning, deep learning, GenAI and LLMs, system design, data engineering, cloud and MLOps, interviews
- 122 paired Python and R programs, each with unit tests in both languages, a deliberately wrong version and an ELI5 code walkthrough
- 124 narrated animated lessons, one per topic (about 13 hours in 1,483 chapters): worked examples with real numbers, the precise idea, when to use it, trade-offs, the mistake that looks right, an interview answer, a checkpoint question and a recap, with captions, chapters, slides with speaker notes, a printable handout, a transcript and a pattern finder
- 590 narrated diagram steps (React Flow) with animated workflow pulses, 326 topic practice items
- 151 drills: 32 LeetCode-style coding problems in Python and R, 24 SQL drills run in SQLite, 22 statistics calculations, 59 concept checks, 8 RAG diagnoses and 6 system design prompts
- 16 production cases, 22 capstone briefs, 14 timed mock interview loops (one per role plus two warm-ups and a cloud deep dive), 304 glossary terms
- 12 interactive experiments with calculated outcomes, counterfactual comparisons, 24 misconception challenges and 11 role-specific transfer cases
- A research track for people analytics, social data science, public health and informatics roles: 23 lessons (epidemiologic measures, standardization, small-area rates, Poisson rate models, surveillance, missing data, survey weighting, scale and coder reliability, multilevel models, people metrics, confidential reporting, pay equity, fairness audits, Cox models, networks, text as data, quasi-experiments, LLM coding as measurement, record linkage, FHIR and OMOP, computable phenotypes and research data management), plus a preparation guide, a mock loop and two capstones for each of those roles
- Explain-back workspaces on every lesson, with a speaking timer and saved explanations, assumptions and counterexamples
- Command palette (Ctrl or Cmd + K), a Topics library filtered by category, role and difficulty, spaced review, confidence calibration and four separate progress measures, all stored only in your browser

[Open the private website](https://techprep-os-namo.namit507.chatgpt.site) · [Concept coverage map](docs/coverage-audit.md) · [Deployment guide](docs/deployment.md) · [Learning Studio guide](docs/learning-studio.md) · [Animated lessons guide](docs/animated-lessons.md) · [Latest verification](docs/studio-verification.md)

## Quick start

Use Node.js 24 LTS (`nvm use` reads `.nvmrc`), or a supported Node.js 22.12+ / 26+ release. The fixture runner also needs Python 3.10+ and R with `testthat`; CI uses Python 3.13.

```bash
npm ci
npm run dev          # http://localhost:3000
```

Production build: `npm run build && npm start`. Every lesson, roadmap day and product route is prerendered; there is no application backend.

Mac app: `node macos/build.mjs --install` puts TechPrep OS and PhD Workspace in `/Applications`. Both run without a server or an account, and TechPrep OS works entirely offline. See the [Mac apps guide](macos/README.md).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | ESLint flat config (`eslint-config-next` core web vitals and TypeScript) |
| `npm test` | Vitest unit tests: curriculum contract, spaced repetition, metrics, output comparison, SQL checking, animated lesson composition and layout |
| `npm run validate` | Parses all content against the Zod contract, checks that every topic has an animated lesson whose every frame fits the stage, and prints counts |
| `npm run fixtures` | Runs every paired program with CPython and Rscript, compares both with the expected output, runs the Python tests, the R tests with real testthat and with the browser shim, and re-verifies every SQL and numeric drill answer, and checks that each coding problem's reference solution passes its tests while its starter fails them. Needs `python3` and `Rscript` with `testthat` (override with `PYTHON_BIN`, `RSCRIPT_BIN`) |
| `npm run fixtures:webr` | Runs every R example and test program through actual webR WASM and the application runtime, including isolation, partial output and streaming-cap checks |
| `npm run schema` | Regenerates `docs/curriculum.schema.json` from the Zod contract (a unit test fails if it is stale) |
| `npm run tokens` | Compiles `design-system/tokens.json` to `app/tokens.css` (runs before every build) |
| `npm run e2e` | Playwright: axe WCAG 2.2 AA in light and dark, 375/768/1280/2560 px viewports, keyboard and interaction tests |
| `npm run e2e:runtime` | Playwright tests that download Pyodide and webR and execute code. `RUNTIME_E2E=all` runs all 122 lessons in both languages |

Set `PW_CHROMIUM_PATH` to use an existing Chromium instead of `npx playwright install chromium`.

## How it fits together

```
content/weeks/w01..w16.ts + content/extra/w01..w16.ts ─┐   (extras are scheduled onto their anchor days)
content/walkthroughs/*.ts, content/roles.ts ─────────────┤
content/{practice,coding-*,concepts,projects,interviews,glossary*}.ts ─┤─> lib/curriculum.ts + lib/content-types.ts (Zod contracts)
                                                    │      ├─> docs/curriculum.schema.json (portable JSON Schema)
                                                    │      └─> parsed at build time; a broken reference fails the build
                                                    └─> app/ routes (static) ─> client islands for progress, runners and diagrams
```

- **Contract first.** `lib/curriculum.ts` is the canonical model. Refinements check chronology, day order, that tasks add up to the day's minutes, that no topic is referenced before it is taught, that prerequisites come earlier, that flow steps only point at real nodes and edges, and that packages are on the allowlist.
- **Paired code.** Each implementation stores Python, R, the exact expected stdout, tests for both, an ELI5 trace, complexity, edge cases, an incorrect example and a walkthrough whose steps name exact lines in both programs (validated, and required for every paired example). `lib/runtime/harness.ts` defines output normalization and test programs once, shared by the browser and the fixture runner.
- **Python runtime.** Pyodide 314.0.7 in a dedicated module worker (`public/workers/pyodide-worker.mjs`), loaded lazily from jsDelivr. Imports are checked against the standard library and an allowlist (numpy, pandas, scipy, scikit-learn, statsmodels, networkx; sqlite3 ships in the standard library) before anything runs. Each run has a 10 s limit (the worker is terminated and recreated on timeout) and a 20,000-character output cap.
- **R runtime.** webR 0.6.0 (npm package; it fetches R itself from the webR CDN) in its own worker. Packages are limited to base R plus MASS, Matrix, survival and jsonlite. Same time and output limits. Browser tests use a small testthat-compatible shim; CI runs the same tests with real testthat.
- **Progress.** `lib/progress/*`: a `useSyncExternalStore` store persisted to `localStorage` (versioned and schema-checked, with export, import and reset). Completion, mastery, confidence and retention are computed separately in `lib/progress/metrics.ts`. The single "learning indicator" shows its formula and is labeled as not a hiring probability.
- **Design system.** `design-system/tokens.json` (light and dark color, type, spacing, motion) compiles to CSS custom properties; `design-system/components.css` holds the `tp-` component classes; Tailwind v4 maps the tokens to utilities.
- **Animated lessons.** `content/watch/*.ts` holds one storyboard per topic; `lib/watch` composes each into fixed chapters, times beats to the narration and lints every frame for clipped, tiny or overlapping text; `components/watch/Stage.tsx` draws the frames as SVG on the server and in the player. Narration uses the browser's own speech voices, on-device first. See the [animated lessons guide](docs/animated-lessons.md).
- **Motion.** Motion for React with stable keys, 150 to 250 ms transitions and a shared-layout indicator on tabs and toggles. Reduced motion follows the OS unless overridden in Settings, and diagram autoplay pauses while the tab is hidden.

## Routes

`/` welcome and onboarding · `/dashboard` today, reviews due, weak areas, progress by category · `/roadmap` and `/roadmap/[dayId]` 112 day pages in five phases · `/labs` and `/labs/[slug]` interactive experiments and role paths · `/topics` library by category and role · `/learn/[domain]/[slug]` 124 lessons · `/watch` and `/watch/[slug]` 124 narrated animated lessons · `/watch/patterns` pattern finder · `/practice` spaced review, topic drills, SQL, coding, concepts, statistics, system design and RAG diagnosis · `/projects` capstone briefs · `/interviews` timed loops with self-scoring · `/analytics` metrics, calibration and time against plan · `/glossary` · `/settings`

## Adding a topic

1. Add a `defineTopic({...})` entry to `content/extra/wNN.ts` with a `schedule` entry for its anchor day (`w05-d02` for `w05-d02-your-slug`); prerequisites must be taught on an earlier day.
2. Write the Python and R programs so they print the same text, set `expectedOutput: "PENDING"`, then run `npx tsx scripts/fill-expected.ts content/extra/wNN.ts`. It fills the value only when both languages agree.
3. Add a `walkthrough` whose steps quote the first line of each highlighted block in both programs.
4. Add its animated lesson to the matching `content/watch/*.ts` file ([guide](docs/animated-lessons.md)); validation fails for a topic without one.
5. `npm run validate && npm run fixtures && npm test`.

## Known limits

- First use of each runtime downloads it from a CDN, so the first run needs a connection and can take a while on slow networks. Later runs reuse it until the page reloads.
- The import allowlist decides which packages are loaded; it is not a security sandbox. Isolation comes from the browser worker, and nothing runs on a server.
- The R test shim implements 13 testthat expectations with edition 2 semantics; the content uses only those, and a unit test enforces it.
- Progress lives in one browser. Export it from Settings to move devices.
- Narration quality depends on the voices installed with the browser or operating system. Where there is no speech engine, lessons play with captions only.
- Cloud and model prices in the lessons are hypothetical by design; check current provider pricing before relying on any number.
- Library, model and service facts change. References that depend on a version are flagged in the lesson; check current documentation before relying on them.
