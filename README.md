# TechPrep OS

A browser-based interview practice environment for software engineering, data science, machine learning and applied research. Pick a topic, predict the outcome, run the example in Python and R, then explain the decision behind the code. The dashboard schedules the next review from your own attempts.

Each lesson has to stay consistent across a diagram, a narrated walkthrough and two implementations. TechPrep treats the curriculum as structured data, checks it at build time and gives both languages the same expected output.

**16 weeks** · **112 study days** · **124 lessons** · **122 paired Python/R examples** · **11 role paths**

[Study plan](content/weeks) · [Interactive labs](docs/learning-studio.md) · [Animated lessons](docs/animated-lessons.md) · [CI checks](.github/workflows/ci.yml) · [Mac apps](macos/README.md)

## Try one lesson

The [missing-data lesson](content/extra/research/survey-measurement.ts) starts with twenty people. Ten score 20 and ten score 40, so the population mean is 30. Nine people in the first group respond, compared with three in the second. The observed mean drops to **25**.

1. Open `/learn/statistics/missing-data-imputation` after starting the app. Predict what happens if you fill each missing value with its group mean.
2. Run the Python and R versions. Both should recover 30 with that simple fill. Treating eight guesses as observed data understates uncertainty.
3. Follow the [storyboard](content/watch/stats-b.ts) through five supplied imputation estimates. The example pools them to **30.24** and combines within- and between-imputation variance to obtain a 95% interval of **27.79–32.69**.
4. Run the tests, then use the [explain-back exercise](components/learn/TeachBack.tsx) to describe why the two answers near 30 tell different stories. Save the assumption that would change your choice of method.

For a shorter coding exercise, try the [SQL practice set](content/practice.ts). Its first query must keep a customer who has never ordered. The expected row for Alan has zero orders and zero revenue, a useful check on both the join and the aggregate.

## Run locally

Use Node.js 24 with npm. The [package manifest](package.json) also lists supported Node.js 22 and 26+ versions.

```sh
git clone https://github.com/namo507/GenAI-SDE-Leetcode.git
cd GenAI-SDE-Leetcode
nvm use
npm ci
npm run dev
```

If Node.js 24 is already active, skip `nvm use`. Open [localhost:3000](http://localhost:3000). The local study app needs no account or API key.

## How a topic reaches the learner

```mermaid
flowchart TD
    A["Week plans, extra topics and role mappings"] --> C["Assemble a chronological curriculum"]
    B["Code walkthroughs and paired tests"] --> C
    C --> D["Validate schedules, prerequisites and examples"]
    E["Storyboards and checkpoints"] --> F["Validate lesson coverage and frame layout"]
    D --> F
    F --> G["Prerender Next.js pages"]
    G --> H["Run Python, R and SQL in the browser"]
    G --> I["Explore diagrams, labs and mock interviews"]
    H --> J["Save progress and schedule reviews locally"]
    I --> J
```

| Engineering question | Implementation |
| --- | --- |
| Can the learner reach a topic before its prerequisites? | [Curriculum assembly](content/raw.ts) merges extra topics into their scheduled days. [Zod schemas](lib/curriculum.ts) check order, time budgets, topic references and diagram edges. |
| Do both languages teach the same calculation? | A [shared test harness](lib/runtime/harness.ts) normalizes output for browser and native runs. The [fixture runner](scripts/run-fixtures.ts) compares both outputs and runs language-specific tests. |
| How does the UI stay responsive during execution? | [Pyodide](public/workers/pyodide-worker.mjs) and [webR](lib/runtime/r.ts) run in workers. Default web limits are ten seconds of execution and 20,000 output characters. SQL exercises run in SQLite. |
| How do diagrams and narration stay aligned? | [Lesson composition](lib/watch/compose.ts) builds timed scenes from storyboards. The [frame inspector](lib/watch/inspect.ts) checks for layout problems before the [SVG stage](components/watch/Stage.tsx) renders them. Captions remain available without speech support. |
| How is progress measured? | [Metrics](lib/progress/metrics.ts) separate completion, recent accuracy, confidence and retention. The [review scheduler](lib/progress/srs.ts) adjusts intervals from learner grades. The combined indicator describes study activity and has no hiring interpretation. |

## Pick a path

- **Engineering and data systems.** Explore algorithms, databases, system design, cloud operations and data pipelines. The practice bank includes 32 [coding problems](content/coding.ts) and 24 SQL drills.
- **Machine learning and GenAI.** Use the [interactive experiments](lib/labs) to change attention temperature, assess retrieval choices or test a system under load. Values in these labs are teaching examples.
- **Research and measurement.** The [research track](content/extra/research) covers survey weighting, epidemiology, annotation reliability, people analytics and informatics. Role-specific [capstones](content/projects.ts) and [timed mocks](content/interviews.ts) turn these topics into practice decisions.

Use **Ctrl/Cmd + K** to find a lesson. The [progress store](lib/progress/store.ts) keeps notes, attempts and settings in the current browser. Export from Settings before moving devices or clearing storage. Initial runtime and package downloads require a connection. Package allowlists constrain dependencies. Only run code you trust.

## Verify and extend the curriculum

| Command | What it checks or produces |
| --- | --- |
| `npm run check` | Strict TypeScript, linting, Vitest and [content validation](scripts/validate-content.ts), including one storyboard per topic |
| `npm run fixtures` | Native Python and R programs, expected output, tests, SQL answers and coding exercises. CI uses Python 3.13 with NumPy and pandas, plus R with testthat. Set `PYTHON_BIN` and `RSCRIPT_BIN` for alternate executable paths. |
| `npm run fixtures:webr` | R examples and tests in the WebAssembly runtime, including isolation and output limits |
| `npm run build` then `npm start` | Production build and server. Use `npm run export` for static hosting. See [deployment](docs/deployment.md). |
| `npm run e2e` | Playwright interactions, accessibility and responsive layouts against a production build. Install Chromium with `npx playwright install chromium` or set `PW_CHROMIUM_PATH`. |
| `npm run e2e:runtime` | Browser execution checks. For all pairs, run `RUNTIME_E2E=all npx playwright test tests/e2e/runtime.spec.ts`. |

<details>
<summary>Author a lesson</summary>

1. Add a topic in `content/extra/wNN.ts` and schedule it on its anchor day. Place all prerequisites earlier.
2. Supply Python and R examples, tests and line references for the walkthrough. Set `expectedOutput` to `"PENDING"` and run `npx tsx scripts/fill-expected.ts content/extra/wNN.ts` with the actual filename. The script fills the result only when the two outputs agree.
3. Add a storyboard in [content/watch](content/watch) and follow the [animation guide](docs/animated-lessons.md). Run `npm run check` and both fixture suites.
4. When changing a schema, regenerate the [portable contract](docs/curriculum.schema.json) with `npm run schema`. Run `npm run tokens` after changing [design tokens](design-system/tokens.json).

The [coverage audit](docs/coverage-audit.md) and [Learning Studio verification report](docs/studio-verification.md) document earlier milestones. Use `npm run validate` for the current catalog totals.

</details>

## Companion applications

The [Mac build](macos/README.md) packages the pages in Swift and WebKit with local Python and R runtimes. On macOS 26 or later with Apple Command Line Tools installed, `node macos/build.mjs --install` builds and installs both applications. The first build downloads and verifies the runtime assets.

[PhD Workspace](phd-workspace/README.md) runs separately. It tracks doctoral programs, faculty research, deadlines and source changes for human review. Its own guide covers the local preview, source refresh and document tools.
