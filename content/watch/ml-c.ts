/** Storyboards: text as data, causal designs, survival models, interpretability and quasi-experiments. */
import { bars, cards, chip, chips, fixed, graph, lanes, line, matrix, note, plot, range, scene, stat, table, text } from "@/lib/watch/kit";
import { lehmer, mean, solveLinear } from "@/lib/watch/math";
import type { Draw, Film, Tone } from "@/lib/watch/types";

/** A vertical measuring bar with end caps and a label to its right (or left). */
const vgap = (id: string, x: number, y1: number, y2: number, label: string, c: Tone, left = false): Draw => [
  line(id, [x + (left ? 6 : -6), y1, x, y1, x, y2, x + (left ? 6 : -6), y2], { c, sw: 2.5 }),
  text(`${id}-t`, x + (left ? -10 : 10), (y1 + y2) / 2, label, { size: 16, wt: 700, c, a: left ? "e" : "s", va: "mid" }),
];

/* ---------- Text as data ---------- */

const surveyAnswers = [
  "Too many overtime hours and staffing is short every week",
  "My manager gives clear feedback and recognition",
  "Flexible hours would help me care for my family",
  "There is too much on my plate and I never catch up",
  "More recognition from leadership and clearer career paths",
  "Staffing shortages mean constant overtime and burnout",
];
const humanCodes = [1, 0, 0, 1, 0, 1];
const stopwords = new Set(["a", "and", "every", "for", "from", "gives", "help", "i", "is", "me", "mean", "more", "much", "my", "never", "on", "the", "there", "to", "too", "up", "would"]);
const workloadTerms = new Set(["busy", "deadlines", "hours", "overtime", "staffing", "workload"]);
const wordsOf = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const tokenDocs = surveyAnswers.map((s) => wordsOf(s).filter((w) => !stopwords.has(w)));
const docFreq = new Map<string, number>();
for (const d of tokenDocs) for (const w of new Set(d)) docFreq.set(w, (docFreq.get(w) ?? 0) + 1);
const tfidf = tokenDocs.map((d) => {
  const counts = new Map<string, number>();
  for (const w of d) counts.set(w, (counts.get(w) ?? 0) + 1);
  return new Map([...counts].map(([w, c]) => [w, (c / d.length) * Math.log(tokenDocs.length / docFreq.get(w)!)] as const));
});
const vecNorm = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));
const cosineSim = (a: Map<string, number>, b: Map<string, number>) => [...a].reduce((s, [w, v]) => s + v * (b.get(w) ?? 0), 0) / (vecNorm(a) * vecNorm(b) || 1);
const sims = tfidf.map((a) => tfidf.map((b) => cosineSim(a, b)));
const firstWeights = [...tfidf[0]!].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const dictFlags = tokenDocs.map((d) => (d.some((w) => workloadTerms.has(w)) ? 1 : 0));
const truePos = dictFlags.filter((f, i) => f === 1 && humanCodes[i] === 1).length;
const flagged = dictFlags.filter((f) => f === 1).length;
const coded = humanCodes.filter((h) => h === 1).length;

const textAsData: Film = {
  slug: "text-as-data",
  hook: "Six survey comments. Which ones are about workload, and how would you prove your measure works?",
  map: [
    ["Words a comment uses a lot", "Term frequency", "WholeWord"],
    ["Words every comment uses", "Inverse document frequency", "Layers"],
    ["Checking against a careful reader", "Precision and recall of the measure", "ClipboardCheck"],
  ],
  scenes: [
    scene("Words become weights", () => {
      const t = table("sv", ["#", "answer"], surveyAnswers.map((s, i) => [String(i + 1), s]), { x: 130, y: 150, w: [56, 640], rh: 42, size: 17 });
      const raw = wordsOf(surveyAnswers[0]!);
      const words = chips("rw", 480, 160, raw, { size: 17, dim: raw.flatMap((w, i) => (stopwords.has(w) ? [i] : [])) });
      const b = bars("wt", { x: 170, y: 230, w: 620, h: 200, max: 0.32, labels: firstWeights.map(([w]) => w), horizontal: true, labelW: 120, fmt: (v) => fixed(v, 3), size: 16, title: "tf-idf weights, answer 1" });
      const vals = firstWeights.map(([, v]) => v);
      return [
        ["Six answers to an open survey question. Before you can compare them, each one has to become a row of numbers.", t.draw()],
        ["Lowercase every word, then drop stopwords such as 'too', 'and' and 'is'. Answer one keeps six words.", words],
        ["Weight each word by how often this answer uses it, times the log of six over the number of answers that use it. That product is tf-idf.", [words, b.draw(vals, { c: "brand" })]],
        ["Overtime, hours and staffing also appear in other answers, so they weigh less. Words that only this answer uses, like 'week', carry the most.", [words, b.draw(vals, { c: "brand", hot: { 3: "muted", 4: "muted", 5: "muted" } })]],
      ];
    }),
    scene("Which answers are alike?", () => {
      const labels = range(1, 6).map((i) => `#${i}`);
      const m = matrix("sim", sims, { x: 270, y: 168, cw: 70, ch: 40, gap: 4, size: 16, rows: labels, cols: labels, title: "cosine similarity of tf-idf vectors" });
      const fmt = (v: string | number) => (Number(v) === 0 ? "0" : Number(v) > 0.999 ? "1" : fixed(Number(v), 2));
      const heat = (v: number, r: number, c: number) => (r === c ? 0.12 : Math.min(1, v * 2.6));
      return [
        ["Compare every pair of answers with cosine similarity. One means the weighted words point the same way. Zero means they share no weighted words.", m.draw({ heat, fmt })],
        ["Answers one and six are the closest pair, at point one nine. Both talk about overtime and staffing.", m.draw({ heat, fmt, hot: { "0,5": "accent", "5,0": "accent" } })],
        ["Most pairs score zero. Answers two and five share only 'recognition', and 'clear' and 'clearer' count as different words unless you stem them.", [m.draw({ heat, fmt, hot: { "1,4": "brand", "4,1": "brand" } }), note("Short texts share few words, so similarity is sparse", "brand")]],
      ];
    }),
    scene("Check the measure against people", () => {
      const rows = surveyAnswers.map((s, i) => [s, dictFlags[i] ? "yes" : "no", humanCodes[i] ? "yes" : "no"]);
      const t = table("val", ["answer", "dictionary flag", "human code"], rows, { x: 90, y: 140, w: [480, 160, 140], rh: 38, size: 15 });
      const pr = chips("pr", 480, 432, [`precision ${truePos} / ${flagged} = ${fixed(truePos / flagged, 2)}`, `recall ${truePos} / ${coded} = ${fixed(truePos / coded, 2)}`], { size: 16, hot: { 0: "accent", 1: "accent" } });
      return [
        ["A workload dictionary flags any answer that uses words such as hours, overtime or staffing. Trained readers coded the same answers by hand.", t.draw({ cols: { 1: "brand", 2: "good" } })],
        ["Answer three is flagged for 'flexible hours', but it is about family: a false positive. Answer four, 'too much on my plate', uses no dictionary word: a false negative.", t.draw({ hot: { 2: "bad", 3: "accent" } })],
        ["Two of the three flags are right, and two of the three real cases are found. Precision and recall are both point six seven.", [t.draw({ hot: { 2: "bad", 3: "accent" } }), pr]],
        ["So before you report a theme, validate the measure on a random sample against human codes, and report only groups large enough to stay anonymous.", [t.draw({ hot: { 2: "bad", 3: "accent" } }), pr, note("Validate text measures against human codes first", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Open-ended answers, notes, posts or tickets", "A question like 'what are people talking about?'", "A keyword list someone wants to count"],
    use: "Tf-idf features plus a validated measure",
    how: ["Define the construct with examples and non-examples", "Tokenize and weight terms with tf-idf", "Build a dictionary, classifier or topic model", "Check precision and recall against human codes"],
  },
  check: {
    q: "A dictionary flags 3 comments. 2 of them are truly about workload, and human coders found 3 workload comments in total. What are precision and recall?",
    options: ["0.67 and 0.67", "1.00 and 0.67", "0.67 and 1.00"],
    answer: 0,
    why: "Precision is 2 correct flags out of 3 flags. Recall is 2 found out of 3 real cases.",
  },
  keep: ["Tf-idf: frequent here, rare elsewhere", "Cosine similarity compares weighted word vectors", "Validate a text measure against human codes"],
};

/* ---------- Difference-in-differences ---------- */

const did = { tPre: mean([9, 10, 11]), tPost: mean([14, 15, 16]), cPre: mean([7, 8, 9]), cPost: mean([9, 10, 11]) };
const didEffect = did.tPost - did.tPre - (did.cPost - did.cPre);
const didPlot = () => {
  const p = plot({ id: "dd", x: 170, y: 140, w: 400, h: 280, xd: [-0.35, 1.35], yd: [4, 18], yl: "average daily sales" });
  return {
    p,
    base: (dim = false): Draw => [
      p.axes({ xt: [[0, "before launch"], [1, "after launch"]], yt: [4, 8, 12, 16] }),
      p.series("t", [[0, did.tPre], [1, did.tPost]], { c: "accent", dots: true }),
      p.series("c", [[0, did.cPre], [1, did.cPost]], { c: "brand", dots: true, ...(dim ? { o: 0.4 } : {}) }),
      text("lgt", p.px(-0.3), p.py(17), "launch region", { size: 15, wt: 700, c: "accent" }),
      text("lgc", p.px(-0.3), p.py(17) + 22, "comparison region", { size: 15, wt: 700, c: "brand", ...(dim ? { o: 0.4 } : {}) }),
    ],
  };
};
const didInference: Film = {
  slug: "causal-inference",
  hook: "Sales rose by 5 after the launch. How much of that did the launch actually cause?",
  map: [
    ["Both stands sell more in July", "A common trend", "TrendingUp"],
    ["One stand starts playing music", "The treatment", "Music"],
    ["How much more the music stand grew", "Difference-in-differences", "Equal"],
  ],
  scenes: [
    scene("Two tempting answers", () => {
      const { p, base } = didPlot();
      const side = (id: string, head: string, value: string, sub: string, c: Tone): Draw => [
        text(`${id}h`, 640, 200, head, { size: 16, wt: 600, c: "muted" }),
        text(`${id}v`, 640, 240, value, { size: 28, wt: 700, c }),
        text(`${id}s`, 640, 282, sub, { size: 15, w: 260 }),
      ];
      return [
        ["A feature launches in one region but not in another. Here is average daily sales in each region, before and after the launch.", base()],
        ["Tempting answer one: compare the regions after launch. Fifteen against ten, a gap of five. But the launch region was already two ahead before anything happened.", [base(), vgap("g1", p.px(1) + 26, p.py(did.tPost), p.py(did.cPost), "5", "accent"), vgap("g0", p.px(0) - 26, p.py(did.tPre), p.py(did.cPre), "2 before", "muted", true), side("n1", "gap after launch", "15 - 10 = 5", "includes a gap that was there all along", "accent")]],
        ["Tempting answer two: compare the launch region with its own past. Up five. But the comparison region also rose two, with no launch at all. Something else, like the season, lifted both.", [base(), p.hline("tpre", did.tPre, { from: 0, to: 1, c: "accent" }), p.hline("cpre", did.cPre, { from: 0, to: 1, c: "brand" }), vgap("g1", p.px(1) + 26, p.py(did.tPost), p.py(did.tPre), "+5", "accent"), vgap("g2", p.px(1) - 26, p.py(did.cPost), p.py(did.cPre), "+2", "brand", true), side("n1", "change over time", "15 - 10 = 5", "includes the trend both regions shared", "accent")]],
      ];
    }),
    scene("Subtract the common trend", () => {
      const { p, base } = didPlot();
      const cf = did.tPre + (did.cPost - did.cPre);
      const path: Draw = [p.series("cf", [[0, did.tPre], [1, cf]], { c: "accent", dash: true, sw: 2.5 }), text("cf-t", p.px(0.5), p.py((did.tPre + cf) / 2) + 20, "without launch", { size: 14, wt: 600, a: "m", c: "accent" })];
      return [
        ["Assume both regions would have moved in parallel. Then, without the launch, the launch region would have gone from ten to twelve.", [base(true), path]],
        ["The effect is the gap between what happened and that path: fifteen minus twelve, which is three.", [base(true), path, vgap("ef", p.px(1) + 26, p.py(did.tPost), p.py(cf), `effect ${didEffect}`, "good")]],
        ["That is two subtractions: the launch region's change, five, minus the comparison region's change, two. Difference-in-differences.", [base(true), path, vgap("ef", p.px(1) + 26, p.py(did.tPost), p.py(cf), `effect ${didEffect}`, "good"), text("eq", 600, 310, "(15 - 10) - (10 - 8) = 3", { size: 18, wt: 700, c: "good", mono: true }), note("Effect = treated change minus comparison change", "good")]],
      ];
    }),
    scene("The same answer as a regression", () => {
      const m = matrix("dm", [[did.tPre, did.tPost], [did.cPre, did.cPost]], { x: 300, y: 230, cw: 120, ch: 62, gap: 6, size: 24, rows: ["launch region", "comparison"], cols: ["before", "after"] });
      const eq = text("rq", 480, 156, "sales = b0 + b1 launch + b2 after + b3 launch x after", { size: 18, wt: 600, a: "m", mono: true });
      const coef = (show: number, hot?: number): Draw =>
        [
          ["b0 = 8", "comparison, before"],
          ["b1 = 2", "gap before launch"],
          ["b2 = 2", "trend both shared"],
          ["b3 = 3", "the launch effect"],
        ].map(([k, v], i) =>
          i < show
            ? [text(`cf${i}`, 610, 240 + i * 44, k!, { size: 19, wt: 700, mono: true, c: i === hot ? "good" : "ink" }), text(`cd${i}`, 720, 240 + i * 44, v!, { size: 16, c: i === hot ? "good" : "muted" })]
            : null,
        );
      return [
        ["The same estimate comes out of a regression with a launch indicator, an after indicator and their product.", [eq, m.draw({})]],
        ["The intercept is the comparison region before launch, eight. The launch indicator picks up the old gap, two. The after indicator picks up the shared trend, two.", [eq, m.draw({ hot: { "1,0": "brand", "0,0": "accent", "1,1": "brand" } }), coef(3)]],
        ["The coefficient on the product is the difference-in-differences: three. The regression form also gives standard errors and room for covariates. Cluster the errors by region.", [eq, m.draw({ hot: { "0,1": "good" } }), coef(4, 3)]],
        ["Everything rests on parallel trends, which you cannot test directly. Plot several earlier periods, and try a fake launch date as a placebo.", [eq, m.draw({ hot: { "0,1": "good" } }), coef(4, 3), note("Defend parallel trends with pre-period plots and placebos", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A change that hit one group and not another", "Data before and after the change for both", "A shared trend, like seasonality, that moves everyone"],
    use: "Difference-in-differences",
    how: ["Pick a comparison group with a similar trend", "Compute each group's change", "Subtract the comparison change", "Check pre-period trends and placebo dates"],
  },
  check: {
    q: "Treated group: 20 before, 26 after. Comparison group: 18 before, 22 after. What is the difference-in-differences estimate?",
    options: ["6", "4", "2"],
    answer: 2,
    why: "(26 - 20) - (22 - 18) = 6 - 4 = 2.",
  },
  keep: ["Naive gaps mix the effect with old differences or trends", "DiD subtracts the comparison group's change", "It relies on parallel trends"],
};

/* ---------- Kaplan-Meier ---------- */

const kmData: readonly (readonly [number, number])[] = [[2, 1], [3, 0], [4, 1], [4, 1], [5, 0], [6, 1], [8, 0], [9, 1], [10, 0], [12, 1]];
type KmRow = { t: number; n: number; d: number; s: number };
const kmTable = (data: readonly (readonly [number, number])[]): KmRow[] => {
  let s = 1;
  return [...new Set(data.filter(([, e]) => e === 1).map(([t]) => t))]
    .sort((a, b) => a - b)
    .map((t) => {
      const n = data.filter(([ti]) => ti >= t).length;
      const d = data.filter(([ti, e]) => ti === t && e === 1).length;
      s *= 1 - d / n;
      return { t, n, d, s };
    });
};
const km = kmTable(kmData);
const kmDropped = kmTable(kmData.filter(([, e]) => e === 1));
const kmAllEvents = kmTable(kmData.map(([t]) => [t, 1] as const));
const medianOf = (rows: readonly KmRow[]) => rows.find((r) => r.s <= 0.5)?.t ?? 0;
const survAt = (rows: readonly KmRow[], t: number) => rows.filter((r) => r.t <= t).at(-1)?.s ?? 1;
const stairs = (rows: readonly KmRow[]): [number, number][] => {
  const pts: [number, number][] = [[0, 1]];
  let s = 1;
  for (const r of rows) {
    pts.push([r.t, s], [r.t, r.s]);
    s = r.s;
  }
  return pts;
};
const kaplanMeier: Film = {
  slug: "kaplan-meier-survival",
  hook: "Some customers have not cancelled yet. How do you measure how long customers stay without throwing those customers away?",
  map: [
    ["Plants given away before they die", "Censoring", "Leaf"],
    ["Counting the plants you still have", "The risk set", "Users"],
    ["The chance of making it past each loss", "The survival curve", "ChartLine"],
  ],
  scenes: [
    scene("Unfinished stories", () => {
      const L = lanes("km", { t: [0, 14], lanes: kmData.map((_, i) => `#${i + 1}`), y: 128, lh: 29, labelW: 70, size: 13 });
      const subs = (tone: (i: number) => Tone, o?: (i: number) => number | undefined): Draw =>
        kmData.map(([t, e], i) => {
          const op = o?.(i);
          return [L.span(`s${i}`, i, 0, t, "", { c: tone(i), h: 10, ...(op === undefined ? {} : { o: op }) }), L.event(`e${i}`, i, t, "", { c: e ? "bad" : "brand", look: e ? "solid" : "line", r: 7, ...(op === undefined ? {} : { o: op }) })];
        });
      const base = L.base([0, 2, 4, 6, 8, 10, 12, [14, "months"]]);
      return [
        ["Ten subscriptions. Each bar shows how long we have watched one customer. A red dot means that customer cancelled.", [base, subs(() => "brand")]],
        ["The hollow ends are customers who are still active when the data stops. We do not know when they will cancel, only that they lasted at least this long. That is censoring.", [base, subs((i) => (kmData[i]![1] ? "muted" : "accent"))]],
        ["At month four, who is at risk of cancelling? Everyone watched for at least four months: eight customers, including some who are censored later. Two of them cancel at month four.", [base, subs((i) => (kmData[i]![0] >= 4 ? "accent" : "muted"), (i) => (kmData[i]![0] >= 4 ? undefined : 0.35)), L.cursor(4, "month 4", "accent"), note("Month 4: 8 at risk, 2 cancel", "accent")]],
      ];
    }),
    scene("Multiply the chances", () => {
      const t = table("kt", ["month", "at risk", "cancelled", "chance to stay", "survival"], km.map((r) => [r.t, r.n, r.d, `1 - ${r.d}/${r.n}`, fixed(r.s, 3)]), { x: 150, y: 150, w: [110, 110, 120, 180, 140], rh: 44, size: 18 });
      return [
        ["Work through the cancellation times in order. Month two: ten at risk and one cancels. The chance of staying past month two is nine in ten.", t.draw({ rows: [0], cols: { 4: "brand" } })],
        ["Month four: the customer censored at month three has left the risk set without counting as a cancellation. Eight remain, two cancel. Multiply: point nine times six eighths is point six seven five.", t.draw({ rows: [0, 1], cols: { 4: "brand" }, hot: { 1: "accent" } })],
        ["Keep multiplying: point five four at month six, point three six at month nine, and zero at month twelve, when the last customer at risk cancels.", t.draw({ rows: [0, 1, 2, 3, 4], cols: { 4: "brand" } })],
      ];
    }),
    scene("Read the curve", () => {
      const p = plot({ id: "kc", x: 130, y: 132, w: 500, h: 280, xd: [0, 13], yd: [0, 1], xl: "months", yl: "still subscribed" });
      const axes = p.axes({ xt: [0, 2, 4, 6, 8, 10, 12], yt: [0, 0.5, 1] });
      const curve = p.series("km", stairs(km), { c: "brand", sw: 3 });
      const marks = kmData.filter(([, e]) => e === 0).map(([t], i) => p.dot(`cm${i}`, t, survAt(km, t), { c: "brand", r: 5 }));
      const legend = (rows: readonly [string, Tone][]): Draw => rows.map(([s, c], i) => [line(`lg${i}`, [660, 210 + i * 44, 690, 210 + i * 44], { c, sw: 3, ...(i ? { dash: true } : {}) }), text(`lt${i}`, 700, 210 + i * 44, s, { size: 15, wt: 600, c, va: "mid" })]);
      const med = medianOf(km);
      return [
        ["Plot the survival column as a staircase. It only steps down at cancellations. The small marks show where censored customers left the data.", [axes, curve, marks]],
        [`The median is the first time the curve reaches one half or lower. At month six it is still point five four, so the median is ${med} months.`, [axes, curve, marks, p.hline("half", 0.5, { c: "accent", to: med }), p.vline("mv", med, { c: "accent", to: 0.5 }), text("mvl", p.px(med) + 10, p.py(0.5) + 18, `median ${med} months`, { size: 14, wt: 600, c: "accent" })]],
        ["Now the two common mistakes. Drop the censored customers, and the median falls to four months. Count them as cancellations, and it is five. Both make customers look less loyal than they are.", [axes, curve, marks, p.series("dr", stairs(kmDropped), { c: "bad", sw: 2.5, dash: true }), p.series("ae", stairs(kmAllEvents), { c: "ink", sw: 2.5, dash: true }), legend([[`Kaplan-Meier: median ${med}`, "brand"], [`drop censored: median ${medianOf(kmDropped)}`, "bad"], [`count as cancelled: ${medianOf(kmAllEvents)}`, "ink"]]), note("Keep censored customers at risk until they leave", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["'How long until' questions: churn, readmission, failure", "Some subjects have not had the event yet", "Follow-up times that differ by person"],
    use: "Kaplan-Meier survival curves",
    how: ["Record follow-up time and an event flag", "At each event time, count events and the risk set", "Multiply the running survival by 1 - d/n", "Read the median where the curve reaches 0.5"],
  },
  check: {
    q: "Why not just drop the customers who have not cancelled yet?",
    options: ["It biases survival downward, because they lasted at least that long", "It has no effect on the curve", "It makes the curve too optimistic"],
    answer: 0,
    why: "Censored customers carry real information: they survived up to their last observation. Dropping them leaves only the people who cancelled.",
  },
  keep: ["Censored subjects stay in the risk set until they leave", "S(t) multiplies 1 - d/n at each event time", "The median is where S(t) first reaches 0.5"],
};

/* ---------- Causal identification ---------- */

const plantRows = [0, 1].flatMap((fold) => [0, 1].flatMap((x) => [-1, 1].map((r) => ({ x, d: 2 * x + r, y: 3 * (2 * x + r) + 5 * x, fold }))));
const slopeOf = (xs: readonly number[], ys: readonly number[]) => {
  const mx = mean(xs);
  const my = mean(ys);
  return xs.reduce((s, x, i) => s + (x - mx) * (ys[i]! - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
};
const naivePlantSlope = slopeOf(plantRows.map((r) => r.d), plantRows.map((r) => r.y));
const plantResiduals = plantRows.map((r) => {
  const train = plantRows.filter((o) => o.fold !== r.fold && o.x === r.x);
  return [r.d - mean(train.map((o) => o.d)), r.y - mean(train.map((o) => o.y))] as const;
});
const crossFitSlope = plantResiduals.reduce((s, [a, b]) => s + a * b, 0) / plantResiduals.reduce((s, [a]) => s + a * a, 0);
const identification: Film = {
  slug: "causal-identification",
  hook: "Plants that get more water grow taller. Is that the water, or the sunshine?",
  map: [
    ["Sunny plants get more water", "A confounder", "Sun"],
    ["Arrows drawn on cards", "A causal graph (DAG)", "Workflow"],
    ["Compare plants in the same sun", "Adjustment and cross-fitting", "Scale"],
  ],
  scenes: [
    scene("Draw the arrows first", () => {
      const g = graph("dag", { Sun: { x: 480, y: 180, label: "Sunshine" }, Water: { x: 260, y: 370, label: "Watering" }, Height: { x: 700, y: 370, label: "Height" } }, [["Sun", "Water"], ["Sun", "Height"], ["Water", "Height"]], { size: 19 });
      return [
        ["Sunny plants get more water, and sunshine also makes plants grow. Write those beliefs down as arrows. The picture is a directed acyclic graph, a DAG.", g.draw()],
        ["The arrow from watering to height is the effect we want. The path back through sunshine is a backdoor: it makes well-watered plants look better even if water did nothing.", g.draw({ hot: { Sun: "accent" }, hotEdges: { "Water>Height": "good", "Sun>Water": "accent", "Sun>Height": "accent" } })],
        ["Measure sunshine before watering and adjust for it, and the backdoor closes. Only the causal path is left.", [g.draw({ hot: { Sun: "brand" }, hotEdges: { "Water>Height": "good" }, dimEdges: ["Sun>Water", "Sun>Height"] }), chip("adj", 680, 180, "adjust for sunshine", { c: "brand", size: 16, icon: "Sun" })]],
      ];
    }),
    scene("Forks, chains and colliders", () => {
      const mini = (id: string, x0: number, mid: string, down: boolean, edges: readonly (readonly [string, string])[]) =>
        graph(id, { D: { x: x0, y: 320, label: "D" }, [mid]: { x: x0 + 100, y: down ? 410 : 220, label: mid }, Y: { x: x0 + 200, y: 320, label: "Y" } }, edges, { round: true, r: 26, size: 18 });
      const fork = mini("fk", 90, "X", false, [["X", "D"], ["X", "Y"], ["D", "Y"]]);
      const chain = mini("ch", 380, "M", false, [["D", "M"], ["M", "Y"], ["D", "Y"]]);
      const collider = mini("cl", 670, "C", true, [["D", "C"], ["Y", "C"], ["D", "Y"]]);
      const head = (id: string, x: number, t: string, s: string, c: Tone): Draw => [text(`${id}t`, x, 142, t, { size: 18, wt: 700, a: "m", c }), text(`${id}s`, x, 168, s, { size: 15, a: "m", c: "muted" })];
      const f = [fork.draw({ hot: { X: "accent" }, hotEdges: { "X>D": "accent", "X>Y": "accent" } }), head("hf", 190, "Fork: confounder", "adjust for X", "accent")];
      const c = [chain.draw({ hot: { M: "brand" }, hotEdges: { "D>M": "brand", "M>Y": "brand" } }), head("hc", 480, "Chain: mediator", "keep M for the total effect", "brand")];
      const k = [collider.draw({ hot: { C: "bad" } }), head("hk", 770, "Collider", "never condition on C", "bad")];
      return [
        ["Three shapes explain most adjustment decisions. A fork: X causes both the treatment D and the outcome Y. It opens a backdoor, so adjust for X.", f],
        ["A chain: D works through a mediator M. Adjusting for M removes part of the effect you want, so leave it alone for the total effect.", [f, c]],
        ["A collider: D and Y both cause C. The path is blocked already. Conditioning on C, for example by studying only selected cases, opens it and creates bias.", [f, c, k]],
        ["The backdoor rule: adjust for common causes measured before treatment, and never for anything the treatment causes.", [f, c, k, note("Adjust for pre-treatment common causes only", "accent")]],
      ];
    }),
    scene("Partial out sunshine, fold by fold", () => {
      const p = plot({ id: "pl", x: 140, y: 130, w: 480, h: 290, xd: [-2, 4], yd: [-6, 16], xl: "watering", yl: "height" });
      const axes = p.axes({ xt: [-2, 0, 2, 4], yt: [-5, 0, 5, 10, 15] });
      const mx = mean(plantRows.map((r) => r.d));
      const my = mean(plantRows.map((r) => r.y));
      const dots = (resid: boolean): Draw =>
        plantRows.map((r, i) => {
          const [vx, vy] = resid ? plantResiduals[i]! : [r.d, r.y];
          return p.dot(`p${i}`, vx, vy, { c: r.x ? "accent" : "brand", r: 8 });
        });
      const side = (lines: readonly [string, Tone][]): Draw => lines.map(([s, c], i) => text(`sd${i}`, 660, 200 + i * 40, s, { size: 16, wt: 600, c, w: 250 }));
      return [
        ["Eight plants in two matching folds, so each dot is two plants. Plants in full sun, in orange, got more water, and they also grew taller.", [axes, dots(false), side([["full sun", "accent"], ["shade", "brand"]])]],
        ["One line through all of them says four point two five centimeters per unit of water. Too steep, because sunshine rides along with the water.", [axes, dots(false), p.fn("nv", (d) => my + naivePlantSlope * (d - mx), { c: "muted", from: -1.6, to: 3.4, sw: 2.5 }), side([["full sun", "accent"], ["shade", "brand"], [`unadjusted slope ${fixed(naivePlantSlope, 2)}`, "muted"]])]],
        ["Within each sunshine group the slope is three. That is the effect of water alone.", [axes, dots(false), p.fn("w0", (d) => 3 * d, { c: "brand", from: -1.6, to: 1.6, sw: 2.5 }), p.fn("w1", (d) => 3 * d + 5, { c: "accent", from: 0.4, to: 3.4, sw: 2.5 }), side([["full sun", "accent"], ["shade", "brand"], ["slope within groups: 3", "good"]])]],
        ["Double machine learning does this with flexible models. Predict water and height from sunshine on one fold, subtract on the other, swap folds, and regress residual on residual. The slope is three.", [axes, dots(true), p.fn("rs", (d) => crossFitSlope * d, { c: "good", from: -1.6, to: 1.6, sw: 3 }), side([[`cross-fitted effect ${fixed(crossFitSlope, 2)}`, "good"], ["true effect 3.00", "muted"]]), note("Cross-fitting fixes overfitting bias, not hidden confounding", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Observational data and a 'does X cause Y' question", "Variables that drive both the treatment and the outcome", "Pressure to 'control for everything'"],
    use: "A DAG first, then a matching estimator",
    how: ["Draw the DAG from domain knowledge and timing", "Find a backdoor adjustment set", "Pick matching, IV or cross-fitted DML", "Report the assumptions next to the estimate"],
  },
  check: {
    q: "Which variable should you NOT adjust for when estimating the effect of D on Y?",
    options: ["A common cause of D and Y, measured before D", "A collider caused by both D and Y", "A baseline variable that only predicts Y"],
    answer: 1,
    why: "Conditioning on a collider opens a noncausal path between D and Y and creates selection bias.",
  },
  keep: ["Draw the DAG before choosing controls", "Block backdoors; never condition on colliders", "Cross-fitting helps estimation, not identification"],
};

/* ---------- Model interpretability ---------- */

const rngInterp = lehmer(123457);
const custRows: number[][] = [];
const custScore: number[] = [];
for (let k = 0; k < 200; k++) {
  const row = [10 * rngInterp(), 10 * rngInterp(), 10 * rngInterp()];
  custRows.push(row);
  custScore.push(3 * row[0]! - 2 * row[1]! + 2 * (rngInterp() - 0.5));
}
const design = custRows.map((r) => [1, ...r]);
const coefInterp = solveLinear(
  range(0, 3).map((i) => range(0, 3).map((j) => design.reduce((s, z) => s + z[i]! * z[j]!, 0))),
  range(0, 3).map((i) => design.reduce((s, z, k) => s + z[i]! * custScore[k]!, 0)),
);
const predictInterp = (r: readonly number[]) => coefInterp[0]! + r.reduce((s, v, j) => s + coefInterp[j + 1]! * v, 0);
const mseInterp = (rows: readonly (readonly number[])[]) => mean(rows.map((r, k) => (predictInterp(r) - custScore[k]!) ** 2));
const baseMse = mseInterp(custRows);
const rotated = (j: number) => custRows.map((r, i) => r.map((v, c) => (c === j ? custRows[(i + 100) % 200]![c]! : v)));
const importance = range(0, 2).map((j) => mseInterp(rotated(j)) - baseMse);
const featMeans = range(0, 2).map((j) => mean(custRows.map((r) => r[j]!)));
const firstCustomer = custRows[0]!;
const avgPrediction = predictInterp(featMeans);
const shap = range(0, 2).map((j) => coefInterp[j + 1]! * (firstCustomer[j]! - featMeans[j]!));
const interpretability: Film = {
  slug: "model-interpretability",
  hook: "The model scores this customer 24. Which features pushed it there, and by how much?",
  map: [
    ["Swap the sugar and taste the cake", "Permutation importance", "Shuffle"],
    ["An average slice scores 6", "The baseline prediction", "Cake"],
    ["Plus 13 for extra chocolate", "Per-feature contributions (SHAP)", "Plus"],
  ],
  scenes: [
    scene("Shuffle one column", () => {
      const head = ["customer", "tenure", "support calls", "plan price", "score"];
      const t = table("cu", head, range(0, 3).map((i) => [`#${i + 1}`, ...custRows[i]!.map((v) => fixed(v, 2)), fixed(custScore[i]!, 2)]), { x: 160, y: 150, w: [120, 120, 150, 130, 120], rh: 44, size: 17 });
      const shuffled = rotated(0);
      const vals = Object.fromEntries(range(0, 3).map((i) => [`${i},1`, fixed(shuffled[i]![0]!, 2)]));
      const b = bars("pi", { x: 150, y: 190, w: 660, h: 190, max: 160, labels: ["tenure", "support calls", "plan price"], horizontal: true, labelW: 140, fmt: (v) => fixed(v, 1), size: 17, title: "permutation importance: rise in error (MSE)" });
      return [
        ["Two hundred customers. The true score is three times tenure, minus two times support calls. Plan price does nothing. A linear model learns this with an error of about point three five.", [t.draw(), chip("mse", 480, 400, `baseline MSE ${fixed(baseMse, 3)}`, { c: "brand", size: 16 })]],
        ["Now break tenure: shuffle that one column so it no longer lines up with the scores. The model's error jumps by about one hundred forty-five.", [t.draw({ vals, cols: { 1: "bad" } }), chip("mse", 480, 400, `MSE ${fixed(baseMse, 2)} to ${fixed(baseMse + importance[0]!, 1)}`, { c: "bad", size: 16 })]],
        ["Do the same for each feature. Tenure matters most, then support calls. Shuffling plan price changes nothing: the model ignores it.", b.draw(importance, { c: "brand", hot: { 2: "muted" } })],
        ["On real data, shuffle on a held-out set, repeat the shuffle several times, and average. Here one fixed rotation keeps the numbers reproducible.", [b.draw(importance, { c: "brand", hot: { 2: "muted" } }), note("Global importance: how much the model leans on each feature", "brand")]],
      ];
    }),
    scene("Explain one customer", () => {
      const p = plot({ id: "wf", x: 150, y: 150, w: 620, h: 260, xd: [0, 5], yd: [0, 28], yl: "predicted score" });
      const axes = p.axes({ xt: [[0.5, "average"], [1.5, "tenure"], [2.5, "support calls"], [3.5, "plan price"], [4.5, "prediction"]], yt: [0, 10, 20] });
      const run = [avgPrediction, avgPrediction + shap[0]!, avgPrediction + shap[0]! + shap[1]!, avgPrediction + shap[0]! + shap[1]! + shap[2]!];
      const names = ["tenure", "calls", "price"];
      const who = chip("who", 560, 126, `customer 1: ${names.map((n, j) => `${n} ${fixed(firstCustomer[j]!, 2)}`).join(", ")}`, { size: 15, c: "brand" });
      const step = (j: number): Draw => [p.bar(`b${j + 1}`, j + 1.15, j + 1.85, run[j + 1]!, { from: run[j]!, c: "good", label: `+${fixed(shap[j]!, 2)}` }), p.hline(`k${j}`, run[j]!, { from: j + 0.85, to: j + 1.15, c: "line", sw: 1.5 })];
      const avg = p.bar("b0", 0.15, 0.85, avgPrediction, { c: "muted", label: fixed(avgPrediction, 2) });
      return [
        ["Now explain a single prediction. Start from the model's average prediction over all customers: five point nine two.", [axes, who, avg]],
        ["This customer has long tenure: nine point seven, against an average of about five point four. Three times that difference adds thirteen.", [axes, who, avg, step(0)]],
        ["They also made few support calls. The coefficient is negative, but this customer is below average, so the push is upward: plus five.", [axes, who, avg, step(0), step(1)]],
        ["Plan price adds almost nothing. The pieces add up exactly to the prediction, twenty-three point nine one. That additivity is what SHAP values guarantee.", [axes, who, avg, step(0), step(1), step(2), p.hline("k3", run[3]!, { from: 3.85, to: 4.15, c: "line", sw: 1.5 }), p.bar("b4", 4.15, 4.85, run[3]!, { c: "brand", label: fixed(run[3]!, 2) }), note("Average + contributions = this prediction", "good")]],
      ];
    }),
    scene("What explanations cannot tell you", () => {
      const c = cards(
        "ex",
        [
          { t: "Permutation importance", s: "global: how much the model leans on a feature, measured on held-out data", icon: "Shuffle" },
          { t: "SHAP values", s: "local: why this one prediction, in pieces that add up", icon: "Plus" },
          { t: "Neither is causal", s: "they describe the model; changing the feature may not change the outcome", icon: "TriangleAlert", c: "bad" },
        ],
        { x: 70, y: 160, w: 820, h: 180, size: 18, subSize: 15 },
      );
      return [
        ["Two tools, two questions. Permutation importance asks what the model relies on overall. SHAP asks why it made one prediction.", c.draw({ show: 2 })],
        ["Correlated features cause trouble for both. Shuffling one creates impossible rows, and credit can move between the twins. Group them, or use conditional methods.", c.draw({ show: 2, hot: { 0: "accent", 1: "accent" } })],
        ["And neither one is causal. They tell you how the model behaves, not what would happen if a customer's tenure changed.", [c.draw({ hot: { 2: "bad" } }), note("Explain the model; test causes with experiments", "bad")]],
      ];
    }),
  ],
  spot: {
    see: ["Someone asks why the model said that", "A need to rank features or audit a model", "A single high-stakes prediction to justify"],
    use: "Permutation importance and SHAP values",
    how: ["Compute permutation importance on held-out data", "Repeat shuffles and average", "Explain single cases with SHAP against a background set", "Say plainly that neither is causal"],
  },
  check: {
    q: "Shuffling a feature's column barely changes the model's error. What does that tell you?",
    options: ["The model does not rely on that feature", "The feature has no effect in the real world", "The feature is perfectly correlated with the target"],
    answer: 0,
    why: "Permutation importance describes the model. The feature could still matter causally, or a correlated feature could be carrying its signal.",
  },
  keep: ["Permutation importance: rise in error after shuffling", "SHAP: contributions that add up to the prediction", "Both describe the model, not causes"],
};

/* ---------- Cox proportional hazards ---------- */

const coxData = [[2, 1, 1], [3, 1, 1], [5, 1, 1], [6, 0, 1], [8, 1, 1], [11, 1, 1], [4, 1, 0], [7, 0, 0], [9, 1, 0], [12, 0, 0], [14, 1, 0], [16, 0, 0]] as const;
const riskSums = (beta: number, time: number) => {
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  for (const [tj, , xj] of coxData) {
    if (tj < time) continue;
    const w = Math.exp(beta * xj);
    s0 += w;
    s1 += xj * w;
    s2 += xj * xj * w;
  }
  return { s0, s1, s2 };
};
const coxScoreInfo = (beta: number): [number, number] =>
  coxData.reduce<[number, number]>(
    ([sc, inf], [t, e, x]) => {
      if (!e) return [sc, inf];
      const { s0, s1, s2 } = riskSums(beta, t);
      return [sc + x - s1 / s0, inf + s2 / s0 - (s1 / s0) ** 2];
    },
    [0, 0],
  );
const coxPartialLL = (beta: number) => coxData.reduce((s, [t, e, x]) => (e ? s + beta * x - Math.log(riskSums(beta, t).s0) : s), 0);
const coxPath: number[] = [0];
for (let k = 0; k < 50; k++) {
  const [sc, inf] = coxScoreInfo(coxPath[coxPath.length - 1]!);
  coxPath.push(coxPath[coxPath.length - 1]! + sc / inf);
  if (Math.abs(sc / inf) < 1e-10) break;
}
const coxBeta = coxPath[coxPath.length - 1]!;
const coxSe = 1 / Math.sqrt(coxScoreInfo(coxBeta)[1]);
const z975 = 1.959963984540054;
const hazardRatio = Math.exp(coxBeta);
const ciLow = Math.exp(coxBeta - z975 * coxSe);
const ciHigh = Math.exp(coxBeta + z975 * coxSe);
const coxEvents = coxData.filter(([, e]) => e).sort((a, b) => a[0] - b[0]);
const coxPeople = [...coxData].sort((a, b) => b[2] - a[2]);
const cox: Film = {
  slug: "cox-proportional-hazards",
  hook: "One group seems to leave sooner. How much faster, when some people have not left yet?",
  map: [
    ["Runners dropping out of a long race", "Events over time", "Footprints"],
    ["Everyone still running right now", "The risk set", "Users"],
    ["Which group drops out faster", "The hazard ratio", "Scale"],
  ],
  scenes: [
    scene("Who leaves, and when", () => {
      const L = lanes("cx", { t: [0, 17], lanes: coxPeople.map(([, , x]) => `group ${x}`), y: 118, lh: 26, labelW: 90, size: 13 });
      const people = (o?: (t: number) => number | undefined): Draw =>
        coxPeople.map(([t, e, x], i) => {
          const op = o?.(t);
          const fade = op === undefined ? {} : { o: op };
          return [L.span(`s${i}`, i, 0, t, "", { c: x ? "accent" : "brand", h: 9, ...fade }), L.event(`e${i}`, i, t, "", { c: e ? "bad" : x ? "accent" : "brand", look: e ? "solid" : "line", r: 6, ...fade })];
        });
      const base = L.base([0, 4, 8, 12, [16, "16 months"]]);
      return [
        ["Twelve employees, followed from their start date. Six are in group one, in orange, and six in group zero. A red dot is an exit. A hollow end means still employed when observation stopped.", [base, people()]],
        ["At the first exit, month two, everyone is at risk: six from each group. The person who left came from group one.", [base, people(), L.cursor(2, "month 2", "accent"), note("Month 2: 12 at risk (6 and 6); the exit is from group 1", "accent")]],
        ["At month nine only five remain at risk: one from group one, four from group zero. This exit came from group zero.", [base, people((t) => (t >= 9 ? undefined : 0.3)), L.cursor(9, "month 9", "accent"), note("Month 9: 5 at risk (1 and 4); the exit is from group 0", "accent")]],
      ];
    }),
    scene("Find the coefficient", () => {
      const t = table(
        "ct",
        ["month", "who left", "at risk, group 1", "at risk, group 0", "expected share"],
        coxEvents.map(([time, , x]) => {
          const n1 = coxData.filter(([tj, , xj]) => tj >= time && xj === 1).length;
          const n0 = coxData.filter(([tj, , xj]) => tj >= time && xj === 0).length;
          return [time, `group ${x}`, n1, n0, fixed(n1 / (n1 + n0), 2)];
        }),
        { x: 140, y: 128, w: [90, 120, 160, 160, 150], rh: 32, size: 16 },
      );
      const score0 = coxScoreInfo(0)[0];
      const ll = range(0, 60).map((i) => -0.5 + (i / 60) * 3.5);
      const lls = ll.map(coxPartialLL);
      const lo = Math.floor(Math.min(...lls)) - 0.5;
      const hi = Math.ceil(Math.max(...lls)) + 0.5;
      const p = plot({ id: "lp", x: 150, y: 140, w: 560, h: 260, xd: [-0.5, 3], yd: [lo, hi], xl: "coefficient", yl: "partial log-likelihood" });
      const axes = p.axes({ xt: [0, 1, 2, 3], yt: [Math.ceil(lo), Math.floor(hi)] });
      const curve = p.fn("pl", coxPartialLL, { c: "brand", from: -0.5, to: 3 });
      const visits = coxPath.slice(0, 4).map((b, i) => p.dot(`nw${i}`, b, coxPartialLL(b), { c: "accent", r: 7, ...(i === 0 ? { label: "start at 0", dx: 14, dy: 20, a: "s" as const } : {}) }));
      return [
        [`At each exit, compare who left with who could have left. If group did not matter, exits would come from group one in proportion to its share of the risk set. Group one leaves more than its share: the score is plus ${fixed(score0, 1)}.`, [t.draw({ hot: Object.fromEntries(coxEvents.map(([, , x], i) => [i, x ? "accent" : "brand"])) as Partial<Record<number, Tone>> }), note(`Score at coefficient 0: +${fixed(score0, 2)}`, "accent")]],
        ["The Cox model finds the coefficient that makes the observed exits most likely. Newton's method climbs the partial likelihood in a few steps.", [axes, curve, visits]],
        [`It converges at ${fixed(coxBeta, 3)} after five steps. Exponentiate it, and the hazard ratio is ${fixed(hazardRatio, 2)}.`, [axes, curve, visits, p.dot("top", coxBeta, coxPartialLL(coxBeta), { c: "good", r: 9, label: `beta ${fixed(coxBeta, 3)}, HR ${fixed(hazardRatio, 2)}`, dy: -22 })]],
      ];
    }),
    scene("Read the hazard ratio", () => {
      const lg = (v: number) => Math.log10(v);
      const p = plot({ id: "hr", x: 140, y: 220, w: 680, h: 90, xd: [lg(0.4), lg(40)], yd: [0, 1], xl: "hazard ratio (log scale)" });
      const axes = p.axes({ xt: [[lg(0.5), "0.5"], [0, "1"], [lg(2), "2"], [lg(5), "5"], [lg(10), "10"], [lg(25), "25"]] });
      const point = p.dot("pt", lg(hazardRatio), 0.5, { c: "accent", r: 10, label: `HR ${fixed(hazardRatio, 2)}`, dy: -28 });
      const ci = [line("ci", [p.px(lg(ciLow)), p.py(0.5), p.px(lg(ciHigh)), p.py(0.5)], { c: "accent", sw: 4 }), line("cl", [p.px(lg(ciLow)), p.py(0.5) - 12, p.px(lg(ciLow)), p.py(0.5) + 12], { c: "accent", sw: 3 }), line("ch", [p.px(lg(ciHigh)), p.py(0.5) - 12, p.px(lg(ciHigh)), p.py(0.5) + 12], { c: "accent", sw: 3 })];
      const one = p.vline("one", 0, { c: "muted", label: "no difference", dy: -8 });
      return [
        ["A hazard ratio of four point six three means that, at any moment, an employee in group one still on the job is about four and a half times as likely to leave as one in group zero.", [axes, one, point]],
        [`But with twelve people and eight exits, the ninety-five percent interval runs from ${fixed(ciLow, 2)} to ${fixed(ciHigh, 2)}. It includes one, so the data cannot rule out no difference.`, [axes, one, ci, point, stat("cis", 480, 380, `95% CI ${fixed(ciLow, 2)} to ${fixed(ciHigh, 2)}`, "includes 1: not conclusive", "accent", 24, 400)]],
        ["The model also assumes the ratio is constant over time. Check that with Schoenfeld residuals, and report absolute risks, such as the share still employed at one year, beside the ratio.", [axes, one, ci, point, stat("cis", 480, 380, `95% CI ${fixed(ciLow, 2)} to ${fixed(ciHigh, 2)}`, "includes 1: not conclusive", "accent", 24, 400), note("Check proportional hazards; report absolute risks too", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["Time-to-event data with censoring", "A question about which factors speed up or slow down the event", "Covariates to adjust for"],
    use: "A Cox proportional hazards model",
    how: ["Fix time zero and the event definition", "Fit the partial likelihood", "Report the hazard ratio with its interval", "Check proportional hazards; show absolute risks"],
  },
  check: {
    q: "A Cox model gives a hazard ratio of 4.6 with a 95% CI of 0.9 to 25. What is the right summary?",
    options: ["Group 1 certainly leaves faster", "The estimate is large, but the data are consistent with no difference", "Group 1 stays 4.6 times shorter on average"],
    answer: 1,
    why: "The interval includes 1. And a hazard ratio compares instantaneous rates, not average durations.",
  },
  keep: ["Compare each event with its risk set", "exp(beta) is the hazard ratio", "Check proportional hazards and the interval"],
};

/* ---------- Quasi-experiments ---------- */

const asthma = [41.3, 41.3, 41.0, 41.1, 42.7, 43.6, 43.6, 43.6, 43.8, 45.5, 45.9, 45.7, 41.7, 41.0, 40.5, 41.7, 42.0, 41.5, 41.1, 42.0, 42.6, 41.6, 42.2, 41.9];
const segmentedFit = (y: readonly number[], start: number) => {
  const X = y.map((_, i) => [1, i + 1, i + 1 >= start ? 1 : 0, Math.max(i + 1 - start, 0)]);
  const xtx = range(0, 3).map((i) => range(0, 3).map((j) => X.reduce((s, r) => s + r[i]! * r[j]!, 0)));
  const beta = solveLinear(xtx, range(0, 3).map((i) => X.reduce((s, r, k) => s + r[i]! * y[k]!, 0)));
  const resid = X.map((r, k) => y[k]! - r.reduce((s, v, j) => s + v * beta[j]!, 0));
  const rss = resid.reduce((s, e) => s + e * e, 0);
  const se = range(0, 3).map((j) => Math.sqrt((rss / (y.length - 4)) * solveLinear(xtx, range(0, 3).map((i) => (i === j ? 1 : 0)))[j]!));
  const dw = range(1, resid.length - 1).reduce((s, i) => s + (resid[i]! - resid[i - 1]!) ** 2, 0) / rss;
  return { beta, se, dw };
};
const its = segmentedFit(asthma, 13);
const placebo = segmentedFit(asthma.slice(0, 12), 7);
const itsLine = (f: { beta: number[] }, start: number) => (t: number) => f.beta[0]! + f.beta[1]! * t + (t >= start ? f.beta[2]! + f.beta[3]! * (t - start) : 0);
const preMean = mean(asthma.slice(0, 12));
const postMean = mean(asthma.slice(12));
const quasi: Film = {
  slug: "quasi-experiments",
  hook: "A smoke-free law starts in month 13. Did children's asthma visits fall because of it, or were they going to fall anyway?",
  map: [
    ["A town bans smoking", "An intervention date", "CalendarDays"],
    ["The line jumps down", "A level change", "TrendingDown"],
    ["Lower than its old path", "The counterfactual trend", "ChartLine"],
  ],
  scenes: [
    scene("A law starts in month 13", () => {
      const p = plot({ id: "it", x: 120, y: 130, w: 680, h: 280, xd: [0, 25], yd: [38, 54], xl: "month", yl: "asthma visits per 100,000 children" });
      const axes = p.axes({ xt: [0, 6, 12, 18, 24], yt: [40, 45, 50] });
      const pts = asthma.map((v, i) => p.dot(`m${i}`, i + 1, v, { c: i < 12 ? "brand" : "accent", r: 5 }));
      const law = p.vline("law", 12.5, { c: "ink", label: "law starts", dy: 2 });
      return [
        ["Monthly asthma emergency visits per hundred thousand children, over two years. A smoke-free law starts in month thirteen.", [axes, pts]],
        [`Compare averages: ${fixed(preMean, 1)} before and ${fixed(postMean, 1)} after. A small drop. But the rate was climbing before the law, so a plain before-and-after comparison misses the real question.`, [axes, pts, law, p.hline("pre", preMean, { from: 1, to: 12, c: "brand", label: `before ${fixed(preMean, 1)}`, a: "s", dy: 18 }), p.hline("post", postMean, { from: 13, to: 24, c: "accent", label: `after ${fixed(postMean, 1)}`, dy: 18 })]],
        ["The real question is: where would the line have gone without the law? An interrupted time series answers it with the trend before the change.", [axes, pts, law, note("Compare with the projected trend, not the old average", "accent")]],
      ];
    }),
    scene("Project the old trend", () => {
      const p = plot({ id: "it", x: 120, y: 130, w: 640, h: 280, xd: [0, 25], yd: [38, 54], xl: "month", yl: "asthma visits per 100,000 children" });
      const axes = p.axes({ xt: [0, 6, 12, 18, 24], yt: [40, 45, 50] });
      const pts = asthma.map((v, i) => p.dot(`m${i}`, i + 1, v, { c: i < 12 ? "brand" : "accent", r: 5 }));
      const law = p.vline("law", 12.5, { c: "ink", label: "law starts", dy: 2 });
      const fit = itsLine(its, 13);
      const old = (t: number) => its.beta[0]! + its.beta[1]! * t;
      const pre = p.fn("pre", fit, { c: "brand", from: 1, to: 12 });
      const post = p.fn("post", fit, { c: "accent", from: 13, to: 24 });
      const cf = p.fn("cf", old, { c: "muted", from: 12, to: 24, dash: true, sw: 2.5 });
      const gap = vgap("gap", p.px(24) + 18, p.py(old(24)), p.py(fit(24)), fixed(fit(24) - old(24), 1), "good");
      return [
        [`Fit a line to the months before the law. The rate was rising by about ${fixed(its.beta[1]!, 2)} visits per month.`, [axes, pts, law, pre]],
        [`At month thirteen the level drops by ${fixed(-its.beta[2]!, 1)}, and the slope falls by ${fixed(-its.beta[3]!, 2)} per month, which leaves the line almost flat.`, [axes, pts, law, pre, post, text("lv", 560, 160, `level ${fixed(its.beta[2]!, 2)} (SE ${fixed(its.se[2]!, 2)})`, { size: 15, wt: 600, c: "accent" }), text("sl", 560, 184, `slope ${fixed(its.beta[3]!, 3)} (SE ${fixed(its.se[3]!, 3)})`, { size: 15, wt: 600, c: "accent" })]],
        [`Project the old trend forward. Without the law, month twenty-four would be near ${fixed(old(24), 1)}. The model says ${fixed(fit(24), 1)}: about nine and a half fewer visits per hundred thousand children each month.`, [axes, pts, law, pre, post, cf, gap, note(`Month 24: ${fixed(fit(24), 1)} vs ${fixed(old(24), 1)} without the law`, "good")]],
      ];
    }),
    scene("Try to break your own result", () => {
      const p = plot({ id: "pb", x: 120, y: 140, w: 480, h: 260, xd: [0, 13], yd: [39, 48], xl: "month (pre-law data only)", yl: "visits" });
      const axes = p.axes({ xt: [1, 4, 7, 10, 12], yt: [40, 44, 48] });
      const pts = asthma.slice(0, 12).map((v, i) => p.dot(`q${i}`, i + 1, v, { c: "brand", r: 5 }));
      const fake = p.vline("fk", 6.5, { c: "muted", label: "fake start", dy: 2 });
      const fit = itsLine(placebo, 7);
      const lines = [p.fn("a", fit, { c: "brand", from: 1, to: 6 }), p.fn("b", fit, { c: "brand", from: 7, to: 12 })];
      const side = (rows: readonly [string, Tone][]): Draw => rows.map(([s, c], i) => text(`ps${i}`, 640, 200 + i * 36, s, { size: 16, wt: 600, c, w: 270 }));
      return [
        [`A placebo test: pretend the law started in month seven, and fit only the pre-law months. The fake level change is ${fixed(placebo.beta[2]!, 2)}, with a standard error of ${fixed(placebo.se[2]!, 2)}. Nothing there, as it should be.`, [axes, pts, fake, lines, side([[`placebo level ${fixed(placebo.beta[2]!, 2)} (SE ${fixed(placebo.se[2]!, 2)})`, "muted"], [`placebo slope ${placebo.beta[3]! >= 0 ? "+" : ""}${fixed(placebo.beta[3]!, 3)} (SE ${fixed(placebo.se[3]!, 3)})`, "muted"]])]],
        [`The Durbin-Watson statistic on the main model is ${fixed(its.dw, 2)}, close to two, so neighboring months are not strongly correlated. If they were, you would need Newey-West errors or an ARIMA model.`, [axes, pts, fake, lines, side([[`placebo level ${fixed(placebo.beta[2]!, 2)} (SE ${fixed(placebo.se[2]!, 2)})`, "muted"], [`placebo slope ${placebo.beta[3]! >= 0 ? "+" : ""}${fixed(placebo.beta[3]!, 3)} (SE ${fixed(placebo.se[3]!, 3)})`, "muted"], [`Durbin-Watson ${fixed(its.dw, 2)}`, "good"]])]],
        ["One threat remains: anything else that changed in month thirteen. A comparison series from a place without the law, or a synthetic control, helps rule that out.", [axes, pts, fake, lines, side([[`placebo level ${fixed(placebo.beta[2]!, 2)} (SE ${fixed(placebo.se[2]!, 2)})`, "muted"], [`placebo slope ${placebo.beta[3]! >= 0 ? "+" : ""}${fixed(placebo.beta[3]!, 3)} (SE ${fixed(placebo.se[3]!, 3)})`, "muted"], [`Durbin-Watson ${fixed(its.dw, 2)}`, "good"]]), note("Fix the date first; test placebos and a comparison series", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A policy or rollout with a known start date", "Many time points before and after", "No randomization, and no way to get it"],
    use: "An interrupted time series (segmented regression)",
    how: ["Fix the start date and model in advance", "Estimate the level and slope change", "Compare with the projected pre-trend", "Run placebo dates and check autocorrelation"],
  },
  check: {
    q: "In an interrupted time series, what is the counterfactual for the post-period?",
    options: ["The pre-period average", "The pre-intervention trend projected forward", "The post-period average"],
    answer: 1,
    why: "The question is where the series would have gone without the change, which is the old trend continued, not the old average.",
  },
  keep: ["Compare with the projected trend, not the old average", "Level change plus slope change", "Placebo dates and autocorrelation checks"],
};

export const mlC: Film[] = [textAsData, didInference, kaplanMeier, identification, interpretability, cox, quasi];
