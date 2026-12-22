/** Storyboards: scoping a capstone, behavioral stories, product case interviews and final-week remediation planning. */
import { bars, box, brace, bullets, cards, chip, chips, dot, fixed, graph, lanes, line, matrix, note, num, plot, rect, rich, scene, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const int = (v: number) => Math.round(v).toLocaleString("en-US");
const share = (part: number, whole: number) => Math.round((100 * part) / whole);
/** "a, b, c and d" */
const list = (items: readonly (string | number)[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

/* ---------- Scoping a capstone ---------- */

const BRIEF: readonly (readonly [string, string])[] = [
  ["user", "support leads triaging 500 tickets a day"],
  ["decision", "which team gets each ticket"],
  ["metric and target", "80% routed correctly, in under 2 seconds"],
  ["data", "a public ticket dataset with a known license"],
  ["baseline", "keyword rules"],
  ["constraints", "cost per ticket, privacy"],
  ["milestones", "a working demo at the end of each week"],
];
const IDEAS = ["ticket routing", "chat interface", "auto-reply drafts", "ten languages", "live dashboard", "fine-tuned model"];
const TEST_N = 1000;
const TARGET = 80;
const BASELINE_OK = 640;
const CATEGORIES = [
  { name: "billing", n: 400, ok: 364 },
  { name: "technical", n: 400, ok: 336 },
  { name: "account access", n: 200, ok: 120 },
] as const;
const MODEL_OK = CATEGORIES.reduce((s, c) => s + c.ok, 0);
const P95_SECONDS = 0.3;

const capstone: Film = {
  slug: "capstone-scoping",
  hook: "Two weeks of evenings and a dozen ideas. Which capstone convinces an interviewer?",
  map: [
    ["The weight the bridge must hold", "One metric with a target", "Gauge"],
    ["A plain design, tested first", "A simple baseline", "Blocks"],
    ["The poster beside the bridge", "The write-up and demo", "FileText"],
  ],
  scenes: [
    scene("One page: a user, a decision, a metric", () => {
      const t = table("br", ["the brief", "example"], BRIEF, { x: 150, y: 124, w: [200, 460], rh: 38, size: 16 });
      return [
        ["A capstone brief fits on one page, and it starts with a person, not a technique. Take an example: support leads triaging 500 tickets a day, who decide which team gets each ticket.", t.draw({ rows: [0, 1], hot: [0, 1] })],
        [`Next, one number that says whether you helped them, with a target fixed before you build anything: ${TARGET} percent of tickets routed correctly, each in under 2 seconds.`, t.draw({ rows: [0, 1, 2], hot: [2] })],
        ["Then the evidence: real data with a known source and license, a simple baseline to beat, keyword rules here, and the constraints that matter, cost per ticket and privacy.", t.draw({ rows: [0, 1, 2, 3, 4, 5], hot: [3, 4, 5] })],
        ["Last, milestones that each end in something you can demo. If the brief does not fit on one page, the project is too big for two weeks.", [t.draw({ hot: [6] }), note("Fits on one page, or it will not fit in two weeks", "accent")]],
      ];
    }),
    scene("Two weeks, one path from end to end", () => {
      const ideas = (keep: boolean): Draw => [
        chips("ia", 480, 170, IDEAS.slice(0, 3), { size: 16, gap: 14, ...(keep ? { hot: { 0: "brand" }, dim: [1, 2] } : { hot: [0, 1, 2], tone: "accent" }) }),
        chips("ib", 480, 225, IDEAS.slice(3), { size: 16, gap: 14, ...(keep ? { dim: [0, 1, 2] } : { hot: [0, 1, 2], tone: "accent" }) }),
      ];
      const path = graph(
        "pa",
        {
          tin: { x: 170, y: 345, label: "ticket in" },
          route: { x: 380, y: 345, label: "route it" },
          team: { x: 590, y: 345, label: "team queue" },
          score: { x: 800, y: 345, label: "score it", sub: "against labels" },
        },
        [["tin", "route"], ["route", "team"], ["team", "score"]],
        { size: 16 },
      );
      const l = lanes("wk", { t: [0, 4.6], lanes: ["week 1", "week 2"], y: 150, lh: 100, labelW: 110 });
      const week1 = [["brief", "muted"], ["data audit", "sky"], ["baseline", "brand"], ["eval harness", "brand"]] as const;
      const week2 = [["one improvement", "violet"], ["failure analysis", "accent"], ["write-up", "sky"], ["demo", "good"]] as const;
      const span = (key: string, lane: number, i: number, label: string, c: Tone) => l.span(key, lane, i + 0.04, i + 0.96, label, { c, h: 46, size: 15 });
      const plan = (weeks: number): Draw => [
        l.base(),
        week1.map(([label, c], i) => span(`a${i}`, 0, i, label, c)),
        l.event("d0", 0, 4.3, "demo: baseline", { c: "good", dy: -28 }),
        weeks > 1 ? [week2.map(([label, c], i) => span(`b${i}`, 1, i, label, c)), l.event("d1", 1, 4.3, "demo: final", { c: "good", dy: -28 })] : null,
      ];
      const roles = cards(
        "ro",
        [
          { t: "Software engineer", s: "an API, tests, load and failure handling", icon: "Code" },
          { t: "Data scientist", s: "a sharp question, statistical rigor, a decision memo", icon: "ChartLine" },
          { t: "ML engineer", s: "a pipeline, serving and monitoring", icon: "Server" },
          { t: "GenAI engineer", s: "RAG or an agent, an eval suite, guardrails", icon: "Bot" },
          { t: "Data engineer", s: "ingestion, quality gates, lineage", icon: "Database" },
        ],
        { x: 48, y: 150, w: 864, h: 180, cols: 5, gap: 12, size: 17, subSize: 15 },
      );
      return [
        ["Two weeks of evenings is the real constraint. Start with a dozen features and none of them gets finished.", ideas(false)],
        ["Keep one path from input to measured output, here routing a ticket and scoring the result, and move everything else to a next-steps list.", [ideas(true), path.draw({ hot: { route: "brand" }, flow: ["tin>route", "route>team", "team>score"] })]],
        ["Week 1: the brief, a data audit, the baseline and an evaluation harness. The harness comes before the clever part, so every later change is measured the same way.", plan(1)],
        ["Week 2: one improvement, an analysis of where it fails, the write-up and the demo. Each week ends in something that runs.", plan(2)],
        ["The plan is the same for every role. What changes is the emphasis: the evidence that role is judged on.", roles.draw()],
      ];
    }),
    scene("Beat the baseline, then show the failures", () => {
      const base = share(BASELINE_OK, TEST_N);
      const model = share(MODEL_OK, TEST_N);
      const byCat = CATEGORIES.map((c) => share(c.ok, c.n));
      const overall = bars("ov", { x: 110, y: 160, w: 340, h: 240, max: 100, labels: ["keyword rules", "text classifier"], fmt: (v) => `${v}%`, size: 15, title: `routed correctly, ${int(TEST_N)} test tickets` });
      const target: Draw = [line("tg", [100, overall.at(TARGET), 460, overall.at(TARGET)], { c: "good", sw: 2, dash: true }), text("tgt", 468, overall.at(TARGET), `target ${TARGET}%`, { size: 14, wt: 600, c: "good" })];
      const cats = bars("ct", { x: 590, y: 180, w: 320, h: 200, max: 100, labels: CATEGORIES.map((c) => c.name), horizontal: true, labelW: 120, fmt: (v) => `${v}%`, size: 15, title: "the classifier, by category" });
      const readme = bullets(
        "rd",
        ["Routes support tickets to the right team, for triage leads", `${model}% routed correctly, against ${base}% for keyword rules`, "A two-minute demo video", "Setup: one command", `Limits: account access tickets only ${byCat[2]}%`],
        { x: 200, y: 178, w: 570, size: 17, gap: 14 },
      );
      const frame: Draw = [rect("rdf", 170, 118, 620, 262), text("rdt", 194, 142, "README.md", { size: 15, wt: 700, mono: true, c: "muted" })];
      const both = overall.draw([base, model], { hot: { 0: "muted", 1: "brand" } });
      return [
        [`Here is how the example plays out. On a fixed test set of ${int(TEST_N)} tickets, keyword rules route ${base} percent correctly. That is the bar every change has to clear.`, [overall.draw([base, null], { c: "muted" }), target]],
        [`One improvement, a small text classifier, routes ${model} percent, past the target, with a p95 latency of ${P95_SECONDS} seconds against the 2-second budget. Report it against the baseline: ${model - base} points better.`, [both, target]],
        [`Then find where it fails. Split by category: billing ${byCat[0]} percent, technical ${byCat[1]}, but account access only ${byCat[2]}. That gap leads the limitations section instead of hiding in it.`, [both, target, cats.draw(byCat, { c: "sky", hot: { 2: "bad" } })]],
        ["The README's first screen carries the whole story: the problem and the user, the result against the baseline, a demo, a one-command setup, and the limits.", [frame, readme.draw({ hot: [1, 4] })]],
      ];
    }),
  ],
  spot: {
    see: ["A portfolio project for a target role", "More ideas than evenings", "Interviewers who read the README first"],
    use: "A one-page brief and a measured baseline",
    how: ["One user, one decision, one metric with a target", "Baseline and evaluation harness in week 1", "One improvement, measured, with its failures", "Lead the write-up with the result and its limits"],
  },
  check: {
    q: "Your capstone model routes 82% of tickets correctly. What makes that number convincing to an interviewer?",
    options: ["It is above 80%, which is a good score", "It beats a simple baseline on a fixed test set, and it reruns from the repository", "It came from the largest model available"],
    answer: 1,
    why: "A number alone means little. Against a baseline, on a fixed test set, from a run anyone can repeat, it becomes evidence.",
  },
  keep: ["One user, one decision, one metric", "Build the baseline and the harness first", "Lead with the result and its limits"],
};

/* ---------- Behavioral stories with STAR ---------- */

const PARTS = ["situation", "task", "action", "result", "reflection"] as const;
const PART_TONES: readonly Tone[] = ["muted", "sky", "brand", "good", "violet"];
const ANSWER_SECONDS = 120;
const WEAK = [50, 15, 40, 15, 0];
const STRONG = [15, 10, 65, 15, 15];
const TL_X = 210;
const TL_W = 660;
const sec = (s: number) => (TL_W * s) / ANSWER_SECONDS;
function timeBar(id: string, y: number, parts: readonly number[], dim: readonly number[] = []): Draw {
  let at = TL_X;
  return parts.map((s, i) => {
    const x = at;
    at += sec(s);
    if (s === 0) return null;
    const name = PARTS[i]!;
    const letter = name[0]!.toUpperCase();
    const label = sec(s) >= 140 ? `${name}, ${s} s` : sec(s) >= 75 ? `${letter} ${s} s` : letter;
    return box(`${id}.${i}`, x + 1, y, sec(s) - 2, 54, label, { c: PART_TONES[i]!, size: 14, ...(dim.includes(i) ? { o: 0.3 } : {}) });
  });
}
const BEFORE_MIN = 40;
const AFTER_MIN = 18;
const WE_VERSION = "We noticed the nightly job was slow, so we rewrote the join and made it a lot faster.";
const I_VERSION = `I profiled the nightly job and found one join spilling to disk. I proposed broadcasting the small table, benchmarked both versions and walked the team through the results. Runtime fell from ${BEFORE_MIN} minutes to ${AFTER_MIN}.`;
const STORIES = ["slow pipeline fix", "schema disagreement", "missed launch date", "vague metrics project", "on-call incident", "pushed back on scope"];
const COMPETENCIES = ["ownership", "conflict", "ambiguity", "failure", "influence", "tech depth"];
const COVERS: readonly (readonly number[])[] = [
  [0, 5],
  [1, 4, 5],
  [0, 3],
  [2, 4],
  [2, 3, 5],
  [0, 1],
];
const COVERAGE = COMPETENCIES.map((_, c) => COVERS.filter((row) => row.includes(c)).length);

const star: Film = {
  slug: "behavioral-star",
  hook: "'Tell me about a time you disagreed with a technical decision.' You have about two minutes. Where should they go?",
  map: [
    ["Who was at dinner, what had to happen", "Situation and task", "Users"],
    ["Your scene, not someone else's part", "Your actions, with 'I'", "UserCheck"],
    ["How it turned out, what you learned", "Result and reflection", "TrendingUp"],
  ],
  scenes: [
    scene("Where the two minutes go", () => {
      const legend = chips("lg", 540, 132, PARTS, { size: 14, hot: { 0: "muted", 1: "sky", 2: "brand", 3: "good", 4: "violet" } });
      const labels = (n: number): Draw => [text("wl", 196, 202, "weak answer", { size: 16, wt: 600, a: "e" }), n > 1 ? text("sl", 196, 327, "strong answer", { size: 16, wt: 600, a: "e" }) : null];
      const axis: Draw = [
        line("tx", [TL_X, 384, TL_X + TL_W, 384], { c: "line", sw: 1.5 }),
        [0, 30, 60, 90, 120].map((s) => [line(`tk${s}`, [TL_X + sec(s), 384, TL_X + sec(s), 390], { c: "line", sw: 1.5 }), text(`tt${s}`, TL_X + sec(s), 404, s === 120 ? "120 s" : `${s}`, { size: 13, a: "m", c: "muted" })]),
      ];
      const actionStart = TL_X + sec(STRONG[0]! + STRONG[1]!);
      const actionShare = share(STRONG[2]!, ANSWER_SECONDS);
      const onAction = brace("ab", actionStart + 2, actionStart + sec(STRONG[2]!) - 2, 290, `${actionShare}% of the time: your actions`, { c: "brand", up: true });
      const all = [0, 1, 2, 3, 4];
      return [
        [`A weak answer spends ${WEAK[0]} seconds setting the scene, rushes through what was done, and runs out of time before saying what was learned.`, [legend, labels(1), timeBar("wk", 175, WEAK), axis]],
        [`A strong answer flips the weights: ${STRONG[0]} seconds of situation, ${STRONG[1]} on what you owned, and ${STRONG[2]} on your own actions, more than half of the two minutes.`, [legend, labels(2), timeBar("wk", 175, WEAK, all), timeBar("st", 300, STRONG), onAction, axis]],
        [`Then a result you can defend, with a number if you honestly have one, and ${STRONG[4]} seconds of reflection: what you learned or would change. That last line invites the follow-ups you prepared.`, [legend, labels(2), timeBar("wk", 175, WEAK, all), timeBar("st", 300, STRONG, [0, 1, 2]), axis]],
      ];
    }),
    scene("Say 'I', and know your numbers", () => {
      const panel = (id: string, x: number, title: string, body: string, c: Tone, look: "dash" | "soft"): Draw => [
        rect(id, x, 128, 400, 206, { c, look }),
        text(`${id}-h`, x + 20, 154, title, { size: 15, wt: 700, c }),
        text(`${id}-b`, x + 20, 188, body, { size: 17, w: 360 }),
      ];
      const we = panel("we", 60, "told with 'we'", WE_VERSION, "bad", "dash");
      const me = panel("me", 500, "told with 'I'", I_VERSION, "good", "soft");
      const verbs = chips("vb", 480, 372, ["profiled", "proposed", "benchmarked", "walked the team through"], { size: 15, hot: [0, 1, 2, 3], tone: "good" });
      const probes = chips("fq", 480, 424, ["How did you measure it?", "What did others think?", "What would you do differently?"], { size: 14, hot: [0, 1, 2], tone: "accent" });
      return [
        ["Here is the same story twice. Told with 'we', the interviewer cannot tell what you did, and 'a lot faster' gives them nothing to check.", we],
        [`Told with 'I', each action is yours and specific, and the result is a number you can defend: ${BEFORE_MIN} minutes down to ${AFTER_MIN}.`, [we, me, verbs]],
        ["Interviewers will probe. Know the detail behind every number, and prepare answers to the usual follow-ups.", [we, me, verbs, probes]],
      ];
    }),
    scene("A story bank covers the loop", () => {
      const m = matrix(
        "bk",
        STORIES.map(() => COMPETENCIES.map(() => null)),
        { x: 330, y: 150, cw: 90, ch: 38, gap: 4, rows: STORIES, cols: COMPETENCIES },
      );
      const hot = (rows: readonly number[], tone: (r: number) => Tone) => Object.fromEntries(rows.flatMap((r) => COVERS[r]!.map((c) => [`${r},${c}`, tone(r)] as const)));
      const marks = (rows: readonly number[], tone: (r: number) => Tone, dimRow?: (r: number) => boolean): Draw => rows.map((r) => COVERS[r]!.map((c) => dot(`bk-d${r}-${c}`, m.cx(c), m.cy(r), 7, tone(r), dimRow?.(r) ? 0.3 : undefined)));
      const counts: Draw = [text("bk-nl", 320, 424, "covered by", { size: 13, a: "e", c: "muted" }), COVERAGE.map((n, c) => text(`bk-n${c}`, m.cx(c), 424, `${n} stories`, { size: 13, a: "m", wt: 600, c: n >= 2 ? "good" : "bad" }))];
      const first = [0, 1, 2];
      const every = STORIES.map((_, r) => r);
      const brand = () => "brand" as const;
      const incident = STORIES.indexOf("on-call incident");
      const focus = (r: number): Tone => (r === incident ? "accent" : "brand");
      return [
        ["Six to eight stories cover most loops, because one good story answers several prompts. Map each story to the competencies it shows.", [m.draw({ hot: hot(first, brand) }), marks(first, brand)]],
        [`The on-call incident alone shows ${list(COVERS[incident]!.map((c) => COMPETENCIES[c]!.replace("tech depth", "technical depth")))}, so it can answer three different questions.`, [m.draw({ hot: hot(every, focus), dim: (r) => r !== incident }), marks(every, focus, (r) => r !== incident)]],
        [`Then read down the columns. Every competency is covered by at least ${Math.min(...COVERAGE)} stories, so a second question on conflict never forces you to retell the same story.`, [m.draw({ hot: hot(every, brand) }), marks(every, brand), counts]],
        ["Rehearse aloud with a timer, then cut the setup and expand the actions. A running work log keeps every number accurate.", [m.draw({ hot: hot(every, brand) }), marks(every, brand), counts, note("Rehearse aloud, timed, and keep a work log", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["'Tell me about a time...'", "Questions on conflict, failure or ambiguity", "Follow-ups that probe what you did"],
    use: "A STAR story from your story bank",
    how: ["Situation and task in under 20 seconds", "Most of the time on your actions, with 'I'", "A result you can defend, then a reflection", "Pick the story that fits the competency"],
  },
  check: {
    q: "In a two-minute behavioral answer, where should most of the time go?",
    options: ["The situation, so the interviewer understands the context", "Your own actions: what you did, how and why", "The result, repeated with every number you have"],
    answer: 1,
    why: "Interviewers assess you through your actions. Keep the setup short and say 'I' for what you did.",
  },
  keep: ["Short setup, long actions", "Say 'I' for what you did", "Six stories, every competency twice"],
};

/* ---------- Product case interviews ---------- */

const POPULATION = 2_000_000;
const PER_HOUSEHOLD = 2.5;
const ONLINE = [0.1, 0.2, 0.3] as const;
const ORDERS = [2, 3, 4] as const;
const DAYS = 30;
const HOUSEHOLDS = POPULATION / PER_HOUSEHOLD;
const estimate = (i: 0 | 1 | 2) => (HOUSEHOLDS * ONLINE[i] * ORDERS[i]) / DAYS;
const LOW = estimate(0);
const BASE = estimate(1);
const HIGH = estimate(2);
const ONLINE_SPREAD = ONLINE[2] / ONLINE[0];
const ORDER_SPREAD = ORDERS[2] / ORDERS[0];
const pctOf = (v: number) => `${Math.round(100 * v)}%`;
const LIMITS = { cancel: 0.5, latency: 100 } as const;
type Readout = { name: string; lift: number; lo: number; hi: number; cancel: number; latency: number };
const READOUTS: readonly Readout[] = [
  { name: "new checkout", lift: 3.1, lo: 1.2, hi: 5.0, cancel: 0.2, latency: 40 },
  { name: "free delivery banner", lift: 4.0, lo: 2.1, hi: 5.9, cancel: 0.9, latency: 10 },
  { name: "reorder button", lift: 1.0, lo: -0.8, hi: 2.8, cancel: 0.0, latency: 5 },
];
function decide(r: Readout): { verdict: string; tone: Tone } {
  if (r.cancel > LIMITS.cancel || r.latency > LIMITS.latency) return { verdict: "do not ship: guardrail", tone: "bad" };
  if (r.lo > 0) return { verdict: "ship", tone: "good" };
  if (r.hi < 0) return { verdict: "do not ship: hurts orders", tone: "bad" };
  return { verdict: "inconclusive", tone: "accent" };
}
const signed = (v: number) => (v > 0 ? `+${fixed(v, 1)}` : v < 0 ? `\u2212${fixed(-v, 1)}` : fixed(0, 1));

const productCase: Film = {
  slug: "product-case-interviews",
  hook: "How many grocery deliveries does a city get each day? And should the new checkout ship?",
  map: [
    ["Beans across times beans up", "A product of factors", "Calculator"],
    ["'Between 500 and 1,500'", "A low, base and high range", "Ruler"],
    ["What must not get worse", "Guardrail metrics", "ShieldAlert"],
  ],
  scenes: [
    scene("Size it as a product of factors", () => {
      const tree = graph(
        "ft",
        {
          root: { x: 480, y: 150, label: "deliveries a day", sub: `about ${int(BASE)}`, w: 220 },
          hh: { x: 175, y: 285, label: "households", sub: int(HOUSEHOLDS), w: 150 },
          online: { x: 400, y: 285, label: "share ordering online", sub: pctOf(ONLINE[1]), w: 200 },
          freq: { x: 620, y: 285, label: "orders a month", sub: `${ORDERS[1]}`, w: 160 },
          days: { x: 810, y: 285, label: "days a month", sub: `divide by ${DAYS}`, w: 150 },
          pop: { x: 100, y: 410, label: "people", sub: int(POPULATION), w: 130 },
          per: { x: 262, y: 410, label: "per household", sub: `divide by ${PER_HOUSEHOLD}`, w: 150 },
        },
        [["root", "hh"], ["root", "online"], ["root", "freq"], ["root", "days"], ["hh", "pop"], ["hh", "per"]],
        { size: 15, directed: false },
      );
      const ranges = table(
        "rg",
        ["assumption", "low", "base", "high"],
        [
          ["share ordering online", pctOf(ONLINE[0]), pctOf(ONLINE[1]), pctOf(ONLINE[2])],
          ["orders a month", `${ORDERS[0]}`, `${ORDERS[1]}`, `${ORDERS[2]}`],
          ["deliveries a day", int(LOW), int(BASE), int(HIGH)],
        ],
        { x: 130, y: 128, w: [300, 150, 150, 150], rh: 42, size: 16 },
      );
      const spread = bars("sp", { x: 130, y: 334, w: 640, h: 110, max: 6.6, labels: ["share online", "orders a month", "the estimate"], horizontal: true, labelW: 170, fmt: (v) => `${fixed(v, 1)}x`, size: 14, title: "high divided by low" });
      return [
        ["Restate the question first: grocery deliveries per day, in a city of 2 million people. Then split it into factors you can guess one at a time.", tree.draw({ show: ["root"], sub: { root: "?" } })],
        [`2 million people at ${PER_HOUSEHOLD} per household make ${int(HOUSEHOLDS)} households.`, tree.draw({ show: ["root", "hh", "pop", "per"], sub: { root: "?" }, hot: { hh: "brand" } })],
        [`Times ${Math.round(100 * ONLINE[1])} percent who order groceries online, times ${ORDERS[1]} orders a month, divided by ${DAYS} days: about ${int(BASE)} deliveries a day.`, tree.draw({ hot: { root: "good" } })],
        [`A single number hides the uncertainty, so give every guess a low, a base and a high value. Multiply the lows and the highs: from ${int(LOW)} to ${int(HIGH)} a day.`, ranges.draw({ hot: [2] })],
        [`Which guess matters most? The online share's high is ${num(ONLINE_SPREAD, 1)} times its low; for order frequency it is ${num(ORDER_SPREAD, 1)} times. Research the share first. Because the factors multiply, the answer's range is ${num(HIGH / LOW, 1)} times wide.`, [ranges.draw({ hot: { 0: "accent" } }), spread.draw([ONLINE_SPREAD, ORDER_SPREAD, HIGH / LOW], { c: "muted", hot: { 0: "accent", 2: "violet" } })]],
      ];
    }),
    scene("Fix the rule before the results", () => {
      const pre = cards(
        "pre",
        [
          { t: "primary metric", s: "orders per user", icon: "Target" },
          { t: "guardrail", s: `cancellations: at most +${LIMITS.cancel} points`, icon: "ShieldAlert" },
          { t: "guardrail", s: `p95 latency: at most +${LIMITS.latency} ms`, icon: "Timer" },
        ],
        { x: 48, y: 118, w: 864, h: 84, cols: 3, gap: 16, size: 17, subSize: 15, at: "left" },
      );
      const rule = graph(
        "rl",
        {
          rd: { x: 95, y: 300, label: "readout" },
          g: { x: 262, y: 300, label: "guardrail\nbroken?" },
          up: { x: 465, y: 300, label: "interval\nabove 0?" },
          dn: { x: 668, y: 300, label: "interval\nbelow 0?" },
          inc: { x: 845, y: 300, label: "inconclusive", tone: "accent" },
          no1: { x: 262, y: 412, label: "do not ship", tone: "bad" },
          yes: { x: 465, y: 412, label: "ship", tone: "good" },
          no2: { x: 668, y: 412, label: "do not ship", tone: "bad" },
        },
        [["rd", "g"], ["g", "no1", "yes"], ["g", "up", "no"], ["up", "yes", "yes"], ["up", "dn", "no"], ["dn", "no2", "yes"], ["dn", "inc", "no"]],
        { size: 15 },
      );
      return [
        ["Before any results arrive, write down three things: the primary metric, here orders per user, the guardrails that must not get worse, and the decision rule.", pre.draw()],
        ["The rule runs in order. A broken guardrail blocks the launch, whatever the primary metric says. Otherwise ship only when the whole interval sits above zero. Below zero, it hurts. An interval that straddles zero is inconclusive.", [pre.draw(), rule.draw({ flow: ["rd>g", "g>up", "up>dn"] })]],
      ];
    }),
    scene("Three readouts, three calls", () => {
      const fp = plot({ id: "fp", x: 250, y: 150, w: 420, h: 240, xd: [-2, 7], yd: [0.4, 3.6], xl: "lift in orders (%)" });
      const rowOf = (i: number) => READOUTS.length - i;
      const axes = fp.axes({ xt: [[-2, "\u22122"], [0, "0"], [2, "+2"], [4, "+4"], [6, "+6"]], yt: READOUTS.map((r, i) => [rowOf(i), r.name] as const), grid: false });
      const zero = fp.vline("z", 0, { c: "muted", label: "no effect" });
      const readout = (i: number): Draw => {
        const r = READOUTS[i]!;
        const call = decide(r);
        const y = rowOf(i);
        const broke = r.cancel > LIMITS.cancel;
        // An interval that straddles zero would put its label across the no-effect line, so it goes to the right instead.
        const straddles = r.lo < 0 && r.hi > 0;
        const place = straddles ? { dx: fp.px(r.hi) - fp.px(r.lift) + 12, dy: 0, a: "s" as const } : { dy: -20 };
        return [
          fp.series(`ci${i}`, [[r.lo, y], [r.hi, y]], { c: call.tone, sw: 4 }),
          fp.dot(`pt${i}`, r.lift, y, { c: call.tone, r: 8, label: `${signed(r.lift)}% [${signed(r.lo)}, ${signed(r.hi)}]`, ...place }),
          chip(`call${i}`, 800, fp.py(y), call.verdict, { c: call.tone, size: 15 }),
          text(`why${i}`, 800, fp.py(y) + 28, broke ? `cancellations +${fixed(r.cancel, 1)} pts, limit ${LIMITS.cancel}` : `cancellations +${fixed(r.cancel, 1)} pts, latency +${r.latency} ms`, { size: 13, a: "m", wt: 600, c: broke ? "bad" : "muted" }),
        ];
      };
      const [a, b, c] = READOUTS as readonly [Readout, Readout, Readout];
      return [
        [`New checkout: plus ${fixed(a.lift, 1)} percent, with an interval from plus ${fixed(a.lo, 1)} to plus ${fixed(a.hi, 1)}. Cancellations rose ${fixed(a.cancel, 1)} points and latency ${a.latency} milliseconds, both inside their limits. The whole interval is above zero: ship.`, [axes, zero, readout(0)]],
        [`Free delivery banner: the biggest lift, plus ${fixed(b.lift, 1)} percent, and its interval clears zero too. But cancellations rose ${fixed(b.cancel, 1)} points against a limit of ${LIMITS.cancel}. A broken guardrail blocks the launch: do not ship, and find out why people cancel.`, [axes, zero, readout(0), readout(1)]],
        [`Reorder button: plus ${fixed(c.lift, 1)} percent, but the interval runs from minus ${fixed(-c.lo, 1)} to plus ${fixed(c.hi, 1)}, so it includes zero. Inconclusive: extend the test, or ship only if it is cheap to reverse.`, [axes, zero, readout(0), readout(1), readout(2)]],
      ];
    }),
  ],
  spot: {
    see: ["An estimate asked with no data", "An experiment readout and a launch question", "A win on one metric, a loss on another"],
    use: "Factors with ranges, and a decision rule fixed in advance",
    how: ["Restate the goal; split the estimate into factors", "Give low, base and high; name the widest", "Fix the primary metric, guardrails and rule first", "Ship, block on a guardrail, or call it inconclusive"],
  },
  check: {
    q: "A test lifts orders by 2.0% (interval +0.4% to +3.6%). Cancellations rise 0.3 points (limit 0.5) and p95 latency rises 120 ms (limit 100). What is the call?",
    options: ["Ship: the whole interval is above zero", "Do not ship: the latency guardrail broke", "Inconclusive: run the test longer"],
    answer: 1,
    why: "Guardrails come first in the rule. 120 ms is past the 100 ms limit, so it does not ship, however good the lift looks.",
  },
  keep: ["State assumptions, give ranges, name the widest", "Fix metric, guardrails and rule before results", "A broken guardrail blocks a win"],
};

/* ---------- Remediation planning ---------- */

type StudyTopic = { name: string; mastery: number; retention: number; overdue: number; weight: number };
const STUDY: readonly StudyTopic[] = [
  { name: "sliding-window", mastery: 0.55, retention: 0.7, overdue: 3, weight: 3 },
  { name: "window-functions", mastery: 0.8, retention: 0.9, overdue: 0, weight: 3 },
  { name: "hypothesis-testing", mastery: 0.4, retention: 0.6, overdue: 10, weight: 2 },
  { name: "attention-transformers", mastery: 0.65, retention: 0.75, overdue: 1, weight: 3 },
  { name: "replication-queues", mastery: 0.3, retention: 0.5, overdue: 5, weight: 2 },
  { name: "kaplan-meier-survival", mastery: 0.5, retention: 0.8, overdue: 0, weight: 1 },
];
const BUDGET = 240;
const TOP_K = 4;
const priority = (t: StudyTopic) => t.weight * (1 - t.mastery) * (1 + t.overdue / 7) + 0.5 * (1 - t.retention);
function planFor(topics: readonly StudyTopic[]) {
  const ranked = [...topics].sort((a, b) => priority(b) - priority(a) || (a.name < b.name ? -1 : 1));
  const total = ranked.slice(0, TOP_K).reduce((s, t) => s + priority(t), 0);
  return ranked.map((t, i) => ({ ...t, p: priority(t), minutes: i < TOP_K ? Math.floor((BUDGET * priority(t)) / total + 0.5) : 0 }));
}
const PLAN = planFor(STUDY);
const MOCKED = "hypothesis-testing";
const MOCK_MASTERY = 0.7;
const REPLAN = planFor(STUDY.map((t) => (t.name === MOCKED ? { ...t, mastery: MOCK_MASTERY, overdue: 0 } : t)));
const spoken = (name: string) => name.replaceAll("-", " ");
const RANK_TONES: readonly Tone[] = ["brand", "violet", "sky", "accent"];

const remediation: Film = {
  slug: "remediation-planning",
  hook: "One week left and 240 minutes to spend. Which topics deserve them?",
  map: [
    ["Limited suitcase space", "A fixed time budget", "Package"],
    ["What the trip needs most", "Role weight", "Scale"],
    ["What you are likely to forget", "Low mastery, overdue reviews", "Hourglass"],
  ],
  scenes: [
    scene("Four inputs, one visible formula", () => {
      const inputs = table("in", ["topic", "mastery", "retention", "days overdue", "role weight"], STUDY.map((t) => [t.name, t.mastery, t.retention, t.overdue, t.weight]), { x: 110, y: 118, w: [260, 120, 120, 140, 120], rh: 34, size: 15 });
      const two = Object.fromEntries(STUDY.flatMap((t, r) => [[`${r},1`, fixed(t.mastery, 2)] as const, [`${r},2`, fixed(t.retention, 2)] as const]));
      const formula = rich("fm", 480, 392, ["priority = ", ["weight", "violet", 700], " \u00d7 (1 \u2212 ", ["mastery", "brand", 700], ") \u00d7 (1 + ", ["overdue", "accent", 700], " \u00f7 7) + 0.5 \u00d7 (1 \u2212 ", ["retention", "sky", 700], ")"], { size: 19 });
      const h = STUDY.find((t) => t.name === MOCKED)!;
      const row = STUDY.indexOf(h);
      const gapTerm = h.weight * (1 - h.mastery) * (1 + h.overdue / 7);
      const retTerm = 0.5 * (1 - h.retention);
      const worked = rich("fw", 480, 432, [`${h.weight} \u00d7 ${fixed(1 - h.mastery, 2)} \u00d7 (1 + ${h.overdue} \u00f7 7) + 0.5 \u00d7 ${fixed(1 - h.retention, 2)} = `, [fixed(gapTerm, 3), "brand", 700], " + ", [fixed(retTerm, 3), "sky", 700], " = ", [fixed(priority(h), 3), "ink", 700]], { size: 18 });
      return [
        ["Six topics, four numbers each: mastery, how well you know it; retention, how well it sticks; days overdue for review; and how much the topic weighs for your role. They stay separate.", inputs.draw({ vals: two })],
        ["A visible formula combines them. The mastery gap is multiplied by role weight, so a weak topic that matters for your role dominates. Each day overdue adds a seventh. Weak retention adds a smaller, separate term.", [inputs.draw({ vals: two, cols: { 1: "brand", 2: "sky", 3: "accent", 4: "violet" } }), formula]],
        [`Hypothesis testing: weight ${h.weight}, times a mastery gap of ${fixed(1 - h.mastery, 2)}, times 1 plus ${h.overdue} sevenths for ${h.overdue} overdue days, gives ${fixed(gapTerm, 3)}. Retention of ${fixed(h.retention, 2)} adds ${fixed(retTerm, 3)}. Priority ${fixed(priority(h), 3)}, the highest of the six.`, [inputs.draw({ vals: two, hot: [row] }), formula, worked]],
      ];
    }),
    scene("Rank, then split the time", () => {
      const rank = bars("rk", { x: 90, y: 124, w: 780, h: 230, max: 3.4, labels: PLAN.map((t) => t.name), horizontal: true, labelW: 230, fmt: (v) => fixed(v, 3), size: 15 });
      const vals = PLAN.map((t) => t.p);
      const topTones = Object.fromEntries(RANK_TONES.map((c, i) => [i, c] as const)) as Partial<Record<number, Tone>>;
      const sliding = PLAN.findIndex((t) => t.name === "sliding-window");
      const windows = PLAN.findIndex((t) => t.name === "window-functions");
      const wf = PLAN[windows]!;
      const top = PLAN.slice(0, TOP_K);
      let at = 90;
      const segments: Draw = top.map((t, i) => {
        const w = (780 * t.minutes) / BUDGET;
        const x = at;
        at += w;
        return box(`mb.${i}`, x + 1, 394, w - 2, 46, `${t.minutes} min`, { c: RANK_TONES[i]!, size: 15 });
      });
      const used = top.reduce((s, t) => s + t.minutes, 0);
      return [
        [`Compute all six and sort, highest first, breaking ties alphabetically: ${list(top.map((t) => `${spoken(t.name)} ${fixed(t.p, 3)}`))}.`, rank.draw(vals, { c: "muted", hot: topTones, dim: [4, 5] })],
        [`Window functions carries the same role weight as sliding window, ${wf.weight}, but mastery of ${fixed(wf.mastery, 2)} and no overdue review hold it to ${fixed(wf.p, 3)}. Comfortable topics drop out of the final week.`, rank.draw(vals, { c: "muted", hot: { [sliding]: "sky", [windows]: "accent" }, dim: PLAN.map((_, i) => i).filter((i) => i !== sliding && i !== windows) })],
        [`The top ${TOP_K} share ${BUDGET} minutes in proportion to priority: ${list(top.map((t) => t.minutes))} minutes, rounded half up${used === BUDGET ? `, adding up to ${BUDGET}` : ""}.`, [rank.draw(vals, { c: "muted", hot: topTones, dim: [4, 5] }), text("mbt", 90, 376, `${BUDGET} minutes, split by priority`, { size: 14, wt: 600, c: "muted" }), segments]],
      ];
    }),
    scene("Mock loop, update, recompute", () => {
      const loop = graph(
        "lp",
        {
          mock: { x: 480, y: 140, label: "mock loop", icon: "Users" },
          upd: { x: 760, y: 272, label: "update inputs", sub: "mastery, retention, overdue" },
          plan: { x: 480, y: 404, label: "recompute the plan" },
          prac: { x: 200, y: 272, label: "practice", sub: "top four, in proportion" },
        },
        [["mock", "upd", "", 0.25], ["upd", "plan", "", 0.25], ["plan", "prac", "", 0.25], ["prac", "mock", "", 0.25]],
        { size: 16 },
      );
      const rank = bars("rr", { x: 90, y: 124, w: 780, h: 250, max: 3.4, labels: REPLAN.map((t) => t.name), horizontal: true, labelW: 230, fmt: (v) => fixed(v, 3), size: 15 });
      const before = PLAN.find((t) => t.name === MOCKED)!;
      const after = REPLAN.find((t) => t.name === MOCKED)!;
      const idx = REPLAN.indexOf(after);
      const labels = REPLAN.map((t) => (t.minutes ? `${fixed(t.p, 3)}, ${t.minutes} min` : fixed(t.p, 3)));
      const was = text("was", rank.at(after.p) + 120, rank.mid(idx), `was ${fixed(before.p, 3)}`, { size: 14, wt: 600, c: "muted" });
      const limits = cards(
        "lm",
        [
          { t: "only your numbers", s: "it knows what you logged, nothing else", icon: "Database" },
          { t: "no data, no signal", s: "a topic never practiced shows no weakness", icon: "EyeOff" },
          { t: "not the whole loop", s: "communication and nerves are not in it", icon: "MessageSquare" },
        ],
        { x: 48, y: 180, w: 864, h: 170, cols: 3, gap: 16, size: 17, subSize: 15 },
      );
      return [
        ["The plan is never frozen. After each mock loop the inputs change: mastery from how you did, retention from your reviews, overdue days from the calendar. Then recompute.", loop.draw({ flow: ["mock>upd", "upd>plan", "plan>prac", "prac>mock"] })],
        [`Say the mock loop goes well on ${spoken(MOCKED)}: mastery rises to ${fixed(MOCK_MASTERY, 2)} and its review is done. Its priority falls from ${fixed(before.p, 3)} to ${fixed(after.p, 3)}, and the ${BUDGET} minutes regroup: ${spoken(REPLAN[0]!.name)} now gets ${REPLAN[0]!.minutes}.`, [rank.draw(REPLAN.map((t) => t.p), { c: "muted", hot: { [idx]: "good" }, dim: REPLAN.map((t, i) => (t.minutes ? -1 : i)).filter((i) => i >= 0), text: labels }), was]],
        ["Label the score honestly: a learning indicator, not a probability of being hired. It knows only the numbers it is given. A topic you never practiced shows no weakness at all, and communication and nerves appear nowhere in it.", [limits.draw(), note("A learning indicator, not a hiring probability", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A fixed amount of review time", "Many topics at uneven mastery", "Reviews piling up overdue"],
    use: "A transparent priority score and a proportional time split",
    how: ["p = w * (1 - mastery) * (1 + overdue / 7)", "p += 0.5 * (1 - retention)", "ranked = sorted(topics, key=lambda t: (-t.p, t.name))", "minutes = floor(240 * t.p / total + 0.5)"],
    code: true,
  },
  check: {
    q: "A topic has role weight 3, mastery 0.50, retention 1.00 and is 7 days overdue. What is its priority?",
    options: ["1.5", "3.0", "3.5"],
    answer: 1,
    why: "The gap term is 3 \u00d7 0.5 = 1.5, doubled by 1 + 7/7 = 2 to 3.0. Perfect retention adds nothing.",
  },
  keep: ["Weak and important beats comfortable", "Each overdue day adds a seventh", "A learning indicator, not a hiring prediction"],
};

export const career: Film[] = [capstone, star, productCase, remediation];
