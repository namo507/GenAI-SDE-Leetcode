/** Storyboards: scales, annotation agreement, small areas, rate models, multilevel models and pay equity. */
import { arrow, bars, box, chip, circle, crowd, dot, fixed, graph, line, matrix, note, plot, range, rect, rich, rng, scene, stat, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const scales: Film = {
  slug: "scale-reliability",
  hook: "Four questions about the same feeling. What if one of them is asked upside down?",
  map: [
    ["Four questions about liking school", "Items of one scale", "ListChecks"],
    ["'I want to stay home'", "A negatively worded item", "Undo2"],
    ["Flipping that answer first", "Reverse coding: 6 - x", "RefreshCw"],
  ],
  scenes: [
    scene("Flip the upside-down question", () => {
      const items = ["I like my class", "I learn a lot", "I want to leave", "I feel I belong"];
      const view = (vals: number[], flipped: boolean): Draw => [
        items.map((q, i) => [text(`q${i}`, 330, 170 + i * 62, q, { size: 18, wt: 600, a: "e", c: i === 2 ? "accent" : "ink" }), rect(`b${i}`, 346, 152 + i * 62, vals[i]! * 80, 36, { c: i === 2 ? "accent" : "brand", look: "solid", r: 5 }), text(`v${i}`, 356 + vals[i]! * 80, 170 + i * 62, vals[i]!, { size: 19, wt: 700 })]),
        stat("avg", 840, 240, fixed(vals.reduce((a, b) => a + b, 0) / 4, 2), flipped ? "average, item 3 reversed" : "average as entered", flipped ? "good" : "bad", 40, 200),
      ];
      return [
        ["A very happy student answers four questions on a one-to-five scale. Five, five, and five for belonging. But question three asks if they want to leave, so they honestly answer one.", view([5, 5, 1, 5], false)],
        ["Add the raw answers, and the happy student looks only fairly happy. Flip question three first, six minus the answer, and every item points the same way.", view([5, 5, 5, 5], true)],
      ];
    }),
    scene("Do the items move together?", () => {
      const before = [[1, 0.9, -0.95, 0.8], [0.9, 1, -0.8, 0.75], [-0.95, -0.8, 1, -0.85], [0.8, 0.75, -0.85, 1]];
      const after = before.map((r, i) => r.map((v, j) => ((i === 2) !== (j === 2) ? -v : v)));
      const m = (vals: number[][], k: string) => matrix(k, vals, { x: 170, y: 170, cw: 66, ch: 56, gap: 4, cols: ["q1", "q2", "q3", "q4"], rows: ["q1", "q2", "q3", "q4"], tone: "brand" }).draw({ vals, heat: (v) => Math.abs(v), fmt: (v) => fixed(Number(v), 2), hot: Object.fromEntries(range(0, 3).flatMap((i) => range(0, 3).filter((j) => vals[i]![j]! < 0).map((j) => [`${i},${j}`, "bad" as Tone]))) });
      return [
        ["Cronbach's alpha asks whether the items rise and fall together. Before the flip, question three moves against all the others, and alpha even turns negative.", [m(before, "c"), stat("a", 720, 260, "-0.72", "alpha, item 3 not reversed", "bad", 44, 240)]],
        ["After the flip, everything correlates positively, and alpha jumps to zero point nine six. A sudden low alpha is often just a forgotten reverse code.", [m(after, "c"), stat("a", 720, 260, "0.96", "alpha, item 3 reversed", "good", 44, 240), note("Check the item correlations before you average", "good")]],
      ];
    }),
    scene("Reliable is not the same as valid", () => {
      const r = rng(4);
      const target = (id: string, cx: number, ox: number, spread: number, c: Tone, label: string): Draw => [[60, 42, 22].map((rad, k) => circle(`${id}r${k}`, cx, 270, rad * 1.6, { look: "line", sw: 1.5 })), dot(`${id}c`, cx, 270, 5, "ink"), range(0, 9).map((i) => dot(`${id}h${i}`, cx + ox + (r() - 0.5) * spread, 270 - 24 + (r() - 0.5) * spread, 7, c)), text(`${id}t`, cx, 400, label, { size: 18, wt: 700, a: "m", c })];
      return [
        ["Alpha only measures consistency. These hits are tightly grouped, but far from the center: a reliable scale that measures the wrong thing.", target("a", 300, 46, 26, "accent", "reliable, not valid")],
        ["Validity needs other evidence: experts check the content, the items form one factor, and the score predicts what it should. Here the hits are spread out, yet centered.", [target("a", 300, 46, 26, "accent", "reliable, not valid"), target("b", 660, 0, 90, "violet", "valid on average, noisy"), note("Alpha for consistency, other evidence for meaning", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Several questions combined into one score", "Agree/disagree items with mixed wording", "A very low or negative alpha"],
    use: "Reverse code, then check consistency",
    how: ["Flip negative items: 6 - x on a 1-5 scale", "Check item-rest correlations", "Report alpha or omega with the item count", "Add validity evidence before using the score"],
  },
  check: {
    q: "A 40-item scale has alpha 0.92. Does that prove it measures a single concept?",
    options: ["Yes, alpha above 0.9 proves it", "No, long scales get high alpha even with several concepts", "Only if the sample is large"],
    answer: 1,
    why: "Alpha grows with the number of items. A factor analysis tells you whether one concept explains the answers.",
  },
  keep: ["Reverse negative items before any average", "Alpha measures consistency, not meaning", "Gather validity evidence from content, structure and prediction"],
};

const annotation: Film = {
  slug: "annotation-reliability",
  hook: "Two judges agree 75% of the time. Is that good, or would guessing get close?",
  map: [
    ["Judges who mostly say 'okay'", "Raters with skewed label habits", "Gavel"],
    ["Agreeing just by both saying okay", "Chance agreement p_e", "Dices"],
    ["Better than guessing with the same habits", "Cohen's kappa", "Scale"],
  ],
  scenes: [
    scene("Line up the two coders", () => {
      const conf = [[6, 0, 0], [3, 5, 0], [1, 1, 4]];
      const m = matrix("m", conf, { x: 290, y: 180, cw: 100, ch: 74, gap: 6, size: 22, cols: ["model: pos", "model: neu", "model: neg"], rows: ["human: pos", "human: neu", "human: neg"] });
      return [
        ["A human expert and a language model label the same twenty texts. Put the human's label on the rows and the model's on the columns.", m.draw({ heat: (v) => v / 6 })],
        ["The diagonal is where they agree: six plus five plus four, fifteen of twenty, seventy-five percent. Off the diagonal, the model calls three neutral texts positive.", [m.draw({ heat: (v) => v / 6, hot: { "0,0": "good", "1,1": "good", "2,2": "good", "1,0": "bad" } }), chip("agree", 480, 450, "observed agreement 15 / 20 = 0.75", { c: "good", size: 16 })]],
      ];
    }),
    scene("Subtract the agreement luck would give", () => {
      const b = bars("b", { x: 220, y: 170, w: 520, h: 220, max: 1, labels: ["observed", "by chance", "kappa"], fmt: (v) => fixed(v, 2) });
      return [
        ["How much would two coders agree by luck alone, if each just kept their own label habits? Multiply how often each uses each label, and add: zero point three three.", b.draw([0.75, 0.33, null], { hot: { 0: "good", 1: "muted" } })],
        ["Kappa compares the real agreement with that luck. Point seven five minus point three three, divided by one minus point three three: zero point six three. Moderate to substantial.", [b.draw([0.75, 0.33, 0.63], { hot: { 0: "good", 1: "muted", 2: "violet" } }), rich("f", 480, 446, ["κ = ", ["(0.75 - 0.33)", "good"], " / ", ["(1 - 0.33)", "muted"], " = ", ["0.63", "violet", 700]], { size: 19 })]],
      ];
    }),
    scene("Where do the errors land?", () => {
      const r = bars("r", { x: 120, y: 170, w: 330, h: 210, max: 1, labels: ["positive", "neutral", "negative"], fmt: (v) => `${Math.round(v * 100)}%`, title: "Recall by true label" });
      const s = bars("s", { x: 560, y: 170, w: 300, h: 210, max: 0.6, labels: ["human", "model"], fmt: (v) => `${Math.round(v * 100)}%`, title: "Share labeled positive" });
      return [
        ["Per class, the model finds every positive text, but only five of eight neutral ones. Its errors are not random: they lean toward positive.", r.draw([1, 0.625, 0.667], { hot: { 0: "good", 1: "bad", 2: "accent" } })],
        ["That shifts the totals: thirty percent positive by the human, fifty percent by the model. Any study that counts positive texts would be biased. Validate before you scale up.", [r.draw([1, 0.625, 0.667], { hot: { 0: "good", 1: "bad", 2: "accent" } }), s.draw([0.3, 0.5], { hot: { 0: "muted", 1: "bad" } }), note("A coder is an instrument: measure its error first", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Labels from people or models feed an analysis", "One class is much more common than the others", "A model replaces human coders"],
    use: "Agreement beyond chance, plus the confusion matrix",
    how: ["Double-code a representative sample", "Report kappa or Krippendorff's alpha", "Read per-class recall and label shares", "Fix the prompt and model version, log everything"],
  },
  check: {
    q: "Two coders agree on 95% of texts, but 95% of texts are 'neutral'. What is kappa likely to be?",
    options: ["Close to 0.95", "Possibly close to 0, since guessing 'neutral' gets the same", "Exactly 1"],
    answer: 1,
    why: "With one dominant label, chance agreement is already about 0.9. Kappa measures only the part above that.",
  },
  keep: ["Raw agreement is inflated by common labels", "Kappa = (observed - chance) / (1 - chance)", "Check where errors land, not just how many"],
};

const areas = [{ k: "A", c: 0, n: 300 }, { k: "B", c: 30, n: 4000 }, { k: "C", c: 5, n: 250 }, { k: "D", c: 35, n: 6000 }, { k: "E", c: 3, n: 200 }, { k: "F", c: 42, n: 5000 }];
function smooth() {
  const N = areas.reduce((s, a) => s + a.n, 0);
  const m = areas.reduce((s, a) => s + a.c, 0) / N;
  const s2 = areas.reduce((s, a) => s + a.n * (a.c / a.n - m) ** 2, 0) / N;
  const A = Math.max(0, s2 - m / (N / areas.length));
  return { m, rows: areas.map((a) => { const w = A / (A + m / a.n); return { ...a, raw: (a.c / a.n) * 1000, w, eb: (m + w * (a.c / a.n - m)) * 1000 }; }) };
}
const smallArea: Film = {
  slug: "small-area-rates",
  hook: "A tiny village shows the highest rate on the map. Is it really the sickest place?",
  map: [
    ["One lucky game", "A rate from a tiny population", "Dices"],
    ["Assume average until proven", "Shrink toward the overall rate", "Magnet"],
    ["Enough games played", "A large population keeps its own rate", "Users"],
  ],
  scenes: [
    scene("Small places make extreme rates", () => {
      const { m, rows } = smooth();
      const p = plot({ x: 130, y: 130, w: 700, h: 280, xd: [0, 6500], yd: [0, 24], xl: "population", yl: "cases per 1,000" });
      const funnel = (sgn: number) => (n: number) => Math.max(0, (m + sgn * 2 * Math.sqrt(m / Math.max(60, n))) * 1000);
      return [
        ["Six areas. Area C has five cases among two hundred fifty people: twenty per thousand, almost three times the average. Area A has none: zero per thousand.", [p.axes({ xt: [0, 2000, 4000, 6000], yt: [0, 7.3, 15, 20] }), rows.map((r) => p.dot(r.k, r.n, r.raw, { c: r.n < 500 ? "bad" : "brand", r: 9, label: `${r.k}  ${fixed(r.raw, 1)}`, dx: 16, dy: 0, a: "s" }))]],
        ["Draw the range that pure chance allows for each population size. It is a funnel: wide for small places, narrow for big ones. Both extremes sit inside the funnel. They may be nothing but noise.", [p.axes({ xt: [0, 2000, 4000, 6000], yt: [0, 7.3, 15, 20] }), p.fn("hi", funnel(1), { c: "accent", dash: true, from: 120 }), p.fn("lo", funnel(-1), { c: "accent", dash: true, from: 120 }), p.hline("m", m * 1000, { c: "muted", label: "overall 7.3" }), rows.map((r) => p.dot(r.k, r.n, r.raw, { c: r.n < 500 ? "bad" : "brand", r: 9, label: `${r.k}  ${fixed(r.raw, 1)}`, dx: 16, dy: 0, a: "s" }))]],
      ];
    }),
    scene("Shrink by how little you know", () => {
      const { rows } = smooth();
      const p = plot({ x: 200, y: 130, w: 640, h: 290, xd: [-0.5, 22], yd: [-0.5, 5.5], xl: "cases per 1,000" });
      const view = (u: number): Draw => [p.axes({ xt: [0, 5, 7.3, 10, 15, 20], yt: [] }), p.vline("m", 7.3, { c: "muted", label: "overall", to: 5.4 }), rows.map((r, i) => [text(`n${r.k}`, 190, p.py(5 - i), `${r.k}  (${r.n.toLocaleString("en-US")})`, { size: 16, wt: 600, a: "e" }), u > 0 ? line(`l${r.k}`, [p.px(r.raw), p.py(5 - i), p.px(r.raw + (r.eb - r.raw) * u), p.py(5 - i)], { c: "line", sw: 2 }) : null, dot(`o${r.k}`, p.px(r.raw), p.py(5 - i), 6, "muted"), dot(`d${r.k}`, p.px(r.raw + (r.eb - r.raw) * u), p.py(5 - i), 9, r.n < 500 ? "bad" : "brand")])];
      return [
        ["Empirical Bayes blends each area's own rate with the overall rate. The weight on its own data grows with its population.", view(0)],
        ["C keeps only about nine percent of its own rate and lands near eight. A climbs from zero to six and a half. D, with six thousand people, barely moves.", view(1)],
        ["The map now shows differences that are likely real, instead of whatever the smallest places did by chance.", [view(1), note("Small n: pulled hard. Large n: speaks for itself.", "good")]],
      ];
    }),
    scene("Do neighbors look alike?", () => {
      const { rows } = smooth();
      const tile = (r: (typeof rows)[number], i: number, v: number, lo: number, hi: number): Draw => { const x = 230 + (i % 3) * 170; const y = 150 + Math.floor(i / 3) * 140; const u = (v - lo) / (hi - lo); return [rect(`t${r.k}`, x, y, 160, 130, { fill: "brand", stroke: "surface", sw: 3, r: 8, fo: 0.12 + 0.75 * u }), text(`k${r.k}`, x + 80, y + 50, r.k, { size: 24, wt: 700, a: "m", c: u > 0.55 ? "bg" : "ink" }), text(`v${r.k}`, x + 80, y + 88, fixed(v, 1), { size: 18, wt: 600, a: "m", c: u > 0.55 ? "bg" : "ink" })]; };
      return [
        ["Color the map by raw rates, and the pattern is just noise: the tiny areas stand out. Moran's I, which measures whether neighbors resemble each other, is close to zero.", [rows.map((r, i) => tile(r, i, r.raw, 0, 20)), chip("mi", 480, 440, "Moran's I on raw rates ≈ 0", { c: "muted", size: 16 })]],
        ["On smoothed rates, a real pattern appears: the west column is lowest. Moran's I is about zero point three three. Clusters like this are where public health teams look first.", [rows.map((r, i) => tile(r, i, r.eb, 6, 8.5)), chip("mi", 480, 440, "Moran's I on smoothed rates ≈ 0.33", { c: "brand", size: 16 })]],
      ];
    }),
  ],
  spot: {
    see: ["A map of rates by county, tract or school", "The top and bottom ranks are all tiny places", "Counts below 10 or 20 per area"],
    use: "Smooth, then look for spatial structure",
    how: ["Plot rates against population: a funnel", "Shrink with empirical Bayes or a hierarchical model", "Test neighbors with Moran's I and permutations", "Suppress or flag very small counts"],
  },
  check: {
    q: "Why does a ranking of raw county rates put small counties at both the top and the bottom?",
    options: ["Small counties are more extreme in reality", "Small populations have the largest chance variation", "Big counties are averaged wrongly"],
    answer: 1,
    why: "A few cases more or less swing a small county's rate wildly. That is variance, not health.",
  },
  keep: ["Small denominators produce extreme rates by chance", "Shrinkage weight depends on population size", "Look for neighbors that resemble each other only after smoothing"],
};

const poissonReg: Film = {
  slug: "poisson-rate-regression",
  hook: "One class went to the nurse 40 times, another 10 times. Which class is sicker?",
  map: [
    ["Counting nurse visits", "Event counts", "Hospital"],
    ["Dividing by child-days watched", "The offset log(person-time)", "CalendarDays"],
    ["How many times more visits", "The rate ratio exp(β)", "X"],
  ],
  scenes: [
    scene("Counts need their time", () => {
      const cellsP: [string, number, number][] = [["unexposed, younger", 10, 5000], ["exposed, younger", 18, 4000], ["unexposed, older", 40, 4000], ["exposed, older", 45, 2500]];
      const t = table("t", ["group", "events", "person-years", "per 1,000"], cellsP.map(([g, e, py]) => [g, e, py, Number(fixed((e / py) * 1000, 1))]), { x: 120, y: 150, w: [250, 110, 150, 120], rh: 52, size: 18 });
      return [
        ["Four groups, with different numbers of events. But they were watched for very different amounts of time.", t.draw({ hideCols: [3] })],
        ["Divide by person-years to get rates. Now the groups can be compared. Exposure raises the rate, and age raises it even more.", t.draw({ cols: { 3: "brand" } })],
      ];
    }),
    scene("The offset turns counts into rates", () => {
      return [
        ["Poisson regression models the logarithm of the expected count. We add log person-time with a fixed coefficient of one, the offset. That makes everything else describe the rate.", [rich("eq", 480, 200, [["log(expected events)", "ink", 700], " = ", ["log(person-years)", "accent", 700], " + β₀ + ", ["β₁ · exposed", "brand", 700], " + β₂ · older"], { size: 21 }), text("o", 480, 250, "offset: coefficient fixed at 1", { size: 16, a: "m", c: "accent" })]],
        ["Exponentiate a coefficient, and you get a rate ratio. Ignoring age, exposure looks like one point seven four times the rate. Adjusted for age, it is one point nine.", [rich("eq", 480, 200, [["log(expected events)", "ink", 700], " = ", ["log(person-years)", "accent", 700], " + β₀ + ", ["β₁ · exposed", "brand", 700], " + β₂ · older"], { size: 21 }), text("o", 480, 250, "offset: coefficient fixed at 1", { size: 16, a: "m", c: "accent" }), stat("c", 320, 340, "1.74", "crude rate ratio", "muted", 40, 200), arrow("ar", 420, 340, 540, 340, { c: "brand", sw: 3 }), stat("a", 640, 340, "1.90", "age-adjusted rate ratio (1.31 to 2.75)", "brand", 40, 260)]],
        ["Why did it grow? The exposed people were younger, and young people have fewer events anyway. Age was hiding part of the effect.", [stat("c", 320, 230, "1.74", "crude rate ratio", "muted", 40, 200), arrow("ar", 420, 230, 540, 230, { c: "brand", sw: 3 }), stat("a", 640, 230, "1.90", "age-adjusted rate ratio", "brand", 40, 200), note("Exposed person-time was younger: age masked the effect", "accent", 400)]],
      ];
    }),
    scene("Check the spread before trusting the errors", () => {
      const p = plot({ x: 140, y: 140, w: 700, h: 260, xd: [-0.5, 14.5], yd: [0, 0.22], xl: "events per clinic and month" });
      const pois = (k: number) => (Math.exp(-4) * 4 ** k) / range(1, k).reduce((f, i) => f * i, 1);
      const nb = (k: number) => { const r = 1.2; const q = r / (r + 4); let c = Math.exp(r * Math.log(q)); for (let i = 1; i <= k; i++) c *= ((r + i - 1) / i) * (1 - q); return c; };
      return [
        ["A Poisson model promises that the variance equals the mean. Real counts often vary much more: some clinics have calm months, others have outbreaks.", [p.axes({ xt: range(0, 14, ), yt: [] }), range(0, 14).map((k) => p.bar(`p${k}`, k - 0.35, k + 0.35, pois(k), { c: "brand", fo: 0.7 }))]],
        ["Then the standard errors are too small and everything looks significant. Compare the Pearson dispersion with one. If it is much larger, use a negative binomial model or robust errors.", [p.axes({ xt: range(0, 14), yt: [] }), range(0, 14).map((k) => p.bar(`p${k}`, k - 0.35, k + 0.35, pois(k), { c: "brand", fo: 0.25 })), range(0, 14).map((k) => p.bar(`n${k}`, k - 0.2, k + 0.2, nb(k), { c: "accent", fo: 0.9 })), text("l1", 840, 160, "Poisson, same mean", { size: 16, wt: 600, a: "e", c: "brand" }), text("l2", 840, 186, "real counts: wider", { size: 16, wt: 600, a: "e", c: "accent" })]],
      ];
    }),
  ],
  spot: {
    see: ["Event counts with different follow-up times", "Rates compared across groups with confounders", "Counts with many zeros or wild months"],
    use: "Poisson regression with a log offset",
    how: ["glm(events ~ exposed + older,", "    offset = log(person_years),", "    family = poisson)", "exp(coef) = rate ratios", "check dispersion: Pearson χ² / df"],
    code: true,
  },
  check: {
    q: "You model counts but forget the offset. What do the coefficients now describe?",
    options: ["Rate ratios, as before", "Ratios of raw counts, mixed up with differences in follow-up time", "Odds ratios"],
    answer: 1,
    why: "Without the offset, a group watched twice as long looks twice as risky. The offset turns counts into rates.",
  },
  keep: ["Model the rate: put log(person-time) in as an offset", "exp(β) is a rate ratio, adjusted for the other terms", "Variance much larger than the mean: negative binomial"],
};

const regions = [{ k: "North", n: 3, y: 4.6, pop: 0.1 }, { k: "East", n: 25, y: 3.4, pop: 0.3 }, { k: "South", n: 6, y: 2.6, pop: 0.15 }, { k: "West", n: 40, y: 3.6, pop: 0.35 }, { k: "Center", n: 2, y: 1.8, pop: 0.1 }];
const TAU2 = 0.864;
const MU = 3.255;
const shrink = (n: number) => 1.2 / n / (1.2 / n + TAU2);
const multilevel: Film = {
  slug: "multilevel-partial-pooling",
  hook: "Only two children were tested in one class. Should their average be the class average?",
  map: [
    ["A class with two tested children", "A small group with a noisy mean", "Users"],
    ["Mixing in the school average", "Partial pooling: shrinkage", "Magnet"],
    ["A class of forty speaks for itself", "Big groups keep their own mean", "School"],
  ],
  scenes: [
    scene("Separate, together, or in between", () => {
      const p = plot({ x: 220, y: 130, w: 620, h: 280, xd: [1.4, 5], yd: [-0.5, 4.5], xl: "average engagement (1 to 5)" });
      const view = (u: number, label: string): Draw => [p.axes({ xt: [2, 3, 3.26, 4, 5].map((v) => [v, v === 3.26 ? "" : String(v)] as const), yt: [] }), p.vline("mu", MU, { c: "muted", label: "center 3.26", to: 4.4 }), regions.map((r, i) => { const pooled = r.y + (MU - r.y) * shrink(r.n) * u; return [text(`n${i}`, 210, p.py(4 - i), `${r.k}  (n = ${r.n})`, { size: 16, wt: 600, a: "e" }), u > 0 ? line(`l${i}`, [p.px(r.y), p.py(4 - i), p.px(pooled), p.py(4 - i)], { c: "line" }) : null, dot(`r${i}`, p.px(r.y), p.py(4 - i), 6, "muted"), dot(`p${i}`, p.px(pooled), p.py(4 - i), 9, r.n < 7 ? "accent" : "brand")]; }), text("lab", 60, 112, label, { size: 17, wt: 700, c: "brand" })];
      return [
        ["Five regions, very different sample sizes. If each region speaks only for itself, the Center region with two people gets one point eight, a wild number.", view(0, "no pooling")],
        ["If we ignore regions, everybody gets the same three point two six, and real differences vanish. Partial pooling takes the middle road. Small regions move a lot toward the center, big ones barely move.", view(1, "partial pooling")],
        ["The amount of shrinkage compares noise with real differences. Center keeps only about sixty percent of its distance; West, with forty people, keeps nearly all of it.", [view(1, "partial pooling"), note("shrinkage = noise / (noise + real variation)", "good", 486)]],
      ];
    }),
    scene("How much is the group, how much the person?", () => {
      const b = bars("b", { x: 200, y: 170, w: 560, h: 200, max: 1.4, labels: ["between regions (τ²)", "within regions (σ²)"], fmt: (v) => fixed(v, 2) });
      return [
        ["Split the variance. Between regions it is zero point eight six, within regions one point two.", b.draw([0.864, 1.2], { hot: { 0: "brand", 1: "muted" } })],
        ["The share that belongs to the group is the intraclass correlation: zero point four two. People in the same region are noticeably alike. Ignore that, and your standard errors are too small.", [b.draw([0.864, 1.2], { hot: { 0: "brand", 1: "muted" } }), rich("icc", 480, 440, ["ICC = 0.86 / (0.86 + 1.2) = ", ["0.42", "brand", 700]], { size: 21 })]],
      ];
    }),
    scene("MRP: estimate every cell, then reweight", () => {
      const resp = regions.map((r) => r.n / 76);
      const t = table("t", ["region", "share of answers", "share of population", "pooled estimate"], regions.map((r, i) => [r.k, `${Math.round(resp[i]! * 100)}%`, `${Math.round(r.pop * 100)}%`, Number(fixed(r.y + (MU - r.y) * shrink(r.n), 2))]), { x: 110, y: 150, w: [130, 200, 220, 190], rh: 46, size: 17 });
      return [
        ["Who answered does not match who lives there. West gave over half the answers but is only thirty-five percent of the population.", t.draw({ hideCols: [3], cols: { 1: "accent", 2: "good" } })],
        ["Multilevel regression and poststratification fixes both problems. Estimate every region with partial pooling, then weight the estimates by population shares, not by answers.", [t.draw({ cols: { 2: "good", 3: "brand" } }), note("MRP = partial pooling + population weights", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["People nested in teams, schools, clinics or regions", "Some groups have only a handful of observations", "Estimates needed for every small group"],
    use: "A multilevel model",
    how: ["lmer(score ~ 1 + (1 | region))", "check the ICC: share of group variance", "predict every region, small ones shrunk", "poststratify with population counts"],
    code: true,
  },
  check: {
    q: "A region has 200 respondents and an extreme mean. How much will partial pooling move it?",
    options: ["A lot, because it is extreme", "Very little, because its mean is precise", "To exactly the center"],
    answer: 1,
    why: "Shrinkage depends on noise, not on how extreme the value is. With 200 people the noise is small, so the data speak for themselves.",
  },
  keep: ["Partial pooling borrows strength from the other groups", "Shrinkage depends on group size and real variation", "The ICC tells you how much people in a group are alike"],
};

const payEquity: Film = {
  slug: "pay-equity-regression",
  hook: "The adjusted pay gap is only 3%. Should the company celebrate?",
  map: [
    ["Older children get more money", "A legitimate pay factor", "Clock"],
    ["Comparing same-age children", "An adjusted gap", "Scale"],
    ["Being held back a grade", "A tainted control", "TriangleAlert"],
  ],
  scenes: [
    scene("The gap shrinks with every control", () => {
      const b = bars("b", { x: 160, y: 160, w: 640, h: 230, max: 13, labels: ["raw gap", "+ experience", "+ experience and level"], fmt: (v) => `${fixed(v, 1)}%`, title: "How much less women earn, in percent" });
      return [
        ["Across all employees, women earn about twelve percent less. That is the raw gap.", b.draw([11.8, null, null], { c: "bad" })],
        ["Compare people with the same experience, and the gap drops to about eight percent. Part of the difference came from experience.", b.draw([11.8, 7.7, null], { hot: { 0: "bad", 1: "accent" } })],
        ["Add job level, and only three percent remain. Tempting to stop here. But is job level a fair thing to control for?", [b.draw([11.8, 7.7, 3.0], { hot: { 0: "bad", 1: "accent", 2: "muted" } }), note("Each control changes the question being asked", "accent")]],
      ];
    }),
    scene("A control can hide the problem", () => {
      const g = graph("g", { gender: { x: 160, y: 270, label: "gender" }, exp: { x: 420, y: 150, label: "experience" }, level: { x: 420, y: 390, label: "job level" }, pay: { x: 760, y: 270, label: "pay" } }, [["exp", "pay"], ["exp", "level"], ["gender", "level", "promoted less often"], ["level", "pay"], ["gender", "pay", "same job, less pay"]], { size: 18 });
      return [
        ["Draw how pay is produced. Experience raises pay and level. Gender can lower pay directly, for the same work. But it can also slow promotions, and level then lowers pay.", g.draw({ hotEdges: { "gender>pay": "bad", "gender>level": "accent" } })],
        ["Control for level, and you compare people in the same level. The promotion path is switched off and disappears from the gap. Level is a tainted control here.", [g.draw({ hotEdges: { "gender>pay": "bad" }, dimEdges: ["gender>level", "level>pay"], dim: ["level"] }), note("Report the gap with and without level, and study promotions", "good")]],
      ];
    }),
    scene("Explained and unexplained parts", () => {
      const W = 600;
      const seg = (k: string, x: number, w: number, c: Tone, label: string, sub: string): Draw => [rect(k, x, 220, w, 80, { c, look: "solid", r: 6 }), text(`${k}t`, x + w / 2, 250, label, { size: 20, wt: 700, a: "m", c: "bg" }), text(`${k}s`, x + w / 2, 330, sub, { size: 16, a: "m", c, w: w + 40 })];
      return [
        ["Oaxaca and Blinder split the raw gap of twelve and a half log points into two parts.", [rect("all", 180, 220, W, 80, { c: "muted", look: "soft", r: 6 }), text("allt", 480, 260, "raw gap: 0.125 log points", { size: 20, wt: 700, a: "m" })]],
        ["About five points are explained by different experience. The other seven are unexplained: the same experience is paid differently. Unexplained does not prove discrimination, but it is where to look.", [seg("e", 180, W * (0.051 / 0.125), "brand", "0.051", "explained by experience"), seg("u", 180 + W * (0.051 / 0.125), W * (0.074 / 0.125), "bad", "0.074", "unexplained: different returns"), note("Look at the process: hiring, raises, promotions", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A pay review with 'adjusted' and 'raw' gaps", "Controls such as level, rating or job title", "A small adjusted gap presented as proof of fairness"],
    use: "Several specifications, plus a decomposition",
    how: ["Regress log pay on group plus pre-determined factors", "Add possibly tainted controls only as a second view", "Decompose with Oaxaca-Blinder", "Study the promotion and rating processes too"],
  },
  check: {
    q: "Controlling for performance rating shrinks the gap to zero. What should you check?",
    options: ["Nothing, the gap is explained", "Whether ratings themselves differ by group for the same work", "Whether the sample is large"],
    answer: 1,
    why: "If ratings are biased, controlling for them hides the very effect you are trying to measure.",
  },
  keep: ["The raw gap and the adjusted gap answer different questions", "Never control for a step that discrimination can affect", "Split the gap into characteristics and returns"],
};

export const statsC: Film[] = [scales, annotation, smallArea, poissonReg, multilevel, payEquity];
void [box, crowd];
