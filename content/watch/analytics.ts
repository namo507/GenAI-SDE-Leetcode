/** Storyboards: data quality, funnels, metric trees, people metrics, cohorts, segments, privacy, charts and health data. */
import { bars, box, brace, bullets, cards, chip, crowd, dot, graph, lanes, line, matrix, note, plot, rect, rich, scene, stat, steps, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const hotMap = (keys: readonly string[], tone: Tone): Record<string, Tone> => Object.fromEntries(keys.map((k) => [k, tone]));

/* ---------- Data quality ---------- */

const orderRows = [[1, "u1", 25, "US"], [2, "u2", 30, "US"], [2, "u2", 30, "US"], [3, "u3", null, "DE"], [4, "u4", -5, "US"], [5, "u5", 27.5, null], [6, "u6", 31, "FR"], [7, "u7", 29, "US"], [8, "u8", 400, "US"], [9, "u9", 26, "DE"]];
const cleanAmounts = [25, 30, 27.5, 31, 29, 400, 26];
const dataQuality: Film = {
  slug: "data-quality-eda",
  hook: "One order of 400 dollars turns an average of 28 into 81. Would you have caught it?",
  map: [
    ["The duplicate receipt", "Duplicate rows", "Copy"],
    ["A price below zero", "A validity rule", "ShieldAlert"],
    ["The 400 dollar item", "An outlier to investigate", "TriangleAlert"],
  ],
  scenes: [
    scene("Profile before you trust", () => {
      const t = table("o", ["order", "user", "amount", "country"], orderRows, { x: 80, y: 126, w: [80, 70, 100, 100], rh: 30, size: 16 });
      const checks = ["duplicate rows: 1", "missing amount: 1", "missing country: 1", "negative amount: 1"];
      const profile = (n: number, hot: readonly number[] = []): Draw => checks.slice(0, n).map((k, i) => box(`p${i}`, 540, 140 + i * 58, 320, 44, k, { c: hot.includes(i) ? (i === 2 ? "accent" : "bad") : "muted", size: 17 }));
      return [
        ["Ten orders arrive. Before computing anything, profile them: duplicates, missing values and impossible values, one column at a time.", [t.draw(), profile(0)]],
        ["Order two appears twice. The pipeline loaded it two times. That is one exact duplicate row.", [t.draw({ hot: { 1: "accent", 2: "accent" } }), profile(1, [0])]],
        ["Order three has no amount, and order five has no country. A missing country does not make the amount wrong, so judge each column on its own.", [t.draw({ cell: { "3,2": "bad", "5,3": "accent" } }), profile(3, [1, 2])]],
        ["Order four has a negative amount. A domain rule says an order is never below zero, so this value is invalid.", [t.draw({ cell: { "4,2": "bad" } }), profile(4, [3])]],
        ["Each rule removes rows on purpose, and records why. Seven valid amounts remain, including order five.", [t.draw({ dim: [2, 3, 4], hot: { 5: "good" } }), profile(4), stat("clean", 700, 410, "7 clean rows", "each removal has a reason", "good", 30, 320)]],
      ];
    }),
    scene("Fences for outliers", () => {
      const wide = plot({ id: "w", x: 110, y: 200, w: 740, h: 110, xd: [0, 420], yd: [0, 1], xl: "order amount in dollars" });
      const zoom = plot({ id: "z", x: 110, y: 180, w: 700, h: 150, xd: [18, 40], yd: [0, 1], xl: "order amount, zoomed in" });
      const box50 = [
        rect("iqr", zoom.px(26.75), zoom.py(0.8), zoom.px(30.5) - zoom.px(26.75), zoom.py(0.2) - zoom.py(0.8), { c: "brand", look: "soft" }),
        line("med", [zoom.px(29), zoom.py(0.8), zoom.px(29), zoom.py(0.2)], { c: "brand", sw: 3 }),
        text("q1", zoom.px(26.75), zoom.py(0.8) - 14, "Q1 26.75", { size: 14, a: "m", wt: 600, c: "brand" }),
        text("q3", zoom.px(30.5), zoom.py(0.8) - 14, "Q3 30.50", { size: 14, a: "m", wt: 600, c: "brand" }),
        text("md", zoom.px(29), zoom.py(0.2) + 16, "median 29", { size: 14, a: "m", wt: 600, c: "brand" }),
      ];
      const zoomDots = [cleanAmounts.filter((a) => a < 40).map((a, i) => zoom.dot(`a${i}`, a, 0.5, { c: "ink", r: 8 })), chip("far", 862, zoom.py(0.5), "400 →", { c: "bad", size: 16 })];
      const fences = [zoom.vline("lo", 21.12, { c: "accent", label: "fence 21.12" }), zoom.vline("hi", 36.12, { c: "accent", label: "fence 36.12" })];
      return [
        ["Six of the clean amounts sit between twenty-five and thirty-one dollars. One is four hundred. On a full axis, the normal orders squeeze into one corner.", [wide.axes({ xt: [0, 100, 200, 300, 400] }), cleanAmounts.map((a, i) => wide.dot(`a${i}`, a, 0.5, { c: a > 40 ? "bad" : "ink", r: 8, ...(a > 40 ? { label: "400" } : {}) }))]],
        ["Zoom in. The middle half of the amounts runs from twenty-six seventy-five to thirty fifty. That box is the interquartile range, three seventy-five wide.", [zoom.axes({ xt: [20, 25, 30, 35, 40] }), box50, zoomDots]],
        ["Fences sit one and a half box widths beyond each edge: twenty-one twelve and thirty-six twelve. Anything outside is flagged. Four hundred is far outside.", [zoom.axes({ xt: [20, 25, 30, 35, 40] }), box50, fences, zoomDots]],
      ];
    }),
    scene("One value drags the mean", () => {
      const b = bars("m", { x: 220, y: 180, w: 520, h: 210, max: 90, labels: ["mean, all seven", "mean without 400", "median"], fmt: (v) => v.toFixed(2) });
      const all = [81.21, 28.08, 29];
      const tones = { 0: "bad", 1: "brand", 2: "good" } as const;
      return [
        ["The mean of all seven amounts is eighty-one twenty-one. Without the four hundred, it is twenty-eight oh eight. One value nearly tripled the average.", b.draw([81.21, 28.08, null], { hot: tones })],
        ["The median is twenty-nine either way. That is why skewed metrics report a median, or the mean both with and without the outliers.", b.draw(all, { hot: tones })],
        ["Never delete an outlier blindly. Four hundred may be a typo, or your best customer. Investigate it first, then decide.", [b.draw(all, { hot: tones }), note("Flag, investigate, then decide", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A new dataset or a new pipeline run", "A metric that jumped overnight", "A mean that disagrees with the median"],
    use: "A data profile before any analysis",
    how: ["Count rows, duplicates and missing values", "Check domain rules: ranges and allowed values", "Flag outliers with IQR fences", "Record every cleaning rule and its row count"],
  },
  check: {
    q: "The mean order value doubled overnight, but the median did not move. What is the most likely cause?",
    options: ["Every customer spent twice as much", "A few extreme values, such as a test order or a typo", "The median was computed wrong"],
    answer: 1,
    why: "The median resists extreme values. A mean that moves alone points at a small number of extreme rows.",
  },
  keep: ["Profile first: duplicates, missing, invalid, outliers", "IQR fences: Q1 − 1.5 IQR and Q3 + 1.5 IQR", "Investigate outliers before dropping them"],
};

/* ---------- Funnels ---------- */

const funnelTimes = [[1, 2, 3, 4], [1, 5, 0, 0], [2, 3, 9, 0], [1, 0, 0, 0], [0, 2, 0, 0], [1, 0, 0, 2], [3, 4, 6, 8], [1, 3, 2, 0]];
const funnels: Film = {
  slug: "metrics-funnels",
  hook: "Seven people visit and two buy. But which steps count, and in what order?",
  map: [
    ["Gates in a row", "Ordered funnel steps", "Route"],
    ["Climbing the fence", "Entering mid-funnel", "TriangleAlert"],
    ["Counting at each gate", "Distinct users per step", "Users"],
  ],
  scenes: [
    scene("Walk each user through the gates", () => {
      const m = matrix("f", funnelTimes.map((r) => r.map((v) => (v ? `day ${v}` : ""))), { x: 250, y: 150, cw: 120, ch: 30, gap: 5, size: 15, rows: ["u1", "u2", "u3", "u4", "u5", "u6", "u7", "u8"], cols: ["visit", "signup", "activate", "purchase"] });
      const has = (r: number, c: number) => (funnelTimes[r]?.[c] ?? 0) > 0;
      const counted = ["0,0", "0,1", "0,2", "0,3", "1,0", "1,1", "2,0", "2,1", "2,2", "3,0", "5,0", "6,0", "6,1", "6,2", "6,3", "7,0", "7,1"];
      const skipped = ["4,1", "5,3", "7,2"];
      const all = { ...hotMap(counted, "good"), ...hotMap(skipped, "bad") };
      return [
        ["Eight users, four gates in a fixed order: visit, sign up, activate, purchase. Each cell shows the day a user took that step.", m.draw({ show: has })],
        ["Walk each user through the gates in order. A step counts only after the step before it. User one passes all four. User two stops after signing up.", m.draw({ show: has, hot: hotMap(counted.filter((k) => k.startsWith("0,") || k.startsWith("1,")), "good") })],
        ["User five signed up without ever visiting, so never entered. User six went from visit straight to purchase. User eight activated before signing up, so the order rule stops them.", m.draw({ show: has, hot: all })],
        ["Count the users at each gate: seven visit, five sign up, three activate, and two purchase.", [m.draw({ show: has, hot: all }), ["7", "5", "3", "2"].map((v, c) => text(`tot${c}`, m.left(c) + 60, m.bottom + 24, `${v} users`, { size: 17, wt: 700, a: "m", c: "brand" }))]],
      ];
    }),
    scene("Two kinds of conversion", () => {
      const b = bars("fb", { x: 120, y: 150, w: 560, h: 260, max: 7, labels: ["visit", "signup", "activate", "purchase"], horizontal: true, labelW: 110, fmt: (v) => `${v} users` });
      const counts = [7, 5, 3, 2];
      const stepChips = ["step 71.4%", "step 60.0%", "step 66.7%"].map((l, i) => chip(`s${i}`, 800, b.mid(i + 1), l, { c: "accent", size: 15 }));
      return [
        ["Draw each gate as a bar. A bar holds the users who made it that far.", b.draw(counts)],
        ["Step conversion divides by the gate just before. Seventy-one percent of visitors sign up, sixty percent of those activate, and sixty-seven percent of those buy.", [b.draw(counts), stepChips]],
        ["Overall conversion divides by the first gate: two of seven, about twenty-nine percent. Report both, and always say which one you mean.", [b.draw(counts, { hot: { 0: "brand", 3: "good" }, soft: true }), stepChips, note("Overall: 2 of 7 visitors buy = 28.6%", "good")]],
      ];
    }),
    scene("Definitions change the numbers", () => {
      const t = table("d", ["step", "in order", "any order"], [["visit", 7, 7], ["signup", 5, 5], ["activate", 3, 4], ["purchase", 2, 2]], { x: 110, y: 170, w: [140, 120, 130], rh: 46, size: 18 });
      const rules = bullets("r", ["Must steps happen in order?", "Within what time window?", "Count each user once?", "Exclude test accounts?"], { x: 560, y: 190, w: 340, size: 17, icon: "Search" });
      return [
        ["Drop the order rule, and user eight's early activation counts. Activations go from three to four, though nobody behaved differently.", t.draw({ hot: { 2: "accent" } })],
        ["Every funnel hides choices like these. Write them down next to the metric, before anyone reads the number.", [t.draw({ hot: { 2: "accent" } }), rules.draw()]],
      ];
    }),
  ],
  spot: {
    see: ["Sign-up, onboarding or checkout flows", "'Where do users drop off?'", "Two dashboards disagree on conversion"],
    use: "An ordered funnel with written rules",
    how: ["Sort events per user by time", "Walk the steps: first match after the previous step", "Count distinct users per step", "Report step and overall conversion"],
  },
  check: {
    q: "A user buys without ever visiting the landing page, because they came from an email. In a strict visit-first funnel, do they count as a purchase?",
    options: ["Yes, a purchase is a purchase", "No, they never passed the first gate", "Only if they visit the page later"],
    answer: 1,
    why: "A strict funnel counts only users who pass every earlier step in order. Track email entries in their own funnel if they matter.",
  },
  keep: ["A funnel counts users through ordered steps", "Step conversion divides by the previous step", "Order, window and dedup rules move the number"],
};

/* ---------- Metric trees ---------- */

const kpi: Film = {
  slug: "kpi-root-cause",
  hook: "Revenue fell 13 percent this week. Where do you even start?",
  map: [
    ["Money at the lemonade stand", "Revenue, the KPI", "DollarSign"],
    ["Walkers × buyers × price", "A tree of driver metrics", "GitBranch"],
    ["The corner whose sign blew away", "The segment that moved", "MapPin"],
  ],
  scenes: [
    scene("Break revenue into drivers", () => {
      const g = graph(
        "t",
        {
          rev: { x: 480, y: 160, label: "revenue", sub: "64,600 → 55,920", w: 250, h: 66 },
          users: { x: 190, y: 340, label: "users", sub: "24,000 → 24,400", w: 230, h: 66 },
          conv: { x: 480, y: 340, label: "conversion", sub: "5.08% → 4.42%", w: 230, h: 66 },
          aov: { x: 770, y: 340, label: "order value", sub: "52.95 → 51.87", w: 230, h: 66 },
        },
        [["rev", "users"], ["rev", "conv"], ["rev", "aov"]],
        { size: 18 },
      );
      const times = [text("m1", 335, 340, "×", { size: 26, wt: 700, a: "m", c: "muted" }), text("m2", 625, 340, "×", { size: 26, wt: 700, a: "m", c: "muted" })];
      const drop = chip("d", 690, 160, "−13.4%", { c: "bad", size: 18 });
      return [
        ["Revenue fell from sixty-four thousand six hundred to fifty-five thousand nine hundred twenty. Down thirteen percent. That number starts a meeting, but it explains nothing yet.", [g.draw({ hide: ["users", "conv", "aov"], hot: { rev: "bad" } }), drop]],
        ["Revenue is users times conversion times order value. Users went up a little, so they cannot explain a drop.", [g.draw({ hot: { rev: "bad", users: "good" } }), times, drop]],
        ["Conversion fell from about five point one to four point four percent: the biggest mover. Order value slipped a little.", [g.draw({ hot: { rev: "bad", users: "good", conv: "bad", aov: "accent" }, hotEdges: ["rev>conv"] }), times, drop]],
      ];
    }),
    scene("Logs turn a product into a sum", () => {
      const p = plot({ id: "lg", x: 200, y: 200, w: 560, h: 210, xd: [0, 3], yd: [-20, 100], yl: "share of the drop" });
      const share = [["users", -11.5, "good"], ["conversion", 97.2, "bad"], ["order value", 14.2, "accent"]] as const;
      const frame = (n: number): Draw => [
        rich("f", 480, 136, [["ln(R₂/R₁)", "ink", 600], " = ", ["ln(U₂/U₁)", "good", 600], " + ", ["ln(C₂/C₁)", "bad", 600], " + ", ["ln(A₂/A₁)", "accent", 600]], { size: 20 }),
        p.axes({ yt: [[-20, "−20%"], [0, "0"], [50, "50%"], [100, "100%"]] }),
        p.hline("zero", 0, { c: "line", dash: false, sw: 1.5 }),
        share.map(([l], i) => text(`bl${i}`, p.px(i + 0.5), p.bottom + 18, l, { size: 15, a: "m", wt: 600 })),
        share.slice(0, n).map(([, v, c], i) => p.bar(`b${i}`, i + 0.22, i + 0.78, v, { c, from: 0, label: `${v < 0 ? "−" : ""}${Math.abs(v)}%` })),
      ];
      return [
        ["Revenue is a product, so its logarithm is a sum. The log change in revenue splits exactly into the log changes of its three drivers.", frame(0)],
        ["Conversion explains ninety-seven percent of the drop. Order value adds fourteen. Users pushed the other way, minus eleven and a half, so the shares add up to one hundred.", [frame(3), note("Follow the biggest share: conversion", "bad")]],
      ];
    }),
    scene("Split the driver by segment", () => {
      const t = table("pl", ["platform", "revenue change", "conversion"], [["web", "+500", "5.0% → 5.0%"], ["iOS", "−9,360", "6.0% → 4.0%"], ["Android", "+180", "4.0% → 4.0%"]], { x: 110, y: 180, w: [140, 170, 190], rh: 52, size: 18 });
      const big = stat("ios", 760, 250, "108%", "of the drop comes from iOS", "bad", 40, 240);
      return [
        ["Now split conversion by platform. Web and Android held steady. iOS fell from six percent to four.", t.draw({ hot: { 1: "bad" } })],
        ["iOS lost nine thousand three hundred sixty in revenue, more than the whole drop, while the others grew a little. Its order value stayed at sixty. A rate change, not a shift in mix.", [t.draw({ hot: { 1: "bad" } }), big]],
        ["The question is now specific: what changed in the iOS purchase path this week? Check releases and event tracking first.", [t.draw({ hot: { 1: "bad" } }), big, note("Check iOS releases and tracking first", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["'Why did the KPI drop?'", "A metric that is a product or ratio of others", "Segments, one of which may explain the move"],
    use: "A metric tree, then a segment split",
    how: ["Write the KPI as a product of drivers", "Attribute the change with log shares", "Split the biggest driver by segment", "Separate rate changes from mix changes"],
  },
  check: {
    q: "Overall conversion fell, but conversion within every platform stayed flat. What happened?",
    options: ["Tracking broke on every platform", "Traffic shifted toward a lower-converting platform", "Order value fell"],
    answer: 1,
    why: "If every segment's rate is flat, the overall rate can still fall when traffic moves to segments with lower rates. That is a mix effect.",
  },
  keep: ["Write the KPI as a tree of drivers", "Logs split a product into additive shares", "Then split by segment: rate or mix?"],
};

/* ---------- People metrics ---------- */

const salesStaff: readonly (readonly [string, number, number, "" | "voluntary" | "let go"])[] = [
  ["E01", 0, 6, ""],
  ["E02", 0, 1.3, "voluntary"],
  ["E03", 0, 4, "voluntary"],
  ["E04", 1, 6, ""],
  ["E05", 0, 4.47, "let go"],
  ["E06", 0, 6, ""],
  ["E13", 0, 6, ""],
  ["E14", 0, 6, ""],
];
const attrition: Film = {
  slug: "people-metrics-attrition",
  hook: "Two people quit Sales this half year. Is that a lot?",
  map: [
    ["Members who quit", "Exits in the period", "UserX"],
    ["Members to begin with", "Average headcount", "Users"],
    ["Joined last week", "Too new to judge", "UserPlus"],
  ],
  scenes: [
    scene("Who could have left?", () => {
      const l = lanes("hc", { t: [0, 6], lanes: salesStaff.map(([e]) => e), x: 200, w: 620, y: 140, lh: 34, labelW: 80, size: 15 });
      const ticks = [[0, "Jan"], [1, "Feb"], [2, "Mar"], [3, "Apr"], [4, "May"], [5, "Jun"], [6, "Jul 1"]] as const;
      const spans = salesStaff.map(([e, from, to, exit], i) => l.span(e, i, from, to, "", { c: exit === "let go" ? "bad" : exit ? "accent" : "brand" }));
      const exits = salesStaff.map(([e, , to, exit], i) => (exit ? [l.event(e, i, to, "", { c: exit === "let go" ? "bad" : "accent" }), text(`x${e}`, l.px(to) + 16, l.mid(i), exit, { size: 14, wt: 600, c: exit === "let go" ? "bad" : "accent" })] : null));
      const cursors = [l.cursor(0, "7 on Jan 1", "brand", "c0"), l.cursor(6, "5 on Jun 30", "brand", "c6")];
      return [
        ["Eight people worked in Sales at some point in the first half of 2026. Each bar shows when they were employed.", [l.base(ticks), spans]],
        ["On January first, seven were employed. On June thirtieth, five. The average headcount for the period is six.", [l.base(ticks), spans, cursors, note("Average headcount: (7 + 5) / 2 = 6", "brand")]],
        ["Three people left. Two chose to go, and one was let go. Voluntary attrition is two exits over an average of six people: thirty-three percent for the half year.", [l.base(ticks), spans, exits, note("Voluntary rate: 2 / 6 = 33.3%", "accent")]],
      ];
    }),
    scene("Small groups swing", () => {
      const b = bars("cmp", { x: 150, y: 190, w: 660, h: 210, max: 80, labels: ["Sales, half year", "Sales, yearly", "Engineering, half year", "Engineering, yearly"], fmt: (v) => `${v.toFixed(1)}%` });
      const vals = [33.3, 66.7, 16.7, 33.3];
      return [
        ["Annualize with the simple rule: times twelve, over six months. Sales becomes sixty-seven percent a year. Engineering, also six people on average, lost one person: seventeen percent, or thirty-three a year.", b.draw(vals, { hot: { 0: "accent", 1: "accent", 2: "sky", 3: "sky" } })],
        ["In a group of six, one person moves the rate by seventeen points. Show counts next to rates, use rolling twelve-month windows for trends, and hold back very small groups.", [b.draw(vals, { hot: { 0: "accent", 1: "accent", 2: "sky", 3: "sky" } }), note("One exit in a team of six = 17 points", "accent")]],
      ];
    }),
    scene("Who belongs in the count", () => {
      const c = cards(
        "e",
        [
          { t: "Left on Dec 31, 2025", s: "not in January headcount, and not an exit in 2026", icon: "CalendarDays", c: "muted" },
          { t: "Hired in 2025", s: "one left within a year, one stayed a full year", icon: "UserPlus", c: "accent" },
          { t: "Hired in November 2025", s: "too new to judge: left out of the denominator", icon: "Hourglass", c: "sky" },
        ],
        { x: 70, y: 150, w: 820, h: 200, size: 18, subSize: 15 },
      );
      return [
        ["Edge cases decide the number. Someone who left on December thirty-first is neither in January's headcount nor an exit this year. Count them once, not twice.", c.draw({ show: 1 })],
        ["First-year attrition for 2025 hires: one left within a year, and one completed a year. The third joined in November and has not had a full year, so they are left out, not counted as staying.", c.draw()],
        ["So first-year attrition is one of two, fifty percent, from very few people. Agree on the definitions with HR before you publish.", [c.draw(), note("First-year attrition: 1 of 2 eligible hires", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Headcount or turnover dashboards", "'Is attrition in this team too high?'", "Effective-dated HR records"],
    use: "Exits divided by average headcount",
    how: ["Define population, exit types, period and snapshot rule", "Build headcount from effective-dated history", "Rate = exits / average headcount", "Show counts, hold back small groups"],
  },
  check: {
    q: "A team of 4 loses 1 person this quarter. A dashboard shows 25% quarterly attrition, 100% annualized. What is the best response?",
    options: ["Escalate: everyone will be gone within a year", "Report the count with the rate, and use a rolling 12-month window for small teams", "Remove the team from every report"],
    answer: 1,
    why: "Small denominators swing wildly. Counts plus rolling windows give a fair picture without false alarms.",
  },
  keep: ["Attrition = exits / average headcount", "Use effective-dated history, not today's snapshot", "Small teams need counts and rolling windows"],
};

/* ---------- Cohorts ---------- */

const cohortUsers: readonly (readonly [string, number, readonly number[]])[] = [
  ["u1", 0, [0, 1, 2]],
  ["u2", 0, [0, 1]],
  ["u3", 0, [0]],
  ["u4", 0, [0]],
  ["u5", 1, [1, 2]],
  ["u6", 1, [1, 2]],
  ["u7", 1, [1]],
  ["u8", 2, [2]],
  ["u9", 2, [2]],
];
const cohortTone: readonly Tone[] = ["brand", "accent", "violet"];
const cohorts: Film = {
  slug: "cohort-retention",
  hook: "Retention looks flat. Is every new group of users really staying the same?",
  map: [
    ["January's new runners", "A signup cohort", "Users"],
    ["Still running in March?", "Retention k weeks later", "Repeat"],
    ["A big new class", "Mix that hides decay", "Layers"],
  ],
  scenes: [
    scene("Line the cohorts up by age", () => {
      const x0 = 330;
      const cw = 100;
      const ch = 26;
      const cx = (c: number) => x0 + c * (cw + 10);
      const ry = (r: number) => 150 + r * (ch + 8);
      const grid = (aligned: boolean): Draw => [
        cohortUsers.map(([u, s], r) => text(`u${r}`, x0 - 16, ry(r) + ch / 2, `${u}, joined week ${s}`, { size: 15, a: "e", c: cohortTone[s]! })),
        [0, 1, 2].map((c) => text(`h${c}`, cx(c) + cw / 2, 132, aligned ? `${c} ${c === 1 ? "week" : "weeks"} in` : `week ${c}`, { size: 15, wt: 600, a: "m", c: "muted" })),
        cohortUsers.map(([, s, weeks], r) => weeks.map((w) => rect(`a${r}-${w}`, cx(aligned ? w - s : w), ry(r), cw, ch, { c: cohortTone[s]!, look: "soft", r: 5 }))),
      ];
      const counts = [
        ["W0: 4, 2, 1", 1.5, 0],
        ["W1: 3, 2, ?", 5, 1],
        ["W2: 2, ?, ?", 7.5, 2],
      ] as const;
      return [
        ["Nine users. Each row shows the weeks in which a user was active. Four joined in week zero, three in week one, and two in week two.", grid(false)],
        ["Slide every row so it starts at the user's own signup week. Now the columns mean weeks since joining, and users of different ages line up.", grid(true)],
        ["Count the active users per cohort and column. Cohort W zero has four in its first week, two a week later, and one after two weeks.", [grid(true), counts.map(([l, r, s]) => text(`n${s}`, 690, ry(r) + ch / 2, l, { size: 18, wt: 700, c: cohortTone[s]!, mono: true }))]],
      ];
    }),
    scene("Read the triangle", () => {
      const m = matrix("r", [["100%", "50%", "25%"], ["100%", "67%", "-"], ["100%", "-", "-"]], { x: 340, y: 180, cw: 140, ch: 62, gap: 8, size: 22, rows: ["W0, 4 users", "W1, 3 users", "W2, 2 users"], cols: ["week 0", "week 1", "week 2"] });
      return [
        ["Divide each count by the cohort size. A row follows one cohort as it ages: one hundred, fifty, then twenty-five percent for W zero.", m.draw({ hot: { "0,0": "brand", "0,1": "brand", "0,2": "brand" } })],
        ["A column compares cohorts at the same age. After one week, W one kept sixty-seven percent, against fifty for W zero. The newer cohort is doing better.", m.draw({ hot: { "0,1": "accent", "1,1": "good" } })],
        ["The empty corner has not happened yet. Print a dash, not zero percent, or the newest cohorts look as if everyone left.", m.draw({ hot: { "1,2": "accent", "2,1": "accent", "2,2": "accent" } })],
        ["A single blended number mixes ages. Five of nine users were active in week two, fifty-six percent, partly because two of them had just joined.", [m.draw(), note("Blended: 5 of 9 active in week 2, all ages mixed", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["'Is retention getting better?'", "Fast growth changing the mix of new and old users", "Subscription, app or course activity logs"],
    use: "A cohort retention table",
    how: ["Cohort = first active period", "Offset k = active period − cohort period", "Count distinct users per cohort and k", "Divide by cohort size; leave future cells blank"],
  },
  check: {
    q: "The overall weekly active rate is rising, but every cohort's week-4 retention is falling. How can both be true?",
    options: ["They cannot; one number is wrong", "Many users joined recently, and new users are nearly all active in their first week", "Retention is measured in the wrong unit"],
    answer: 1,
    why: "Growth fills a blended number with brand-new users. Cohorts compare users at the same age and expose the decay.",
  },
  keep: ["Group users by their start period", "Rows follow a cohort, columns compare ages", "Unobserved cells are unknown, not zero"],
};

/* ---------- RFM ---------- */

const rfmRows = [
  ["c01", 3, 12, 980, 3, 3, 3, "Champions"],
  ["c02", 40, 9, 720, 2, 3, 3, "Loyal"],
  ["c03", 95, 8, 650, 1, 3, 3, "Loyal"],
  ["c04", 7, 2, 90, 3, 1, 1, "Promising"],
  ["c05", 120, 1, 30, 1, 1, 1, "Hibernating"],
  ["c06", 15, 5, 410, 3, 2, 2, "Promising"],
  ["c07", 60, 3, 150, 2, 2, 2, "Promising"],
  ["c08", 2, 7, 560, 3, 3, 3, "Champions"],
  ["c09", 200, 2, 300, 1, 2, 2, "At risk"],
  ["c10", 30, 1, 45, 2, 1, 1, "Promising"],
];
const rfm: Film = {
  slug: "segmentation-rfm",
  hook: "Ten customers, one marketing budget. Who gets a thank-you, and who gets a reminder?",
  map: [
    ["Came in lately?", "Recency", "Clock"],
    ["Comes often?", "Frequency", "Repeat"],
    ["Spends a lot?", "Monetary value", "Coins"],
  ],
  scenes: [
    scene("Three scores per customer", () => {
      const t = table("rf", ["customer", "days since", "orders", "spend", "R", "F", "M", "segment"], rfmRows, { x: 100, y: 128, w: [90, 100, 80, 80, 50, 50, 50, 140], rh: 30, size: 16 });
      return [
        ["Ten customers. For each one: days since the last order, the number of orders, and the total spend.", t.draw({ hideCols: [4, 5, 6, 7] })],
        ["Rank customers on each column and cut the ranks into thirds. Recency is reversed: fewer days since the last order earns a higher score.", t.draw({ hideCols: [5, 6, 7], cols: { 4: "brand" } })],
        ["Frequency and money are scored the same way. Customer one ordered three days ago, twelve times, for nine hundred eighty dollars: three, three, three.", t.draw({ hideCols: [7], cols: { 4: "brand", 5: "accent", 6: "good" }, hot: { 0: "good" } })],
        ["Rules over the three scores give each customer a segment name that marketing can act on today.", t.draw({ cols: { 7: "violet" } })],
      ];
    }),
    scene("Each segment gets its own message", () => {
      const segs = [
        { t: "Champions", s: "R 3, F 3", c: "good" as Tone, who: ["c01", "c08"], act: "thank them, ask for reviews" },
        { t: "Loyal", s: "F 3, older", c: "brand" as Tone, who: ["c02", "c03"], act: "early access and perks" },
        { t: "Promising", s: "recent, few orders", c: "sky" as Tone, who: ["c04", "c06", "c07", "c10"], act: "nudge a next order" },
        { t: "At risk", s: "R 1, F 2 or more", c: "accent" as Tone, who: ["c09"], act: "win-back offer now" },
        { t: "Hibernating", s: "R 1, F 1", c: "muted" as Tone, who: ["c05"], act: "cheap reminder, or let go" },
      ];
      const c = cards("sg", segs, { x: 60, y: 130, w: 840, h: 90, cols: 5, size: 18, subSize: 14 });
      const who = (n: number): Draw => segs.slice(0, n).map((s, i) => s.who.map((m, j) => chip(`w${i}-${j}`, c.mid(i), 256 + j * 36, m, { c: s.c, size: 15, mono: true })));
      const acts = segs.map((s, i) => text(`act${i}`, c.mid(i), 418, s.act, { size: 15, a: "m", wt: 600, w: 150, c: s.c }));
      return [
        ["Recent and frequent: Champions, customers one and eight. Frequent but less recent: Loyal.", [c.draw({ show: 2 }), who(2)]],
        ["Recent but not yet frequent: Promising. Once frequent, now quiet: At risk. Quiet and never frequent: Hibernating.", [c.draw(), who(5)]],
        ["Each segment gets a different message. Thank the champions. Send the at-risk customer a win-back offer before they are gone.", [c.draw(), who(5), acts]],
      ];
    }),
    scene("Prove the message worked", () => {
      const held = [3, 17, 24, 36];
      const people = crowd("cr", 40, { x: 200, y: 190, cols: 10, gap: 44, r: 12 });
      const groups = [box("sent", 690, 170, 210, 70, "36 get the offer", { c: "accent", size: 18 }), box("hold", 690, 262, 210, 70, "4 held out", { c: "muted", size: 18 })];
      const view = people.draw({ tone: (i) => (held.includes(i) ? "muted" : "accent"), hollow: (i) => held.includes(i) });
      return [
        ["Before the campaign, hold back a random tenth of each segment. They get no message at all.", [view, groups]],
        ["Afterwards, compare how many came back in each group. The difference is the campaign's effect. Without a holdout, you also count people who would have come back anyway.", [view, groups, note("Effect = return rate when sent − return rate when held out", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Marketing needs segments today, not a model next quarter", "Order history per customer", "'Who should get which message?'"],
    use: "RFM scores and segment rules",
    how: ["Recency, frequency and money per customer", "Score each into thirds or fifths (NTILE)", "Map score patterns to named segments", "Keep a random holdout to measure the effect"],
  },
  check: {
    q: "A customer ordered 10 times last year but nothing in the last 6 months. Which segment fits best?",
    options: ["Champions", "At risk", "Promising"],
    answer: 1,
    why: "High frequency with low recency is the at-risk pattern: a valuable customer who is drifting away.",
  },
  keep: ["RFM: recency, frequency, money", "Score patterns become named segments", "Measure every campaign against a holdout"],
};

/* ---------- Confidential reporting ---------- */

const respondents = [[12, 3, 9], [7, 8, 2], [15, 6, 11]];
const cascade = ["0,1", "1,2", "0,2", "1,0", "0,0", "2,1", "2,2"];
const people7 = [[34, "29201", "F"], [36, "29205", "F"], [38, "29209", "F"], [52, "29201", "M"], [57, "29212", "M"], [41, "29630", "F"], [45, "29631", "M"]];
const general7 = [["30-39", "292**", "F", 3], ["30-39", "292**", "F", 3], ["30-39", "292**", "F", 3], ["50-59", "292**", "M", 2], ["50-59", "292**", "M", 2], ["40-49", "296**", "F", 1], ["40-49", "296**", "M", 1]];
const confidential: Film = {
  slug: "confidential-reporting",
  hook: "You hid every small number. Can someone still work them out?",
  map: [
    ["Hiding groups under five", "Primary suppression", "EyeOff"],
    ["Subtracting from the total", "A differencing attack", "Calculator"],
    ["Hiding extra groups", "Complementary suppression", "Shield"],
  ],
  scenes: [
    scene("Hiding small cells is not enough", () => {
      const m = matrix("s", respondents, { x: 250, y: 170, cw: 120, ch: 62, gap: 8, size: 24, rows: ["Sales", "Support", "Finance"], cols: ["site A", "site B", "site C"] });
      const totals = [text("th", 760, 157, "total", { size: 13, a: "m", c: "muted", wt: 500 }), respondents.map((r, i) => text(`t${i}`, 760, m.top(i) + 31, String(r.reduce((a, b) => a + b, 0)), { size: 22, wt: 700, a: "m" }))];
      const hide = (n: number): Draw => [
        m.draw({ vals: respondents.map((r, ri) => r.map((v, ci) => (cascade.slice(0, n).includes(`${ri},${ci}`) ? "-" : v))), hot: Object.fromEntries(cascade.slice(0, n).map((k, i) => [k, i < 2 ? "bad" : "accent"])) }),
        totals,
      ];
      return [
        ["Survey respondents by department and site. The rule: never publish a group smaller than five, so nobody can be singled out.", [m.draw(), totals]],
        ["Two cells fall below five: three in Sales and two in Support. Hide them.", hide(2)],
        ["But the row totals are published too. Sales has twenty-four. Twenty-four minus twelve minus nine is three. The hidden cell is back.", [hide(2), rich("eq", 480, 420, [["24", "ink", 700], " − 12 − 9 = ", ["3", "bad", 700]], { size: 24 })]],
        ["So hide more. Whenever a row or column has exactly one hidden cell, also hide its smallest visible neighbor. Repeat until no hidden value can be solved.", steps(hide(3), hide(4), hide(5), hide(6), hide(7))],
        ["Protecting two small cells cost five more: seven of nine are hidden. Small tables collapse quickly, which is why teams merge small groups first.", [hide(7), note("7 of 9 cells hidden to protect 2", "accent")]],
      ];
    }),
    scene("Hide in a crowd of k", () => {
      const raw = table("k", ["age", "ZIP code", "sex"], people7, { x: 130, y: 150, w: [90, 130, 70], rh: 38, size: 17 });
      const gen = table("g", ["age band", "ZIP", "sex", "group size"], general7, { x: 130, y: 150, w: [110, 110, 70, 120], rh: 38, size: 17 });
      return [
        ["Now a record release with age, ZIP code and sex. Each column alone is harmless. Together they can point at a single person.", raw.draw()],
        ["Generalize: ages become ten-year bands, and ZIP codes keep three digits. Most people now share their row with others.", gen.draw({ hot: { 0: "good", 1: "good", 2: "good", 3: "good", 4: "good" } })],
        ["But two people in their forties from the 296 area are still alone. The smallest group has one person, so k is one. Generalize further, or hold those rows back.", [gen.draw({ hot: { 5: "bad", 6: "bad" } }), stat("k", 730, 260, "k = 1", "smallest group: one person", "bad", 40, 260)]],
      ];
    }),
    scene("Noise with a budget", () => {
      const scale = 2;
      const lap = (x: number) => Math.exp(-Math.abs(x) / scale) / (2 * scale);
      const p = plot({ id: "dp", x: 130, y: 150, w: 700, h: 250, xd: [-10, 10], yd: [0, 0.27], xl: "noise added to one count" });
      const base = [p.axes({ xt: [-10, -5, 0, 5, 10] }), p.fn("c", lap, { c: "brand" })];
      return [
        ["Differential privacy adds random noise to each published count. One person changes a count by at most one, so the noise must hide a change of one.", base],
        ["With epsilon one half, the noise follows a Laplace curve with scale two. Most releases land within a few of the true count.", [base, p.area("mid", lap, -5, 5, { c: "good" })]],
        ["About eight percent of releases are off by more than five. A smaller epsilon means more noise and more privacy, and every release spends part of a fixed budget.", [base, p.area("mid", lap, -5, 5, { c: "good" }), p.area("lt", lap, -10, -5, { c: "bad", fo: 0.45 }), p.area("rt", lap, 5, 10, { c: "bad", fo: 0.45 }), stat("pr", 700, 200, "8.2%", "off by more than 5", "bad", 34, 220)]],
      ];
    }),
  ],
  spot: {
    see: ["Engagement survey, HR or health tables by group", "Small cells next to published totals", "Record-level releases for research"],
    use: "Suppression, k-anonymity or differential privacy",
    how: ["Hide cells under the minimum size", "Add complementary suppression against subtraction", "Generalize quasi-identifiers until k is reached", "For repeated releases, calibrated noise and a budget"],
  },
  check: {
    q: "You hide every cell under 5 but publish row and column totals. What is the risk?",
    options: ["None, the small cells are hidden", "A hidden cell can be recovered by subtracting the visible cells from a total", "The totals become wrong"],
    answer: 1,
    why: "If a row has one hidden cell, its total minus the visible cells reveals it. Complementary suppression hides extra cells to block that.",
  },
  keep: ["Minimum group size plus complementary suppression", "k-anonymity: each combination shared by k people", "Differential privacy: calibrated noise, spent budget"],
};

/* ---------- Charts ---------- */

const charts: Film = {
  slug: "visualization-storytelling",
  hook: "North sold 20 percent more than East. How do you make it look like three times more?",
  map: [
    ["Lining children up by height", "Sorted bars", "ChartColumn"],
    ["Drawing the plant every day", "A line for a trend", "ChartLine"],
    ["Squashing the bottom away", "A truncated axis", "Scissors"],
  ],
  scenes: [
    scene("One gap, two pictures", () => {
      const honest = bars("h", { x: 110, y: 180, w: 320, h: 220, max: 130, labels: ["North", "East"], title: "Axis from zero", fmt: (v) => `${v}k` });
      const cut = bars("c", { x: 540, y: 180, w: 320, h: 220, min: 90, max: 125, labels: ["North", "East"], title: "Axis from 90", fmt: (v) => `${v}k` });
      return [
        ["North sold one hundred twenty thousand, and East one hundred thousand. Twenty percent more. Drawn from zero, the bars look like this.", honest.draw([120, 100], { hot: { 0: "brand", 1: "sky" } })],
        ["Start the axis at ninety, and North's bar becomes three times East's. Same data, but the picture now claims a much bigger gap.", [honest.draw([120, 100], { hot: { 0: "brand", 1: "sky" } }), cut.draw([120, 100], { hot: { 0: "bad", 1: "sky" } })]],
        ["The lie factor compares the effect in the picture with the effect in the data: a two hundred percent gap drawn for a twenty percent gap. A factor of ten. Bars start at zero.", [honest.draw([120, 100], { hot: { 0: "brand", 1: "sky" } }), cut.draw([120, 100], { hot: { 0: "bad", 1: "sky" } }), note("Lie factor = 200% drawn / 20% real = 10", "bad")]],
      ];
    }),
    scene("Sort, label, and state the point", () => {
      const b = bars("r", { x: 150, y: 190, w: 620, h: 220, max: 130, labels: ["North", "East", "South", "West"], horizontal: true, labelW: 100, fmt: (v) => `${v}k` });
      const vals = [120, 100, 96, 75];
      return [
        ["For a comparison, sort the bars so the order itself tells the story. Label each bar directly, so nobody hunts through a legend.", [text("ti", 150, 150, "Revenue by region", { size: 22, wt: 700, c: "muted" }), b.draw(vals, { c: "sky" })]],
        ["Then write the takeaway as the title. Readers get the point in seconds, and the bars let them check it.", [text("ti", 150, 150, "North leads East by 20%", { size: 22, wt: 700 }), b.draw(vals, { c: "sky", hot: { 0: "brand" } })]],
      ];
    }),
    scene("Choose the chart from the question", () => {
      const qs = [
        { t: "trend", s: "line chart" },
        { t: "comparison", s: "sorted bars" },
        { t: "part of whole", s: "stacked bar" },
        { t: "distribution", s: "histogram" },
        { t: "relationship", s: "scatter plot" },
      ];
      const c = cards("q", qs, { x: 60, y: 126, w: 840, h: 80, cols: 5, size: 17, subSize: 14 });
      const area = (i: number) => ({ x: c.pos(i).x + 16, w: c.w - 32, y: 236, h: 150 });
      const mini = (i: number): Draw => {
        const r = area(i);
        const X = (u: number) => r.x + u * r.w;
        const Y = (v: number) => r.y + r.h - v * r.h;
        if (i === 0) return line("mn0", [0, 0.3, 0.2, 0.45, 0.4, 0.4, 0.6, 0.65, 0.8, 0.6, 1, 0.88].map((v, k) => (k % 2 ? Y(v) : X(v))), { c: "brand", sw: 3 });
        if (i === 1) return [1, 0.8, 0.66, 0.45].map((v, k) => rect(`mn1-${k}`, r.x, r.y + 10 + k * 34, v * r.w, 24, { c: "brand", look: "solid", r: 3 }));
        if (i === 2) {
          const parts = [[0, 0.5, "brand"], [0.5, 0.8, "accent"], [0.8, 1, "violet"]] as const;
          return parts.map(([a, b2, tone], k) => rect(`mn2-${k}`, X(a), r.y + 50, (b2 - a) * r.w, 50, { c: tone, look: "solid", r: 2 }));
        }
        if (i === 3) return [0.15, 0.35, 0.7, 1, 0.75, 0.4, 0.15].map((v, k) => rect(`mn3-${k}`, r.x + k * (r.w / 7) + 2, Y(v * 0.9), r.w / 7 - 4, v * 0.9 * r.h, { c: "brand", look: "solid", r: 2 }));
        return [[0.05, 0.1], [0.15, 0.3], [0.25, 0.2], [0.35, 0.45], [0.45, 0.4], [0.55, 0.6], [0.65, 0.5], [0.75, 0.75], [0.85, 0.7], [0.95, 0.9]].map(([u, v], k) => dot(`mn4-${k}`, X(u!), Y(v!), 6, "brand"));
      };
      return [
        ["Start from the question. A trend over time gets a line. A comparison gets bars, sorted from biggest to smallest.", [c.draw({ show: 2 }), mini(0), mini(1)]],
        ["A part of a whole gets a stacked or one hundred percent bar. A distribution gets a histogram or a box plot. A relationship between two numbers gets a scatter plot.", [c.draw(), [0, 1, 2, 3, 4].map(mini)]],
        ["On a dashboard, lead with the decision metric, then its drivers, and give every tile a target and a comparison period.", [c.draw(), [0, 1, 2, 3, 4].map(mini), note("Decision metric first, then drivers, each with a target", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["A chart for a slide, report or dashboard", "A gap that looks huge in someone's chart", "Readers who have seconds, not minutes"],
    use: "The chart that matches the question",
    how: ["Trend: line. Comparison: sorted bars", "Distribution: histogram. Relationship: scatter", "Bars start at zero", "The title states the takeaway; label directly"],
  },
  check: {
    q: "A bar chart's axis starts at 95 to 'show the difference better'. What is wrong?",
    options: ["Nothing, it is easier to read", "Bar length no longer matches the value, so small gaps look huge", "Bars should always be horizontal"],
    answer: 1,
    why: "Readers judge bars by length. Cutting the base inflates gaps. Use a dot plot if you need to zoom.",
  },
  keep: ["Pick the chart from the question", "Bars start at zero; keep the lie factor near 1", "Title with the takeaway, label directly"],
};

/* ---------- Surveillance ---------- */

const cases = [9, 11, 10, 12, 8, 10, 11, 9, 10, 12, 11, 10, 9, 11, 13, 14, 19, 22, 15, 12, 6];
const c2 = (t: number) => {
  const base = cases.slice(t - 9, t - 2);
  const m = base.reduce((a, b) => a + b, 0) / base.length;
  const sd = Math.sqrt(base.reduce((a, b) => a + (b - m) ** 2, 0) / (base.length - 1));
  return { m, sd, z: ((cases[t] ?? 0) - m) / Math.max(sd, 1) };
};
const surveillance: Film = {
  slug: "public-health-surveillance",
  hook: "Twenty-two cases today. An outbreak, or just a busy day?",
  map: [
    ["Ten children a day at the nurse", "The baseline", "Stethoscope"],
    ["Twenty children today", "An aberration alert", "TriangleAlert"],
    ["Notes not written down yet", "Reporting delay", "Hourglass"],
  ],
  scenes: [
    scene("Today against a guarded baseline", () => {
      const p = plot({ id: "ph", x: 110, y: 150, w: 740, h: 250, xd: [0.4, 21.6], yd: [0, 25], xl: "day", yl: "cases" });
      const view = (day: number | null, alert = false): Draw => {
        const t = day === null ? -1 : day - 1;
        const s = day === null ? null : c2(t);
        return [
          p.axes({ xt: [1, 5, 10, 15, 20], yt: [0, 10, 20] }),
          cases.map((v, i) => {
            const inBase = day !== null && i >= t - 9 && i <= t - 3;
            const guard = day !== null && i > t - 3 && i < t;
            const c: Tone = i === t ? (alert && s && s.z > 3 ? "bad" : "accent") : inBase ? "brand" : guard ? "muted" : "sky";
            return p.bar(`d${i}`, i + 0.62, i + 1.38, v, { c, look: i === t || inBase ? "solid" : "soft" });
          }),
          day !== null && s
            ? [
                brace("bb", p.px(t - 9 + 0.62), p.px(t - 3 + 1.38), p.py(Math.max(...cases.slice(t - 9, t - 2)) + 2.5), `baseline mean ${s.m.toFixed(1)}`, { c: "brand", up: true }),
                text("gd", p.px(t - 0.5), p.py(Math.max(...cases.slice(t - 2, t))) - 14, "guard", { size: 13, a: "m", c: "muted", wt: 600 }),
              ]
            : null,
          alert && s ? chip("z", p.px(day ?? 0), p.py(cases[t] ?? 0) - 24, `C2 ${s.z.toFixed(1)}`, { c: s.z > 3 ? "bad" : "accent", size: 14 }) : null,
        ];
      };
      return [
        ["Three weeks of daily case counts from emergency departments. Most days sit near ten.", view(null)],
        ["To judge day sixteen, take a baseline of days seven to thirteen and skip the two days just before. That guard band keeps a growing outbreak out of its own baseline.", view(16)],
        ["Day sixteen has fourteen cases. The baseline mean is ten point three, with a spread of about one. That is three point three standard deviations above: an alert.", view(16, true)],
        ["Slide forward. Days seventeen and eighteen jump to nineteen and twenty-two, with C2 near eight. Three alerts in a row: time to investigate.", steps(view(17, true), view(18, true))],
        ["Day nineteen still has fifteen cases, well above normal. But its baseline now holds the first outbreak days, so the spread has grown. C2 is about two: no alert.", view(19, true)],
        ["By day twenty, the baseline holds nineteen cases from day seventeen, and C2 drops below zero. Elevated days stop alerting. That is baseline contamination.", [view(20, true), note("Outbreak days leak into later baselines", "accent")]],
      ];
    }),
    scene("Nowcast the last days", () => {
      const p = plot({ id: "nc", x: 150, y: 160, w: 660, h: 240, xd: [13.4, 21.6], yd: [0, 25], xl: "day", yl: "cases" });
      const days = [14, 15, 16, 17, 18, 19, 20, 21];
      const done: Record<number, [number, string]> = { 19: [15.8, "95% in"], 20: [16, "75% in"], 21: [15, "40% in"] };
      const raw = (soft: boolean): Draw => [p.axes({ xt: days, yt: [0, 10, 20] }), days.map((d) => p.bar(`r${d}`, d - 0.36, d + 0.36, cases[d - 1] ?? 0, { c: d >= 19 ? "accent" : "sky", look: soft && d < 19 ? "soft" : "solid" }))];
      const shares = [19, 20, 21].map((d) => text(`p${d}`, p.px(d), p.py(cases[d - 1] ?? 0) - 14, done[d]![1], { size: 14, a: "m", wt: 600, c: "accent" }));
      const now = [19, 20, 21].map((d) => [p.bar(`n${d}`, d - 0.36, d + 0.36, done[d]![0], { c: "accent", look: "dash", from: cases[d - 1] ?? 0 }), text(`q${d}`, p.px(d), p.py(done[d]![0]) - 14, done[d]![0].toFixed(1), { size: 15, a: "m", wt: 700, c: "accent" })]);
      return [
        ["The last three days show fifteen, twelve and six cases. It looks like the outbreak is fading fast.", raw(false)],
        ["But reports arrive late. Day nineteen is about ninety-five percent complete, day twenty seventy-five percent, and day twenty-one only forty.", [raw(true), shares]],
        ["Divide each count by its completeness: about sixteen, sixteen and fifteen. Not a decline at all, but a plateau at a high level.", [raw(true), now, note("Nowcast = reported count / expected completeness", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Daily or weekly counts from a surveillance feed", "'Is this week unusual?'", "Recent days that always look low"],
    use: "A guarded baseline plus a nowcast",
    how: ["Check feeds and case definitions first", "Baseline: days t−9 to t−3, skipping two days", "Alert when (x − mean) / sd > 3", "Nowcast recent days by their completeness"],
  },
  check: {
    q: "Yesterday's count is half the usual level. Before reporting a drop, what should you check first?",
    options: ["Whether yesterday's reports are complete", "Whether the threshold is 3", "Whether the baseline includes yesterday"],
    answer: 0,
    why: "Recent days are often incomplete because of reporting delays. Nowcast, or wait, before calling a decline.",
  },
  keep: ["Compare against a guarded baseline", "Outbreak days contaminate later baselines", "Nowcast delayed days before reading a trend"],
};

/* ---------- Phenotypes ---------- */

const evidence = [
  ["P01", "2 dates", "", "", "", "case"],
  ["P02", "1", "", "metformin", "", "case"],
  ["P03", "1", "", "", "5.6", "no"],
  ["P04", "", "prediabetes", "metformin", "6.1", "no"],
  ["P05", "", "type 1 ×2", "insulin", "", "no"],
  ["P06", "", "", "", "7.4, 7.1", "case"],
  ["P07", "1", "", "", "6.8", "case"],
  ["P08", "2, same day", "", "", "", "no"],
  ["P09", "2 dates", "type 1 ×1", "", "", "case"],
  ["P10", "1", "", "metformin", "", "no"],
];
const phenotypes: Film = {
  slug: "computable-phenotypes",
  hook: "One diabetes code in a chart. Does that patient have diabetes?",
  map: [
    ["Mentioned once on a form", "A single diagnosis code", "FileText"],
    ["Seen twice, or with a teacher", "Several kinds of evidence", "Layers"],
    ["Hearing them play", "Chart review, the reference", "Stethoscope"],
  ],
  scenes: [
    scene("Two rules for one disease", () => {
      const t = table("ev", ["patient", "type 2 codes", "other codes", "drug", "HbA1c", "chart"], evidence, { x: 60, y: 124, w: [80, 120, 120, 100, 90, 70], rh: 30, size: 15 });
      const pair = (a: string, b: string, c: Tone) => [stat("ppv", 785, 180, a, "PPV", c, 34, 200), stat("sen", 785, 300, b, "sensitivity", c, 34, 200)];
      const rules = bullets("ru", ["Type 2 codes on 2 dates", "1 code + drug or HbA1c ≥ 6.5", "2 HbA1c results ≥ 6.5", "Not mostly type 1 codes"], { x: 668, y: 160, w: 250, size: 15, gap: 14 });
      return [
        ["Ten patients. For each one: type 2 diabetes codes, other codes, diabetes drugs, HbA1c lab results, and the truth from a careful chart review.", t.draw()],
        ["The naive rule says any type 2 code makes a case. It flags seven patients.", t.draw({ hot: { 0: "brand", 1: "brand", 2: "brand", 6: "brand", 7: "brand", 8: "brand", 9: "brand" } })],
        ["Three are wrong. Patient three had a rule-out visit. Patient eight has one code entered twice on one day. Patient ten takes metformin for another reason. And patient six, a real case, has no code at all.", [t.draw({ hot: { 0: "good", 1: "good", 6: "good", 8: "good", 2: "bad", 7: "bad", 9: "bad", 5: "accent" } }), pair("0.57", "0.80", "bad")]],
        ["The phenotype asks for more evidence: codes on two dates, or one code plus a drug or a high HbA1c, or two high HbA1c results without a code.", [t.draw({ cols: { 1: "brand", 3: "brand", 4: "brand" } }), rules.draw()]],
        ["It flags six patients, and only patient ten is wrong. PPV rises to 0.83, and sensitivity to one.", [t.draw({ hot: { 0: "good", 1: "good", 5: "good", 6: "good", 8: "good", 9: "bad" } }), pair("0.83", "1.00", "good")]],
      ];
    }),
    scene("Validate before you count", () => {
      const n = matrix("n", [[4, 3], [1, 2]], { x: 210, y: 190, cw: 110, ch: 64, gap: 6, size: 24, rows: ["flagged", "not flagged"], cols: ["case", "no case"], title: "any type 2 code" });
      const ph = matrix("p", [[5, 1], [0, 4]], { x: 620, y: 190, cw: 110, ch: 64, gap: 6, size: 24, rows: ["flagged", "not flagged"], cols: ["case", "no case"], title: "phenotype" });
      const f = (id: string, x: number, a: string, b: string) => [text(`${id}1`, x, 362, a, { size: 16, a: "m", wt: 600 }), text(`${id}2`, x, 392, b, { size: 16, a: "m", wt: 600 })];
      return [
        ["Check each rule against chart review in a two by two table. The naive rule finds four real cases, raises three false alarms, and misses one case.", [n.draw({ hot: { "0,0": "good", "0,1": "bad", "1,0": "accent" } }), f("fn", n.cx(0) + 58, "PPV = 4 / 7 = 0.57", "sensitivity = 4 / 5 = 0.80")]],
        ["The phenotype finds five, with one false alarm and no misses. PPV is the share of flagged patients who are real cases. Sensitivity is the share of real cases that get flagged.", [n.draw({ hot: { "0,0": "good", "0,1": "bad", "1,0": "accent" } }), f("fn", n.cx(0) + 58, "PPV = 4 / 7 = 0.57", "sensitivity = 4 / 5 = 0.80"), ph.draw({ hot: { "0,0": "good", "0,1": "bad" } }), f("fp", ph.cx(0) + 58, "PPV = 5 / 6 = 0.83", "sensitivity = 5 / 5 = 1.00")]],
      ];
    }),
    scene("Definitions move prevalence", () => {
      const b = bars("pv", { x: 220, y: 180, w: 520, h: 210, max: 0.8, labels: ["any type 2 code", "phenotype", "chart review"], fmt: (v) => v.toFixed(2), title: "Share of the ten patients counted as cases" });
      return [
        ["The definition also moves prevalence: seventy percent with any code, sixty with the phenotype, and fifty by chart review.", b.draw([0.7, 0.6, 0.5], { hot: { 0: "bad", 1: "brand", 2: "good" } })],
        ["So publish the definition next to every number, and validate it on a random sample of charts at each site and in each group.", [b.draw([0.7, 0.6, 0.5], { hot: { 0: "bad", 1: "brand", 2: "good" } }), note("Report PPV and sensitivity with the definition", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Research on EHR or claims data", "'How many patients have condition X?'", "A cohort defined by codes"],
    use: "A validated computable phenotype",
    how: ["Agree the clinical definition", "Combine codes, drugs, labs and time windows", "Validate against chart review on a sample", "Report PPV and sensitivity with the definition"],
  },
  check: {
    q: "A phenotype has high PPV but low sensitivity. What happens to a prevalence estimate?",
    options: ["It runs high", "It runs low, because real cases are missed", "It is unaffected"],
    answer: 1,
    why: "High PPV means flagged patients are real cases. Low sensitivity means many real cases are never flagged, so counts run low.",
  },
  keep: ["One code is weak evidence", "Combine codes, drugs and labs with time rules", "Validate PPV and sensitivity against chart review"],
};

export const analytics: Film[] = [dataQuality, funnels, kpi, attrition, cohorts, rfm, confidential, charts, surveillance, phenotypes];
