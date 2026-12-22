/** Storyboards: distributions, summaries, tests, intervals, power, multiplicity and epidemiologic measures. */
import { bars, box, chip, crowd, dot, fixed, gaussian, lerp, line, matrix, normalPdf, note, num, plot, range, rect, rng, scene, stat, steps, sweep, table, text } from "@/lib/watch/kit";
import { binom, phi, poisson } from "@/lib/watch/math";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const distributions: Film = {
  slug: "probability-distributions",
  hook: "Coin flips, shooting stars, body heights. Why do such different things follow so few shapes?",
  map: [
    ["Ten flips of an unfair coin", "Binomial: count the successes", "Coins"],
    ["Shooting stars in an hour", "Poisson: count rare events", "Star"],
    ["The heights of a big crowd", "Normal: many small effects", "Users"],
  ],
  scenes: [
    scene("Binomial: how many of ten?", () => {
      const p = plot({ x: 110, y: 200, w: 740, h: 210, xd: [-0.6, 10.6], yd: [0, 0.3], xl: "successes in 10 tries" });
      const hits = [2, 5, 9];
      const coins = (n: number): Draw => range(0, 9).map((i) => (i < n ? { ...dot(`c${i}`, 210 + i * 60, 140, 21, hits.includes(i) ? "good" : "muted"), fo: hits.includes(i) ? 1 : 0.35 } : null));
      const pmf = (show: number, hot?: number): Draw => [p.axes({ xt: range(0, 10), yt: [0, 0.1, 0.2, 0.3] }), range(0, show).map((k) => p.bar(`k${k}`, k - 0.36, k + 0.36, binom(10, 0.3, k), { c: k === hot ? "good" : "brand", fo: k === hot || hot === undefined ? 1 : 0.35, ...(k === hot ? { label: fixed(binom(10, 0.3, k), 3) } : {}) }))];
      return [
        ["Try something ten times. Each try works with probability thirty percent, and the tries do not influence each other. Here, three of them worked.", steps(coins(3), coins(6), coins(10))],
        ["But it could also have been two, or five. The binomial distribution gives the chance of every possible count. Three is the most likely, at about twenty-seven percent.", steps([coins(10), pmf(3)], [coins(10), pmf(10)], [coins(10), pmf(10, 3)])],
        ["The average is simply tries times probability: three. Remember the story. A fixed number of tries, yes or no each time, always the same chance. That is binomial.", [coins(10), pmf(10, 3), p.vline("m", 3, { c: "accent", to: 0.29 }), note("mean = n · p = 10 · 0.3 = 3", "good", 486)]],
      ];
    }),
    scene("Poisson: events that just arrive", () => {
      const p = plot({ x: 110, y: 230, w: 740, h: 190, xd: [-0.6, 8.6], yd: [0, 0.3], xl: "events in one hour" });
      const hours = [[0.2, 0.55], [1.35, 1.5, 1.9], [], [3.1, 3.4, 3.45, 3.8], [4.6]];
      const sky = (n: number): Draw => [line("t", [110, 160, 850, 160], { c: "line" }), range(0, 5).map((h) => line(`tk${h}`, [110 + h * 148, 152, 110 + h * 148, 168], { c: "line" })), hours.slice(0, n).map((ev, h) => [ev.map((e, i) => dot(`e${h}${i}`, 110 + e * 148, 160, 8, "accent")), text(`n${h}`, 184 + h * 148, 126, ev.length, { size: 20, wt: 700, a: "m", c: "accent" })])];
      const pmf = (hot?: number): Draw => [p.axes({ xt: range(0, 8), yt: [0, 0.1, 0.2, 0.3] }), range(0, 8).map((k) => p.bar(`k${k}`, k - 0.36, k + 0.36, poisson(2, k), { c: k === hot ? "good" : "accent", fo: k === hot || hot === undefined ? 1 : 0.35, ...(k === hot ? { label: fixed(poisson(2, k), 3) } : {}) }))];
      return [
        ["Now there are no tries to count. Shooting stars simply appear, on average two per hour. Some hours bring two, some three, some none at all.", steps(...range(1, 5).map(sky))],
        ["The Poisson distribution turns the average rate into chances. An hour with no star at all happens about fourteen percent of the time.", [sky(5), pmf(0)]],
        ["Its signature: the variance equals the mean. If your real counts vary much more than their average, the events are not independent, and Poisson is the wrong story.", [sky(5), pmf(), note("Poisson check: is the variance close to the mean?", "accent", 490)]],
      ];
    }),
    scene("Normal: when many small things add up", () => {
      const conv = (a: number[], b: number[]) => { const out = Array(a.length + b.length - 1).fill(0) as number[]; a.forEach((x, i) => b.forEach((y, j) => { out[i + j]! += x * y; })); return out; };
      const die = Array(6).fill(1 / 6) as number[];
      const sum = (n: number) => range(2, n).reduce((acc) => conv(acc, die), die);
      const p = plot({ x: 110, y: 130, w: 740, h: 270, xd: [-3.6, 3.6], yd: [0, 1.12], xl: "sum of the dice, centered" });
      const shape = (n: number, c: Tone): Draw => { const d = sum(n); const top = Math.max(...d); const mean = (d.length - 1) / 2; const sd = Math.sqrt((n * 35) / 12); return [p.axes({ yt: [] }), d.map((v, i) => { const z = (i - mean) / sd; return Math.abs(z) > 3.5 ? null : p.bar(`d${i - Math.round(mean)}`, z - 0.42 / sd, z + 0.42 / sd, v / top, { c, fo: 0.8 }); }), text("n", 130, 142, `${n} ${n === 1 ? "die" : "dice"}`, { size: 24, wt: 700, c })]; };
      const q = plot({ x: 110, y: 130, w: 740, h: 270, xd: [55, 145], yd: [0, 0.029], id: "q", xl: "value, mean 100, standard deviation 15" });
      const f = (x: number) => normalPdf(x, 100, 15);
      return [
        ["One die is flat: every number is equally likely. Add two dice, and the middle becomes more common. Add five, then ten, and a bell appears.", steps(shape(1, "violet"), shape(2, "violet"), shape(5, "violet"), shape(10, "violet"))],
        ["That is where the normal distribution comes from. Heights, measurement errors, averages: each is a sum of many small, independent effects.", [shape(10, "violet"), p.fn("bell", (z) => Math.exp((-z * z) / 2), { c: "ink", sw: 3 })]],
        ["For a bell, you only need to know how many standard deviations away you are. One hundred thirty is two above the mean, so about ninety-eight percent of values are smaller.", [q.axes({ xt: [70, 85, 100, 115, 130], yt: [] }), q.area("a", f, 55, 130, { c: "brand", fo: 0.25 }), q.fn("f", f, { c: "ink" }), q.vline("v", 130, { label: "130 = 2 sd above", c: "accent", to: 0.02 }), text("p", q.px(100), 330, "97.7%", { size: 30, wt: 700, a: "m", c: "brand" })]],
      ];
    }),
  ],
  spot: {
    see: ["A fixed number of yes/no tries", "Counts of events per hour, page or square kilometer", "Averages, errors and sums of many small effects"],
    use: "Name the story first, then the formula",
    how: ["n tries, same chance p: Binomial(n, p)", "Steady rate, no fixed n: Poisson(rate)", "Many small additive effects: Normal(mean, sd)", "At least 3 is 1 minus at most 2"],
  },
  check: {
    q: "A help desk gets 4 calls per hour on average, but the variance of the hourly counts is 20. What does that tell you?",
    options: ["Poisson fits well", "Calls come in bursts, so plain Poisson understates the extremes", "The average must be wrong"],
    answer: 1,
    why: "Poisson needs a variance close to the mean. Five times larger means clustering or changing rates, for which a negative binomial is a common choice.",
  },
  keep: ["A distribution is a story about how the numbers arise", "Binomial counts successes, Poisson counts arrivals, normal sums effects", "Check independence and variance before trusting the numbers"],
};

const salaries = [32, 35, 38, 40, 41, 45, 47, 52, 58, 120];
const descriptive: Film = {
  slug: "descriptive-stats-clt",
  hook: "One millionaire walks into the room. Which average should you still believe?",
  map: [
    ["Sharing all the money equally", "The mean", "Scale"],
    ["The friend in the middle of the line", "The median", "PersonStanding"],
    ["The secret millionaire", "An outlier", "Coins"],
  ],
  scenes: [
    scene("The mean chases the outlier", () => {
      const p = plot({ x: 90, y: 230, w: 780, h: 90, xd: [25, 125], yd: [0, 1], xl: "salary in thousands" });
      const view = (last: number, tone: Tone = "brand"): Draw => {
        const xs = [...salaries.slice(0, 9), last];
        const mean = xs.reduce((a, b) => a + b, 0) / 10;
        return [
          p.axes({ xt: [30, 40, 50, 60, 80, 100, 120], yt: [], grid: false }),
          xs.map((v, i) => dot(`s${i}`, p.px(v), p.py(0) - 14, 11, i === 9 ? "bad" : "muted")),
          line("ml", [p.px(mean), p.py(0) - 34, p.px(mean), 176], { c: tone, sw: 3 }), text("mt", p.px(mean) + (mean > 47 ? 8 : 6), 164, `mean ${fixed(mean, 1)}`, { size: 18, wt: 700, c: tone }),
          line("dl", [p.px(43), p.py(0) - 34, p.px(43), 216], { c: "good", sw: 3 }), text("dt", p.px(43) - 8, 206, "median 43", { size: 18, wt: 700, a: "e", c: "good" }),
        ];
      };
      return [
        ["Ten salaries on a line. The mean is the balance point of all dots. The median is the middle of the row. While all ten are close together, the two almost agree.", view(60)],
        ["Now drag one salary to the right. The mean follows it, because it must balance the weight. The median does not move at all.", sweep((u) => view(lerp(60, 120, u)))],
        ["At one hundred twenty, the mean is fifty point eight, and eight of ten people earn less than that. If you say average salary, say which average.", [view(120), note("Skewed data: report the median, and show the spread", "good", 420)]],
      ];
    }),
    scene("How far is too far?", () => {
      const p = plot({ x: 90, y: 180, w: 780, h: 150, xd: [25, 125], yd: [0, 1], xl: "salary in thousands" });
      const X = p.px;
      const base: Draw = [p.axes({ xt: [30, 40, 50, 60, 80, 100, 120], yt: [], grid: false }), salaries.slice(0, 9).map((v, i) => dot(`s${i}`, X(v), 312, 9, "muted"))];
      const boxp: Draw = [rect("b", X(38.5), 210, X(50.75) - X(38.5), 62, { c: "brand", r: 4 }), line("md", [X(43), 210, X(43), 272], { c: "brand", sw: 4 }), text("q1", X(38.5) - 6, 196, "Q1 38.5", { size: 15, wt: 600, a: "e" }), text("q3", X(50.75) + 6, 196, "Q3 50.75", { size: 15, wt: 600 })];
      return [
        ["The median tells you the center. For the spread, take the middle half of the data: from the first quartile to the third. That box is twelve point two five wide.", [base, boxp, dot("s9", X(120), 312, 9, "muted")]],
        ["The usual fence sits one and a half box widths beyond the third quartile, at about sixty-nine. Anything past the fence deserves a look.", [base, boxp, line("w", [X(50.75), 241, X(58), 241], { c: "brand", sw: 2.5 }), line("fence", [X(69.12), 200, X(69.12), 326], { c: "accent", dash: true, sw: 2.5 }), text("ft", X(69.12) + 10, 210, "fence: Q3 + 1.5 × IQR = 69.1", { size: 16, wt: 600, c: "accent" }), dot("s9", X(120), 312, 9, "muted")]],
        ["One hundred twenty is outside. That does not mean delete it. It means ask: a typing error, or the boss?", [base, boxp, line("w", [X(50.75), 241, X(58), 241], { c: "brand", sw: 2.5 }), line("fence", [X(69.12), 200, X(69.12), 326], { c: "accent", dash: true, sw: 2.5 }), text("ft", X(69.12) + 10, 210, "fence: Q3 + 1.5 × IQR = 69.1", { size: 16, wt: 600, c: "accent" }), dot("s9", X(120), 312, 13, "bad"), note("An outlier is a question, not an error", "bad", 420)]],
      ];
    }),
    scene("Averages become a bell", () => {
      const fact = (n: number) => range(1, n).reduce((s, i) => s + Math.log(i), 0);
      const dens = (n: number) => (x: number) => (x <= 0 ? (n === 1 ? 1 : 0) : Math.exp(Math.log(n) + (n - 1) * Math.log(n * x) - n * x - fact(n - 1)));
      const p = plot({ x: 110, y: 130, w: 740, h: 280, xd: [0, 4], yd: [0, 2.4], xl: "waiting time (or average waiting time)" });
      const view = (n: number, c: Tone): Draw => [p.axes({ xt: [0, 1, 2, 3, 4], yt: [] }), p.area("a", dens(n), 0, 4, { c, fo: 0.22 }), p.fn("f", dens(n), { c }), p.vline("m", 1, { c: "muted", label: "true mean 1" }), text("n", 600, 170, n === 1 ? "single values" : `averages of ${n}`, { size: 26, wt: 700, c }), text("se", 600, 206, `spread ${fixed(1 / Math.sqrt(n))}`, { size: 19, c: "muted" })];
      return [
        ["Look at waiting times. Most are short, a few are very long. The shape is lopsided, nothing like a bell.", view(1, "accent")],
        ["Now take groups of values and average each group. Groups of two, of five, of ten. The long and the short ones cancel out, and the lopsided shape slowly disappears.", steps(view(2, "violet"), view(5, "violet"), view(10, "violet"))],
        ["With thirty values per group, the averages form a narrow, symmetric bell around the true mean. This is the central limit theorem, and it is why so many tests can use the normal curve.", [view(30, "brand"), note("Spread of an average = σ / √n", "good", 490)]],
      ];
    }),
  ],
  spot: {
    see: ["Someone reports one average for skewed data", "A single value changes the whole summary", "You need the uncertainty of a mean"],
    use: "Center, spread, shape, then the standard error",
    how: ["Symmetric data: mean and standard deviation", "Skewed data or outliers: median and IQR", "Uncertainty of a mean: sd / √n", "Always look at a histogram first"],
  },
  check: {
    q: "You collect four times as much data. What happens to the standard error of the mean?",
    options: ["It becomes four times smaller", "It is cut in half", "It does not change"],
    answer: 1,
    why: "The standard error is σ / √n. Four times the data means √4 = 2, so the uncertainty halves.",
  },
  keep: ["The mean feels every value, the median only the order", "Outliers are questions, not garbage", "Averages of many independent draws look normal"],
};

const seNull = Math.sqrt(0.1125 * 0.8875 * (1 / 2000 + 1 / 2000));
const testing: Film = {
  slug: "hypothesis-testing",
  hook: "A friend's coin shows 70 heads in 100 flips. When do you stop believing it is fair?",
  map: [
    ["Assume the coin is fair", "The null hypothesis", "Scale"],
    ["How often would 70 heads happen?", "The p-value", "Dices"],
    ["You stop believing it", "Reject the null at alpha", "X"],
  ],
  scenes: [
    scene("First, imagine that nothing changed", () => {
      const b = bars("b", { x: 110, y: 150, w: 260, h: 240, max: 15, labels: ["old page", "new page"], fmt: (v) => `${v}%`, title: "Conversion" });
      const p = plot({ x: 470, y: 150, w: 410, h: 240, xd: [-4, 4], yd: [0, 0.44], xl: "difference in points" });
      const f = (x: number) => normalPdf(x, 0, seNull * 100);
      return [
        ["The old page converts ten percent of two thousand users. The new page converts twelve and a half. Better? Or did we just get lucky users?", b.draw([10, 12.5], { hot: { 0: "muted", 1: "brand" } })],
        ["Imagine a world where both pages are equally good. Even there, two samples never match exactly. If we repeated the test many times, the differences would form this bell around zero.", [b.draw([10, 12.5], { hot: { 0: "muted", 1: "brand" } }), p.axes({ xt: [-3, -2, -1, 0, 1, 2, 3], yt: [] }), p.area("a", f, -4, 4, { c: "muted", fo: 0.18 }), p.fn("f", f, { c: "ink" }), text("w", 675, 128, "if nothing changed", { size: 17, wt: 600, a: "m", c: "muted" })].flat()],
        ["Our difference, two and a half points, sits far out in that bell. The typical wobble is one point, so we are two and a half standard errors away from zero.", [b.draw([10, 12.5], { hot: { 0: "muted", 1: "brand" } }), p.axes({ xt: [-3, -2, -1, 0, 1, 2, 3], yt: [] }), p.area("a", f, -4, 4, { c: "muted", fo: 0.18 }), p.fn("f", f, { c: "ink" }), p.vline("o", 2.5, { c: "brand", dash: false, sw: 3, to: 0.22, label: "we saw 2.5" }), note("z = 2.5 / 1.0 = 2.5", "brand")]],
      ];
    }),
    scene("The p-value is a tail", () => {
      const p = plot({ x: 110, y: 124, w: 740, h: 290, xd: [-4, 4], yd: [0, 0.42], xl: "standard errors from zero (z)" });
      const f = (x: number) => normalPdf(x);
      const view = (z: number, c: Tone): Draw => [p.axes({ xt: range(-4, 4), yt: [] }), p.area("l", f, -4, -z, { c, fo: 0.55 }), p.area("r", f, z, 4, { c, fo: 0.55 }), p.fn("f", f, { c: "ink" }), p.vline("z", z, { c, dash: false, to: 0.2, label: `z = ${fixed(z)}` }), p.vline("zn", -z, { c, to: 0.2 }), text("p", 130, 160, `${fixed((1 - phi(z)) * 200, 1)}%`, { size: 38, wt: 700, c }), text("pt", 130, 200, "of results are at least this extreme", { size: 16, c: "muted" })];
      return [
        ["If nothing changed, how often would we see something at least this extreme? Shade everything beyond that point, on both sides. With one standard error, that is a third of all results. Nothing special.", view(1, "muted")],
        ["Move out to our result, two point five. Only one point two percent of the results are left in the tails. That share is the p-value.", sweep((u) => view(lerp(1, 2.5, u), u > 0.63 ? "good" : "muted"))],
        ["We agreed on five percent before the test, so this is surprising enough. We reject the idea that nothing changed. But careful: the p-value is not the chance that the new page is useless.", [view(2.5, "good"), note("p = chance of such data, if there is no effect", "good", 488)]],
      ];
    }),
    scene("Ask how big, not only whether", () => {
      const p = plot({ x: 150, y: 150, w: 700, h: 210, xd: [-2, 6], yd: [0, 3], xl: "lift in conversion points" });
      const ci = (k: string, row: number, lo: number, hi: number, mid: number, label: string, c: Tone): Draw => [line(`${k}l`, [p.px(lo), p.py(row), p.px(hi), p.py(row)], { c, sw: 6 }), dot(`${k}d`, p.px(mid), p.py(row), 9, c), text(`${k}t`, p.px(hi) + 14, p.py(row), label, { size: 16, wt: 600 })];
      return [
        ["A small p-value does not tell you how much better. The confidence interval does. The true lift is plausibly anywhere from half a point to four and a half points.", [p.axes({ xt: range(-2, 6), yt: [], grid: false }), p.vline("z", 0, { c: "ink", label: "no effect" }), ci("a", 1.8, 0.54, 4.46, 2.5, "p = 0.012", "good")]],
        ["It does not touch zero, which matches the small p-value. Now ask the business question. If the change only pays off above one point, part of this range is still too small.", [p.axes({ xt: range(-2, 6), yt: [], grid: false }), p.vline("z", 0, { c: "ink", label: "no effect" }), rect("ok", p.px(1), p.y, p.right - p.px(1), p.h, { c: "good", look: "soft", stroke: "none", sw: 0, r: 0, fo: 0.6 }), text("okt", p.px(4.4), p.y + 22, "worth it: above 1 point", { size: 15, wt: 600, a: "m", c: "good" }), ci("a", 1.8, 0.54, 4.46, 2.5, "p = 0.012", "good"), note("Significant means not zero. It does not mean big.", "accent", 450)]],
      ];
    }),
    scene("Two ways to be wrong", () => {
      const m = matrix("m", [["", ""], ["", ""]], { x: 330, y: 170, cw: 250, ch: 110, gap: 14, cols: ["no real effect", "real effect"], rows: ["we say: nothing", "we say: effect"] });
      const cell = (r: number, c: number, t: string, s: string, tone: Tone): Draw => box(`x${r}${c}`, m.left(c), m.top(r), 250, 110, t, { sub: s, c: tone, size: 19, subSize: 15, at: "left" });
      return [
        ["Every test can fail in two directions. A false alarm: we celebrate, but nothing changed. Alpha limits how often that happens, usually five percent.", [m.draw(), cell(0, 0, "Correct", "nothing to see", "good"), cell(1, 0, "False alarm", "type I error, rate α", "bad")]],
        ["And a miss: the effect is real, but our sample was too small to see it. More users and bigger effects make misses rarer. That is called power.", [m.draw(), cell(0, 0, "Correct", "nothing to see", "good"), cell(1, 0, "False alarm", "type I error, rate α", "bad"), cell(1, 1, "Correct", "power = 1 - β", "good"), cell(0, 1, "Miss", "type II error, rate β", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["'Is this difference real or just noise?'", "Two groups, two rates or two means", "Someone asks if a result is significant"],
    use: "Null, statistic, p-value, interval",
    how: ["State what 'no effect' means, before the data", "Divide the difference by its standard error", "Report the p-value and the 95% interval", "Compare the interval with the smallest useful effect"],
  },
  check: {
    q: "A test returns p = 0.03. Which sentence is correct?",
    options: ["There is a 3% chance that the null is true", "If the null were true, data this extreme would appear 3% of the time", "The effect is large"],
    answer: 1,
    why: "The p-value starts from the assumption that the null is true. It says nothing about how likely the null is, nor about the size of the effect.",
  },
  keep: ["Assume nothing changed, then ask how surprising the data is", "Always show the interval next to the p-value", "Significant is not the same as important"],
};

const deliveries = [22, 25, 27, 28, 29, 30, 31, 32, 33, 35, 38, 42];
function bootstrapMeans(n = 2000, seed = 11): number[] {
  const r = rng(seed);
  return range(1, n).map(() => deliveries.reduce((s) => s + deliveries[Math.floor(r() * 12)]!, 0) / 12).sort((a, b) => a - b);
}
const intervals: Film = {
  slug: "confidence-intervals-bootstrap",
  hook: "You throw a hoop at a peg you cannot see. How can you be 95% confident?",
  map: [
    ["The hidden peg", "The true value in the population", "Target"],
    ["One throw of the hoop", "One interval from one sample", "Circle"],
    ["Practicing with your bag of samples", "The bootstrap", "RefreshCw"],
  ],
  scenes: [
    scene("95 of 100 hoops land around the peg", () => {
      const r = rng(5);
      const hoops = range(0, 24).map(() => { const mid = gaussian(r) * 1.6 + 31; return { mid, half: 1.96 * 1.6 }; });
      const p = plot({ x: 150, y: 120, w: 660, h: 316, xd: [24, 38], yd: [0, 25], xl: "minutes" });
      const view = (n: number): Draw => [p.axes({ xt: [25, 28, 31, 34, 37], yt: [], grid: false }), p.vline("t", 31, { c: "ink", label: "true mean", dash: true }), hoops.slice(0, n).map((h, i) => { const ok = Math.abs(h.mid - 31) <= h.half; const y = p.py(24.2 - i); return [line(`h${i}`, [p.px(h.mid - h.half), y, p.px(h.mid + h.half), y], { c: ok ? "good" : "bad", sw: ok ? 3 : 5 }), dot(`d${i}`, p.px(h.mid), y, 4, ok ? "good" : "bad")]; })];
      const misses = hoops.filter((h) => Math.abs(h.mid - 31) > h.half).length;
      return [
        ["Take a sample, compute an interval, and draw it. That is one throw. The dashed line is the truth, which in real life you never see.", view(1)],
        ["Repeat the whole study again and again. Every sample gives another interval, a little to the left or to the right.", steps(view(6), view(14), view(25))],
        [`Most of them catch the truth. ${misses === 1 ? "One of these twenty-five misses" : `${misses} of these twenty-five miss`} it, drawn in red. Ninety-five percent describes the method. Your one interval either caught it or not, and you cannot tell which.`, [view(25), note("The 95% belongs to the procedure", "accent", 496)]],
      ];
    }),
    scene("The bootstrap: sample your own sample", () => {
      const means = bootstrapMeans();
      const lo = means[50]!;
      const hi = means[1949]!;
      const p = plot({ x: 110, y: 270, w: 740, h: 150, xd: [25, 37], yd: [0, 420], xl: "mean of one resample" });
      const hist = (n: number): Draw => { const part = bootstrapMeans(2000).filter((_, i) => i % Math.round(2000 / n) === 0); return range(0, 23).map((b) => { const a = 25 + b / 2; const c = part.filter((m) => m >= a && m < a + 0.5).length * (2000 / part.length); return c ? p.bar(`b${b}`, a + 0.03, a + 0.47, Math.min(420, c), { c: "violet", fo: 0.75 }) : null; }); };
      const row = (id: string, vals: number[], y: number, c?: Tone): Draw => vals.map((v, i) => box(`${id}${i}`, 150 + i * 56, y, 50, 40, String(v), { size: 16, ...(c ? { c } : {}) }));
      const r = rng(3);
      const pick = () => deliveries.map(() => deliveries[Math.floor(r() * 12)]!).sort((a, b) => a - b);
      const s1 = pick();
      const s2 = pick();
      const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
      const sample: Draw = [text("sl", 136, 148, "sample", { size: 16, wt: 600, a: "e" }), row("s", deliveries, 128)];
      return [
        ["We have twelve delivery times. We would love to repeat the study a thousand times, but we only have this one sample.", sample],
        ["So let the sample stand in for the world. Draw twelve values from it, putting each one back. Some appear twice, some not at all. Compute the mean. Then do it again.", steps([sample, text("rl", 136, 208, "resample", { size: 16, wt: 600, a: "e", c: "violet" }), row("r", s1, 188, "violet"), chip("m", 480, 246, `mean ${fixed(mean(s1), 1)}`, { c: "violet", size: 16 })], [sample, text("rl", 136, 208, "resample", { size: 16, wt: 600, a: "e", c: "violet" }), row("r", s2, 188, "violet"), chip("m", 480, 246, `mean ${fixed(mean(s2), 1)}`, { c: "violet", size: 16 })])],
        ["After two thousand rounds, you can see how much the mean moves around.", steps(...[50, 400, 2000].map((n) => [sample, p.axes({ xt: range(25, 37), yt: [] }), hist(n)]))],
        ["Cut off two and a half percent on each side. What is left, from about twenty-eight to thirty-four minutes, is your interval. And it works the same way for a median, where no simple formula exists.", [sample, p.axes({ xt: range(25, 37), yt: [] }), hist(2000), p.vline("lo", lo, { c: "accent", dash: false, label: fixed(lo, 1) }), p.vline("hi", hi, { c: "accent", dash: false, label: fixed(hi, 1) }), note("95% interval: from the 2.5th to the 97.5th percentile", "accent", 490)]],
      ];
    }),
    scene("Near the edge, the easy formula breaks", () => {
      const p = plot({ x: 190, y: 160, w: 640, h: 210, xd: [0.7, 1.05], yd: [0, 3], xl: "conversion rate" });
      const ci = (k: string, y: number, lo: number, hi: number, mid: number, name: string, c: Tone): Draw => [text(`${k}n`, 176, p.py(y), name, { size: 18, wt: 700, a: "e", c }), line(`${k}l`, [p.px(lo), p.py(y), p.px(hi), p.py(y)], { c, sw: 7 }), dot(`${k}d`, p.px(mid), p.py(y), 8, c), text(`${k}a`, p.px(lo) - 6, p.py(y) - 20, fixed(lo, 2), { size: 15, a: "m", wt: 600 }), hi < 0.999 ? text(`${k}b`, p.px(hi) + 6, p.py(y) - 20, fixed(hi, 2), { size: 15, a: "m", wt: 600 }) : null];
      const wall: Draw = [rect("no", p.px(1), p.y, p.right - p.px(1), p.h, { c: "bad", look: "soft", stroke: "none", sw: 0, r: 0, fo: 0.8 }), text("not", p.px(1.025), p.y - 14, "impossible", { size: 14, wt: 600, a: "m", c: "bad" })];
      return [
        ["Forty-five of fifty visitors convert: ninety percent. The textbook interval is symmetric around that, so it leans toward the edge at one hundred percent. Wilson pulls it back toward the middle.", [p.axes({ xt: [0.7, 0.8, 0.9, 1], yt: [], grid: false }), wall, ci("w", 2.1, 0.817, 0.983, 0.9, "Wald", "bad"), ci("s", 0.9, 0.786, 0.957, 0.9, "Wilson", "good")]],
        ["Now take fifty of fifty. The textbook formula says exactly one hundred percent, with no uncertainty at all. Wilson honestly says: somewhere above ninety-three.", [p.axes({ xt: [0.7, 0.8, 0.9, 1], yt: [], grid: false }), wall, ci("w", 2.1, 0.999, 1.001, 1, "Wald", "bad"), ci("s", 0.9, 0.929, 1, 1, "Wilson", "good"), note("Small samples or extreme rates: use Wilson", "good", 440)]],
      ];
    }),
  ],
  spot: {
    see: ["A single number without any uncertainty", "A median, ratio or percentile without a formula", "Rates near 0% or 100%, or small samples"],
    use: "An interval that fits the statistic",
    how: ["Mean of roughly normal data: t interval", "A proportion: Wilson interval", "Anything else: percentile bootstrap", "Clustered data: resample whole clusters"],
  },
  check: {
    q: "Your data has 20 users with 50 clicks each. What should one bootstrap draw be?",
    options: ["One click", "One user, with all their clicks", "It does not matter"],
    answer: 1,
    why: "Clicks of the same user are alike. Resampling clicks pretends to have 1,000 independent points and makes the interval far too narrow.",
  },
  keep: ["95% is the hit rate of the method, not of your one interval", "Bootstrap: resample with replacement, recompute, take percentiles", "Resample the unit that is truly independent"],
};

const usersPerArm = (d: number, alphaZ = 1.959964, betaZ = 0.841621, p1 = 0.1) => { const p2 = p1 + d; const m = (p1 + p2) / 2; return Math.ceil(((alphaZ * Math.sqrt(2 * m * (1 - m)) + betaZ * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) / d) ** 2); };
const power: Film = {
  slug: "ab-test-power",
  hook: "How long must you listen to be sure you heard a whisper?",
  map: [
    ["The whisper", "A small true effect", "Volume2"],
    ["The noise in the room", "Random variation between users", "Waves"],
    ["Listening longer", "A larger sample", "Timer"],
  ],
  scenes: [
    scene("Two bells that slowly separate", () => {
      const p = plot({ x: 110, y: 130, w: 740, h: 270, xd: [-3, 6], yd: [0, 0.8], xl: "measured lift in points" });
      const view = (n: number): Draw => {
        const se = Math.sqrt((0.1 * 0.9 + 0.12 * 0.88) / n) * 100;
        const cut = 1.96 * se;
        const h0 = (x: number) => normalPdf(x, 0, se);
        const h1 = (x: number) => normalPdf(x, 2, se);
        const pw = 1 - phi((cut - 2) / se);
        const c: Tone = pw > 0.795 ? "good" : "accent";
        return [p.axes({ xt: range(-3, 6), yt: [] }), cut < 6 ? p.area("a", h1, Math.max(-3, cut), 6, { c, fo: 0.4 }) : null, p.fn("h0", h0, { c: "muted", label: "no effect", at: 0, dx: -78, dy: -8 }), p.fn("h1", h1, { c, label: "true lift: 2 points", at: 2, dx: 100, dy: -8 }), cut < 5.6 ? p.vline("c", cut, { c: "ink", label: "" }) : null, text("n", 130, 150, `${Math.round(n).toLocaleString("en-US")} users per group`, { size: 21, wt: 700 }), text("pw", 130, 184, `power ${Math.round(pw * 100)}%`, { size: 21, wt: 700, c })];
      };
      return [
        ["The left bell shows what we would measure if the change does nothing. The right one shows a true lift of two points. With four hundred users per group they overlap almost completely.", view(400)],
        ["We only call it a win to the right of the dashed line. With so much overlap, the real effect usually lands on the wrong side. The colored area is our chance to detect it.", [view(400), note("Most true effects would be missed", "bad", 488)]],
        ["Add users, and both bells get narrower. They pull apart, and the colored area grows.", sweep((u) => view(400 * (3841 / 400) ** u), 34)],
        ["At about three thousand eight hundred users per group, eighty percent of the right bell is past the line. That is a fair chance to hear the whisper.", [view(3841), note("80% power: 3,841 users per group", "good", 488)]],
      ];
    }),
    scene("Half the effect, four times the users", () => {
      const b = bars("b", { x: 170, y: 160, w: 620, h: 240, max: 15500, labels: ["5 points", "2 points", "1 point"], fmt: (v) => Math.round(v).toLocaleString("en-US"), title: "Users per group, by smallest effect worth finding" });
      return [
        ["A loud effect is cheap. For five points, seven hundred users per group are enough. For two points, you already need almost four thousand.", steps(b.draw([686, null, null], { c: "good" }), b.draw([686, 3841, null], { hot: { 0: "good", 1: "accent" } }))],
        ["And for a single point, nearly fifteen thousand. The effect sits squared in the denominator. So decide honestly: what is the smallest change you would really act on?", [b.draw([686, 3841, 14751], { hot: { 0: "good", 1: "accent", 2: "bad" } }), note("n grows with 1 / effect²", "accent", 482)]],
      ];
    }),
    scene("Four knobs, one sample size", () => {
      const rows: [string, string, number][] = [["starting point", "2 points, α 5%, power 80%", usersPerArm(0.02)], ["fewer missed effects", "power 90%", usersPerArm(0.02, 1.959964, 1.281552)], ["fewer false alarms", "α 1%", usersPerArm(0.02, 2.575829)], ["higher baseline", "30% instead of 10%", usersPerArm(0.02, 1.959964, 0.841621, 0.3)]];
      const t = table("t", ["change", "setting", "users per group"], rows.map(([a, s, n]) => [a, s, n]), { x: 130, y: 140, w: [230, 290, 180], rh: 54, size: 18 });
      return [
        ["Four numbers decide the sample size: the baseline rate, the smallest effect, alpha, and power. Turn one knob at a time and watch the price.", steps(...range(1, 4).map((n) => t.draw({ rows: range(0, n - 1), hot: { [n - 1]: n === 1 ? "brand" : "accent" } })))],
        ["Then divide by your daily traffic, and round up to full weeks. Do this before the test starts. Afterwards, it is too late to notice that the test never had a chance.", [t.draw({ cols: { 2: "brand" } }), note("Fix the sample size first, look at the result last", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["'How long should we run this test?'", "A test ended with 'no significant difference'", "Little traffic, or a rare outcome"],
    use: "A power calculation before launch",
    how: ["Baseline rate from last month's data", "MDE: the smallest lift worth shipping", "alpha 0.05 and power 0.8 as a start", "Too slow? Reduce variance or accept a bigger MDE"],
  },
  check: {
    q: "A test with 300 users finds no significant difference. What can you conclude?",
    options: ["The change has no effect", "Very little: the test could only detect a huge effect", "The change is harmful"],
    answer: 1,
    why: "With so few users, power for realistic effects is tiny. Look at the confidence interval: it will still contain useful and harmful effects.",
  },
  keep: ["Power is the chance to detect an effect that is really there", "Halving the effect needs four times the users", "Plan first, test second, and look once"],
};

const pvals = [0.001, 0.008, 0.012, 0.021, 0.035, 0.041, 0.18, 0.27, 0.52, 0.74];
const multiple: Film = {
  slug: "multiple-testing",
  hook: "Buy twenty lottery tickets, and one of them wins. Did you find a winning strategy?",
  map: [
    ["One ticket", "One test at the 5% level", "Ticket"],
    ["Buying twenty tickets", "Testing twenty metrics", "Tags"],
    ["Asking for a bigger win", "A corrected threshold", "Shield"],
  ],
  scenes: [
    scene("Twenty tests, one lucky winner", () => {
      const d = crowd("d", 20, { x: 130, y: 170, cols: 5, gap: 60, r: 20 });
      const p = plot({ x: 520, y: 140, w: 350, h: 250, xd: [0, 20], yd: [0, 1], xl: "number of tests", yl: "chance of a false alarm" });
      const f = (m: number) => 1 - 0.95 ** m;
      const view = (m: number, hit = false): Draw => [d.draw({ show: (i) => i < m, tone: (i) => (hit && i === 12 ? "bad" : "muted"), o: (i) => (hit && i === 12 ? 1 : 0.55) }), p.axes({ xt: [0, 5, 10, 15, 20], yt: [[0, "0%"], [0.25, "25%"], [0.5, "50%"], [0.75, "75%"], [1, "100%"]] }), p.fn("f", f, { c: "bad", to: Math.max(0.2, m) }), p.dot("m", m, f(m), { c: "bad", r: 8, label: `${Math.round(f(m) * 100)}%`, dy: -20 })];
      return [
        ["Each test at the five percent level has a small chance of a false alarm. With one test, that is fine.", view(1)],
        ["But every additional test is another ticket. After ten tests, the chance of at least one false alarm is forty percent. After twenty, it is sixty-four.", steps(view(5), view(10), view(15), view(20))],
        ["So if you check twenty metrics and one lights up, that is exactly what pure luck looks like.", [view(20, true), note("1 - 0.95²⁰ = 64%", "bad")]],
      ];
    }),
    scene("Raise the bar: Bonferroni and BH", () => {
      const p = plot({ x: 110, y: 130, w: 740, h: 280, xd: [0.4, 6.6], yd: [0, 0.05], xl: "p-values, sorted from smallest", yl: "p-value" });
      const base = (tone: (i: number) => Tone): Draw => [p.axes({ xt: range(1, 6), yt: [0, 0.01, 0.02, 0.03, 0.04, 0.05] }), pvals.slice(0, 6).map((v, i) => p.dot(`p${i}`, i + 1, v, { c: tone(i), r: 11, label: String(v), dy: -22 }))];
      return [
        ["Ten tests gave these p-values. The six smallest are all below five percent. Without a correction, we would celebrate six discoveries.", [base(() => "good"), p.hline("n", 0.05, { c: "muted", label: "no correction: 0.05", dy: 14 })]],
        ["Bonferroni divides the limit by the number of tests. Zero point zero five over ten. Only one survives. Almost no false alarms, but many real effects are thrown away too.", [base((i) => (i === 0 ? "good" : "muted")), p.hline("b", 0.005, { c: "bad", label: "Bonferroni 0.005", dy: -13 })]],
        ["Benjamini-Hochberg uses a rising line instead. The first p-value must be under one tenth of five percent, the second under two tenths, and so on. Find the last dot under the line.", [base(() => "muted"), p.fn("bh", (i) => 0.005 * i, { c: "brand", from: 0.5, to: 6.5, label: "BH line: i / 10 × 0.05", at: 5.5, dy: 26 })]],
        ["That is the third one. So the first three count as discoveries. We accept that about five percent of our discoveries may be wrong, and in return we find more true ones.", [base((i) => (i < 3 ? "good" : "muted")), p.fn("bh", (i) => 0.005 * i, { c: "brand", from: 0.5, to: 6.5, label: "BH line: i / 10 × 0.05", at: 5.5, dy: 26 }), note("Uncorrected 6, Bonferroni 1, BH 3", "good", 488)]],
      ];
    }),
    scene("Peeking is testing many times", () => {
      const p = plot({ x: 110, y: 130, w: 740, h: 270, xd: [0, 10], yd: [-3, 3], xl: "days", yl: "z-score of an A/A test" });
      const path: [number, number][] = [[1, 0.6], [2, 1.1], [3, 0.9], [4, 1.7], [5, 2.15], [6, 1.6], [7, 1.2], [8, 0.7], [9, 0.9], [10, 0.5]];
      const view = (n: number): Draw => [p.axes({ xt: range(1, 10), yt: [-2, 0, 2] }), rect("hot", p.x, p.y, p.w, p.py(1.96) - p.y, { c: "bad", look: "soft", stroke: "none", sw: 0, r: 0 }), rect("hot2", p.x, p.py(-1.96), p.w, p.bottom - p.py(-1.96), { c: "bad", look: "soft", stroke: "none", sw: 0, r: 0 }), text("s", 130, p.y + 18, "'significant' zone", { size: 15, wt: 600, c: "bad" }), p.series("z", path.slice(0, n), { c: "brand", dots: true }), n >= 5 ? p.dot("fool", 5, 2.15, { c: "bad", r: 10, label: "stop here and you are fooled", dx: 24, dy: 0, a: "s" }) : null];
      return [
        ["This test compares two identical pages. There is nothing to find. Still, the score wanders up and down as users arrive.", steps(view(2), view(4))],
        ["On day five it happens to cross the line. If you look every day and stop at the first green light, you announce a winner that does not exist.", view(5)],
        ["Wait until the planned end, and it has drifted back. Checking ten times turns five percent false alarms into almost twenty. Use a sequential test if you must look early.", [view(10), note("Decide the end date first, or use a test made for peeking", "good", 490)]],
      ];
    }),
  ],
  spot: {
    see: ["Many metrics, segments or variants at once", "'It was significant for users in Spain'", "Someone checks the dashboard every morning"],
    use: "Count your tests, then correct",
    how: ["One primary metric, chosen before the test", "A few tests, no false alarm allowed: Bonferroni", "Many tests, exploring: Benjamini-Hochberg", "Early looks: alpha spending or always-valid p-values"],
  },
  check: {
    q: "Your test shows no effect overall, but 1 of 15 segments has p = 0.04. What is the best next step?",
    options: ["Ship it for that segment", "Treat it as an idea and run a new test for that segment", "Remove the other 14 segments from the report"],
    answer: 1,
    why: "With 15 looks, one p-value below 0.05 is expected from luck alone. A fresh, planned test is the honest way to find out.",
  },
  keep: ["More tests mean more lucky winners", "Bonferroni: no false alarms. BH: few false among discoveries", "Looking early is also multiple testing"],
};

const epi: Film = {
  slug: "epidemiologic-measures",
  hook: "Three times the risk sounds terrible. But three times what?",
  map: [
    ["How many have a cold today", "Prevalence", "Thermometer"],
    ["Healthy children who catch one", "Risk, or cumulative incidence", "TrendingUp"],
    ["Counting child-days watched", "Rate per person-time", "CalendarDays"],
  ],
  scenes: [
    scene("Same children, different denominators", () => {
      const c = crowd("c", 100, { x: 80, y: 140, cols: 20, gap: 27, r: 10 });
      const sick = [3, 17, 28, 41, 55, 62, 77, 90];
      const newly = [1, 7, 12, 15, 21, 25, 33, 36, 39, 44, 48, 52, 57, 60, 66, 69, 73, 79, 82, 85, 88, 93, 97];
      const side = (v: string, l: string, f: string, tone: Tone): Draw => [stat("v", 780, 180, v, l, tone, 48, 230), text("f", 780, 290, f, { size: 17, a: "m", c: "muted", w: 230 })];
      return [
        ["One hundred children in a school. Eight have a cold today. Eight of a hundred: that is prevalence, a photo of one moment.", [c.draw({ tone: (i) => (sick.includes(i) ? "bad" : "muted"), o: (i) => (sick.includes(i) ? 1 : 0.4) }), side("8%", "prevalence", "8 sick now / 100 children", "bad")]],
        ["To measure new colds, the eight sick ones must leave the denominator. They already have it, so they cannot catch it. Ninety-two children are at risk.", [c.draw({ tone: () => "muted", o: (i) => (sick.includes(i) ? 0.08 : 0.6) }), side("92", "children at risk", "100 - 8 already sick", "ink" as Tone)]],
        ["Over the next month, twenty-three of them catch a cold. Twenty-three of ninety-two is a risk of twenty-five percent.", [c.draw({ tone: (i) => (newly.includes(i) ? "accent" : "muted"), o: (i) => (sick.includes(i) ? 0.08 : newly.includes(i) ? 1 : 0.4) }), side("25%", "risk in one month", "23 new / 92 at risk", "accent")]],
        ["And if some children move away in the middle of the month, count the days each child was watched. New cases per child-day is a rate, and it stays fair when follow-up differs.", [c.draw({ tone: (i) => (newly.includes(i) ? "accent" : i % 9 === 4 ? "violet" : "muted"), o: (i) => (sick.includes(i) ? 0.08 : newly.includes(i) ? 1 : i % 9 === 4 ? 0.8 : 0.4) }), side("rate", "new cases / person-time", "purple: left before the end", "violet"), note("Prevalence, risk, rate: same people, different question", "good")]],
      ];
    }),
    scene("Difference or ratio?", () => {
      const a = crowd("a", 40, { x: 110, y: 170, cols: 10, gap: 32, r: 12 });
      const b = crowd("b", 40, { x: 540, y: 170, cols: 10, gap: 32, r: 12 });
      const groups: Draw = [text("at", 254, 132, "exposed: 30 of 200", { size: 18, wt: 700, a: "m" }), text("bt", 684, 132, "not exposed: 10 of 200", { size: 18, wt: 700, a: "m" }), a.draw({ tone: (i) => (i < 6 ? "bad" : "muted"), o: (i) => (i < 6 ? 1 : 0.4) }), b.draw({ tone: (i) => (i < 2 ? "bad" : "muted"), o: (i) => (i < 2 ? 1 : 0.4) }), text("k", 480, 300, "one dot = 5 people", { size: 14, a: "m", c: "muted" })];
      return [
        ["Two groups of two hundred. Thirty exposed people get sick, and ten of the others. That is fifteen percent against five percent.", groups],
        ["The ratio says: three times the risk. Good for asking how strongly the exposure is linked to the disease.", [groups, stat("rr", 300, 360, "3.0×", "risk ratio: 15% / 5%", "brand", 40, 260)]],
        ["The difference says: ten extra cases per hundred exposed people. Good for deciding what to do. With tiny risks, a ratio of three can still mean almost nobody.", [groups, stat("rr", 300, 360, "3.0×", "risk ratio: 15% / 5%", "brand", 40, 260), stat("rd", 660, 360, "+10", "extra cases per 100 people", "accent", 40, 260), note("Always report both, with the baseline risk", "good", 480)]],
        ["Studies often report odds ratios instead. Here that is three point three five, larger than the risk ratio. The two only agree when the outcome is rare.", [groups, stat("rr", 230, 360, "3.0×", "risk ratio", "brand", 40, 200), stat("rd", 480, 360, "+10", "extra cases per 100", "accent", 40, 200), stat("or", 730, 360, "3.35", "odds ratio", "violet", 40, 200), note("Common outcome: the odds ratio exaggerates", "bad", 480)]],
      ];
    }),
    scene("Ratios live on a log scale", () => {
      const p = plot({ x: 130, y: 150, w: 700, h: 80, xd: [0, 7], yd: [0, 1], id: "lin" });
      const q = plot({ x: 130, y: 330, w: 700, h: 80, xd: [Math.log(0.5), Math.log(8)], yd: [0, 1], id: "log" });
      const ci = (pl: typeof p, k: string, f: (v: number) => number, c: Tone): Draw => [line(`${k}l`, [pl.px(f(1.507)), pl.py(0.5), pl.px(f(5.971)), pl.py(0.5)], { c, sw: 6 }), dot(`${k}d`, pl.px(f(3)), pl.py(0.5), 10, c), text(`${k}m`, pl.px(f(3)), pl.py(0.5) - 24, "3.0", { size: 16, wt: 700, a: "m", c }), text(`${k}a`, pl.px(f(1.507)), pl.py(0.5) - 24, "1.5", { size: 15, wt: 600, a: "m" }), text(`${k}b`, pl.px(f(5.971)), pl.py(0.5) - 24, "6.0", { size: 15, wt: 600, a: "m" })];
      return [
        ["The interval for our risk ratio runs from one and a half to six. On a normal axis it looks lopsided: much longer above three than below.", [text("t1", 830, 138, "normal axis", { size: 16, wt: 700, a: "e", c: "muted" }), p.axes({ xt: range(0, 7), yt: [], grid: false }), p.vline("one", 1, { c: "ink", label: "no effect", to: 1 }), ci(p, "a", (v) => v, "accent")]],
        ["On a log axis, it is symmetric. Doubling and halving are equally far from one. So compute the interval for the log of the ratio, then transform back.", [text("t1", 830, 138, "normal axis", { size: 16, wt: 700, a: "e", c: "muted" }), p.axes({ xt: range(0, 7), yt: [], grid: false }), p.vline("one", 1, { c: "ink", label: "no effect", to: 1 }), ci(p, "a", (v) => v, "accent"), text("t2", 830, 318, "log axis", { size: 16, wt: 700, a: "e", c: "muted" }), q.axes({ xt: [0.5, 1, 2, 4, 8].map((v) => [Math.log(v), num(v)] as const), yt: [], grid: false }), q.vline("one2", 0, { c: "ink", to: 1 }), ci(q, "b", Math.log, "good"), note("exp(log RR ± 1.96 · SE)", "good", 480)]],
      ];
    }),
  ],
  spot: {
    see: ["'How common is it?' or 'How fast does it spread?'", "Exposed and unexposed groups, a 2×2 table", "Follow-up time differs between people"],
    use: "Fix the denominator, then choose the measure",
    how: ["One moment, everyone: prevalence", "New cases among people at risk: risk", "Unequal follow-up: rate per person-time", "Decision: risk difference. Strength: risk ratio"],
  },
  check: {
    q: "A drug lowers a risk from 2 in 10,000 to 1 in 10,000. The headline says 'cuts risk by 50%'. What is missing?",
    options: ["Nothing", "The absolute change: 1 fewer case per 10,000 people", "The odds ratio"],
    answer: 1,
    why: "Relative and absolute effects tell different stories. You would need to treat 10,000 people to prevent one case.",
  },
  keep: ["Say who is in the denominator, and over what time", "Report the absolute difference next to the ratio", "Build intervals for ratios on the log scale"],
};

export const statsA: Film[] = [distributions, descriptive, testing, intervals, power, multiple, epi];
