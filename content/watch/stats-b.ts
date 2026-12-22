/** Storyboards: Bayesian tests, information, standardized rates, selection bias, missing data and survey weights. */
import { arrow, bars, box, chip, crowd, dot, fixed, line, note, plot, range, rect, scene, stat, steps, sweep, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const lbeta = (a: number, b: number) => lgamma(a) + lgamma(b) - lgamma(a + b);
function lgamma(x: number): number {
  const g = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x;
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let s = 1.000000000190015;
  for (const c of g) s += c / ++y;
  return -t + Math.log((2.5066282746310005 * s) / x);
}
const betaPdf = (a: number, b: number) => (x: number) => (x <= 0 || x >= 1 ? 0 : Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) - lbeta(a, b)));

const bayes: Film = {
  slug: "bayesian-ab",
  hook: "What if a test could just tell you: the new page is better with probability 99%?",
  map: [
    ["Before watching any shots", "The prior: Beta(1, 1)", "Eye"],
    ["Every shot nudges the guess", "Add successes to a, failures to b", "Plus"],
    ["How sure one is better", "P(B > A) from the posteriors", "Trophy"],
  ],
  scenes: [
    scene("Every observation sharpens the belief", () => {
      const p = plot({ x: 110, y: 130, w: 740, h: 280, xd: [0, 1], yd: [0, 12], xl: "conversion rate" });
      const view = (n: number, label: string): Draw => { const a = 1 + Math.round(n * 0.125); const b = 1 + n - (a - 1); const f = betaPdf(a, b); return [p.axes({ xt: [0, 0.25, 0.5, 0.75, 1].map((v) => [v, `${v * 100}%`] as const), yt: [] }), p.area("a", f, 0, 1, { c: "brand", fo: 0.25 }), p.fn("f", f, { c: "brand" }), text("l", 840, 160, label, { size: 21, wt: 700, a: "e" }), text("ab", 840, 194, `Beta(${a}, ${b})`, { size: 18, a: "e", mono: true, c: "muted" })]; };
      return [
        ["Before we see any data, every conversion rate from zero to one hundred percent is equally believable. That flat line is the prior.", view(0, "no data yet")],
        ["Each visitor who converts adds one to a. Each visitor who leaves adds one to b. With every visitor, the belief gets narrower.", steps(view(8, "8 visitors, 1 converted"), view(40, "40 visitors, 5 converted"), view(160, "160 visitors, 20 converted"))],
        ["That is the whole update. Beta prior plus counted data gives another Beta. No simulation, no special software, just addition.", [view(160, "160 visitors, 20 converted"), note("Beta(a, b) + data → Beta(a + yes, b + no)", "good")]],
      ];
    }),
    scene("Two beliefs, one direct answer", () => {
      const p = plot({ x: 110, y: 130, w: 740, h: 270, xd: [0.07, 0.16], yd: [0, 64], xl: "conversion rate" });
      const fa = betaPdf(201, 1801);
      const fb = betaPdf(251, 1751);
      const base: Draw = [p.axes({ xt: [0.08, 0.1, 0.12, 0.14, 0.16].map((v) => [v, `${Math.round(v * 100)}%`] as const), yt: [] }), p.area("a", fa, 0.07, 0.16, { c: "muted", fo: 0.25 }), p.fn("fa", fa, { c: "muted", label: "old page", at: 0.1, dy: -18 }), p.area("b", fb, 0.07, 0.16, { c: "brand", fo: 0.25 }), p.fn("fb", fb, { c: "brand", label: "new page", at: 0.125, dy: -18 })];
      return [
        ["After two thousand visitors each, the old page sits around ten percent, the new one around twelve and a half. Both beliefs are narrow, and they barely overlap.", base],
        ["Now we can ask the question everybody actually has: how likely is it that the new page is better? Draw a rate from each curve, again and again, and count how often the new one wins.", [base, stat("pr", 760, 360, "99.4%", "chance that the new page is better", "good", 36, 220)]],
        ["Ninety-nine point four percent. That sentence is easy to act on. But remember, it depends on the prior, so say which one you used.", [base, stat("pr", 760, 360, "99.4%", "chance that the new page is better", "good", 36, 220), note("Report the prior, the posterior, and the expected gain", "good", 486)]],
      ];
    }),
    scene("How big, and what if you are wrong?", () => {
      const p = plot({ x: 140, y: 140, w: 700, h: 250, xd: [-1.5, 6], yd: [0, 0.44], xl: "lift in points (new minus old)" });
      const f = (x: number) => Math.exp(-((x - 2.5) ** 2) / (2 * 0.995 ** 2)) / (0.995 * Math.sqrt(2 * Math.PI));
      return [
        ["The difference itself also has a full distribution. Most of it lies between half a point and four and a half points.", [p.axes({ xt: range(-1, 6), yt: [] }), p.area("a", f, -1.5, 6, { c: "brand", fo: 0.25 }), p.fn("f", f, { c: "brand" }), p.vline("z", 0, { c: "ink", label: "no difference" })]],
        ["The small red sliver left of zero is the risk: the chance that switching makes things worse. Teams often decide by expected loss: how much do we lose on average if we switch and we are wrong?", [p.axes({ xt: range(-1, 6), yt: [] }), p.area("a", f, 0, 6, { c: "brand", fo: 0.25 }), p.area("r", f, -1.5, 0, { c: "bad", fo: 0.7 }), p.fn("f", f, { c: "brand" }), p.vline("z", 0, { c: "ink", label: "no difference" }), note("Decide on the size of the gain and the risk, not on 95%", "accent", 486)]],
      ];
    }),
  ],
  spot: {
    see: ["Stakeholders ask 'how likely is B better?'", "Prior knowledge from earlier tests exists", "Decisions weigh gains against possible losses"],
    use: "Beta-Binomial posteriors",
    how: ["post_a = Beta(1 + conv_a, 1 + n_a - conv_a)", "post_b = Beta(1 + conv_b, 1 + n_b - conv_b)", "draws_a, draws_b = sample both", "p_better = mean(draws_b > draws_a)"],
    code: true,
  },
  check: {
    q: "You check a Bayesian test every hour and stop as soon as P(B > A) passes 95%. Is that safe?",
    options: ["Yes, Bayesian tests allow any amount of peeking", "No, stopping on a lucky high still inflates wrong decisions", "Only with a flat prior"],
    answer: 1,
    why: "The posterior is valid at each look, but a rule that stops on random highs still ships more losers than the 95% suggests. Plan the stopping rule.",
  },
  keep: ["Prior plus counts gives the posterior: just add", "P(B better) is a direct, readable answer", "State the prior and plan when you stop"],
};

const H = (ps: number[]) => -ps.reduce((s, p) => s + (p > 0 ? p * Math.log2(p) : 0), 0);
const information: Film = {
  slug: "information-theory",
  hook: "Why does a rare event deserve a longer message than a common one?",
  map: [
    ["Three red marbles for every blue", "The true distribution P", "Circle"],
    ["A short message for red", "Low surprise for likely outcomes", "MessageSquare"],
    ["A code made for the wrong bag", "Cross-entropy with Q", "TriangleAlert"],
  ],
  scenes: [
    scene("Surprise is minus log probability", () => {
      const p = plot({ x: 120, y: 130, w: 520, h: 280, xd: [0, 1], yd: [0, 7], xl: "probability of the outcome", yl: "surprise in bits" });
      const f = (x: number) => -Math.log2(Math.max(0.008, x));
      return [
        ["Something that almost always happens tells you nothing new. Something rare is a surprise. We measure surprise as minus the logarithm of the probability.", [p.axes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 1, 2, 4, 6] }), p.fn("f", f, { c: "violet", from: 0.012 })]],
        ["A fair coin flip costs exactly one bit. An outcome with a one in four chance costs two bits. A one in a hundred outcome, more than six.", [p.axes({ xt: [0, 0.25, 0.5, 0.75, 1], yt: [0, 1, 2, 4, 6] }), p.fn("f", f, { c: "violet", from: 0.012 }), p.dot("a", 0.5, 1, { c: "brand", label: "coin: 1 bit", dx: 50, dy: -6 }), p.dot("b", 0.25, 2, { c: "accent", label: "blue: 2 bits", dx: 54, dy: -6 }), p.dot("c", 0.75, f(0.75), { c: "good", label: "red: 0.42 bits", dx: 8, dy: -22 }), stat("s", 790, 260, "-log₂ p", "surprise", "violet", 34, 200)]],
      ];
    }),
    scene("Entropy: the average surprise", () => {
      const b = bars("b", { x: 150, y: 170, w: 300, h: 220, max: 1, labels: ["red", "blue"], fmt: (v) => fixed(v, 2), title: "The bag: P" });
      const marbles = crowd("m", 8, { x: 560, y: 190, cols: 4, gap: 56, r: 22 });
      return [
        ["Our bag: three red marbles for every blue one. Red costs zero point four two bits, blue costs two bits.", [b.draw([0.75, 0.25], { hot: { 0: "bad", 1: "brand" } }), marbles.draw({ tone: (i) => (i % 4 === 3 ? "brand" : "bad") })]],
        ["Weight each cost by how often it happens and add up. That average, zero point eight one bits, is the entropy. No code can do better on average.", [b.draw([0.75, 0.25], { hot: { 0: "bad", 1: "brand" } }), marbles.draw({ tone: (i) => (i % 4 === 3 ? "brand" : "bad") }), text("f", 680, 360, "0.75 · 0.42 + 0.25 · 2 = 0.81 bits", { size: 19, wt: 600, a: "m" }), note("Entropy = average surprise under the truth", "violet")]],
        ["A fair bag, half and half, has entropy one bit: the most uncertain two outcomes can be. A bag with only red has entropy zero. Nothing to learn.", [b.draw([0.5, 0.5], { hot: { 0: "bad", 1: "brand" } }), marbles.draw({ tone: (i) => (i % 2 ? "brand" : "bad") }), stat("e", 680, 380, `${fixed(H([0.5, 0.5]), 2)} bit`, "fair bag: maximum uncertainty", "violet", 30, 300)]],
      ];
    }),
    scene("The cost of the wrong forecast", () => {
      const t = table("t", ["", "red", "blue", "average bits"], [["truth P", 0.75, 0.25, 0.811], ["forecast Q", 0.5, 0.5, 1.0]], { x: 160, y: 150, w: [180, 120, 120, 200], rh: 52, size: 19 });
      return [
        ["Now someone forecasts the wrong bag: fifty-fifty. Every draw costs them one bit. Averaged over the real bag, that is one bit instead of zero point eight one.", t.draw({ hot: { 1: "accent" } })],
        ["The average under the truth, using the forecast's code, is the cross-entropy. The extra part, zero point one nine bits, is the KL divergence. It is zero only if the forecast is perfect.", [t.draw({ hot: { 1: "accent" } }), rect("kl", 580, 330, 240, 60, { c: "bad", r: 10 }), text("klt", 700, 360, "KL = 1.00 - 0.81 = 0.19", { size: 18, wt: 700, a: "m" }), text("ce", 160, 360, "cross-entropy = entropy + KL", { size: 22, wt: 700, c: "brand" })]],
        ["This is exactly the log loss used to train classifiers and language models. Minimizing it pushes the forecast toward the true probabilities, not just toward the right top answer.", [t.draw({ hot: { 1: "accent" } }), text("ce", 160, 360, "cross-entropy = entropy + KL", { size: 22, wt: 700, c: "brand" }), note("Training a classifier = shrinking the KL to the truth", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["A model outputs probabilities, not just labels", "Compare two distributions over the same outcomes", "Perplexity or log loss in a report"],
    use: "Entropy, cross-entropy and KL",
    how: ["H(P) = -Σ p log p", "H(P, Q) = -Σ p log q", "KL(P‖Q) = H(P, Q) - H(P), never negative", "A q of 0 where p > 0 gives infinite loss"],
  },
  check: {
    q: "Two classifiers have the same accuracy. One says 0.99 for every prediction, the other 0.7. Which has the lower log loss?",
    options: ["Always the confident one", "It depends on how often each confident prediction is wrong", "They are equal, since accuracy is equal"],
    answer: 1,
    why: "Log loss punishes confident mistakes hard. A wrong 0.99 costs -log(0.01), about 6.6 bits. Calibration, not just accuracy, decides.",
  },
  keep: ["Surprise is -log p, entropy is the average surprise", "Cross-entropy = entropy + KL", "KL is not symmetric: P‖Q differs from Q‖P"],
};

const standardized: Film = {
  slug: "standardized-rates",
  hook: "Area B is healthier at every age, yet more people die there. How can both be true?",
  map: [
    ["A team of grandparents", "An older population", "Users"],
    ["Average race time", "The crude rate", "Timer"],
    ["Same mix of runners for both", "A standard population", "Scale"],
  ],
  scenes: [
    scene("Every age is better, the total is worse", () => {
      const t = table("t", ["age", "A: rate", "B: rate"], [["0-39", 1.0, 0.5], ["40-64", 3.0, 2.0], ["65+", 20.0, 15.0], ["crude", 3.5, 8.2]], { x: 110, y: 140, w: [120, 120, 120], rh: 50, size: 19, title: "deaths per 1,000" });
      const mix = bars("m", { x: 540, y: 160, w: 340, h: 220, max: 6000, labels: ["0-39", "40-64", "65+"], title: "Who lives there" });
      return [
        ["Two areas. In every age band, B has the lower death rate. Young people, middle-aged people, older people: B wins every row.", t.draw({ rows: [0, 1, 2], cols: { 2: "good" } })],
        ["Yet B's overall rate is more than twice A's. The reason is who lives there. A is young. B is old, and older people die more often everywhere.", steps([t.draw({ cols: { 2: "good" }, hot: { 3: "bad" } })], [t.draw({ cols: { 2: "good" }, hot: { 3: "bad" } }), mix.draw([6000, 3000, 1000], { c: "brand" }), text("ma", 710, 140, "A: mostly young", { size: 16, wt: 700, a: "m", c: "brand" })], [t.draw({ cols: { 2: "good" }, hot: { 3: "bad" } }), mix.draw([2000, 3000, 5000], { c: "accent" }), text("ma", 710, 140, "B: mostly old", { size: 16, wt: 700, a: "m", c: "accent" })])],
      ];
    }),
    scene("Give both areas the same population", () => {
      const w = [0.4, 0.3, 0.3];
      const ra = [1, 3, 20];
      const rb = [0.5, 2, 15];
      const row = (k: string, y: number, r: number[], c: Tone, n: number): Draw => [text(`${k}n`, 120, y, k === "a" ? "A" : "B", { size: 22, wt: 700, c }), range(0, n - 1).map((i) => chip(`${k}${i}`, 260 + i * 190, y, `${w[i]} × ${r[i]}`, { c, size: 17 })), n === 3 ? text(`${k}s`, 830, y, `= ${fixed(r.reduce((s, v, i) => s + v * w[i]!, 0), 1)}`, { size: 24, wt: 700, c }) : null];
      return [
        ["Pick one standard population, here forty percent young, thirty middle-aged, thirty old. Then ask: what would each area's rate be with this mix?", [text("h", 480, 150, "standard weights: 40% · 30% · 30%", { size: 19, wt: 600, a: "m", c: "muted" }), row("a", 230, ra, "brand", 1), row("b", 330, rb, "accent", 1)]],
        ["Multiply each area's own age rates by the standard weights and add. A becomes seven point three per thousand. B becomes five point three.", steps([text("h", 480, 150, "standard weights: 40% · 30% · 30%", { size: 19, wt: 600, a: "m", c: "muted" }), row("a", 230, ra, "brand", 3), row("b", 330, rb, "accent", 1)], [text("h", 480, 150, "standard weights: 40% · 30% · 30%", { size: 19, wt: 600, a: "m", c: "muted" }), row("a", 230, ra, "brand", 3), row("b", 330, rb, "accent", 3)])],
        ["Now the comparison is fair, and it flips: B is healthier. Always say which standard you used. Another standard changes the numbers, though rarely the direction.", [text("h", 480, 150, "standard weights: 40% · 30% · 30%", { size: 19, wt: 600, a: "m", c: "muted" }), row("a", 230, ra, "brand", 3), row("b", 330, rb, "accent", 3), note("Age-adjusted: A 7.3, B 5.3 per 1,000", "good")]],
      ];
    }),
    scene("The SMR: observed over expected", () => {
      const b = bars("b", { x: 250, y: 160, w: 460, h: 230, max: 100, labels: ["expected", "observed"], title: "Deaths in area B" });
      return [
        ["When an area is small, its age rates are too noisy to use. Flip it around. Take standard rates, apply them to the area's own age groups, and count the deaths you would expect: about eighty-eight.", b.draw([88, null], { c: "muted" })],
        ["Eighty-two were observed. Observed over expected is the standardized mortality ratio, here zero point nine three: slightly fewer deaths than expected for this age mix.", [b.draw([88, 82], { hot: { 0: "muted", 1: "good" } }), stat("smr", 820, 260, "0.93", "SMR = 82 / 88", "good", 40, 160)]],
      ];
    }),
  ],
  spot: {
    see: ["Compare places or years with different age mixes", "A crude rate that 'seems' to contradict the age bands", "Small areas with few events per band"],
    use: "Standardize before you compare",
    how: ["Large areas, stable band rates: direct method", "Small areas: indirect method, the SMR", "Name the standard population in every table", "Show counts and intervals next to the rates"],
  },
  check: {
    q: "Two SMRs come from two different areas, each against its own expected counts. Can you rank the areas by SMR?",
    options: ["Yes, a higher SMR is always worse", "Not safely: each SMR uses that area's own age mix", "Only if both are above 1"],
    answer: 1,
    why: "Indirect standardization compares each area with the standard, not with each other. Two SMRs can rank differently than the direct rates would.",
  },
  keep: ["Crude rates mix health with population structure", "Direct: own rates, standard weights", "Indirect: standard rates, own population, SMR = O / E"],
};

const selection: Film = {
  slug: "sampling-selection-bias",
  hook: "You asked a thousand kids at the ice-cream stall. Why does it not matter that you asked so many?",
  map: [
    ["Children by the ice-cream stall", "A biased sampling frame", "Store"],
    ["Asking a thousand more", "More data, same bias", "Users"],
    ["Children who never come near", "People who cannot enter the data", "EyeOff"],
  ],
  scenes: [
    scene("Who could even be counted?", () => {
      const c = crowd("c", 60, { x: 200, y: 190, cols: 15, gap: 40, r: 14 });
      const inB = (i: number) => i % 5 === 0;
      const stall = (i: number) => (inB(i) ? i % 3 !== 0 : i % 4 === 0);
      return [
        ["Here is the whole school. Most children belong to group A, a fifth belong to group B. We want to know how satisfied everybody is.", c.draw({ tone: (i) => (inB(i) ? "accent" : "brand") })],
        ["But we only ask the children who come to our stall. Group B comes often, group A rarely. Our sample is mostly B.", [c.draw({ tone: (i) => (inB(i) ? "accent" : "brand"), o: (i) => (stall(i) ? 1 : 0.15) }), rect("stall", 180, 168, 600, 164, { look: "dash", c: "violet", r: 12 }), text("st", 180, 150, "who we asked: the stall", { size: 17, wt: 700, c: "violet" })]],
        ["So the answer describes the stall, not the school. Asking ten times more children at the same stall only makes the wrong answer more precise.", [c.draw({ tone: (i) => (inB(i) ? "accent" : "brand"), o: (i) => (stall(i) ? 1 : 0.15) }), note("Bias does not shrink with sample size", "bad")]],
      ];
    }),
    scene("Reweight to the target", () => {
      const b = bars("b", { x: 140, y: 170, w: 330, h: 220, max: 1, labels: ["school", "respondents"], fmt: (v) => `${Math.round(v * 100)}%`, title: "Share in group A" });
      const est = bars("e", { x: 560, y: 170, w: 300, h: 220, max: 1, labels: ["raw mean", "reweighted"], fmt: (v) => fixed(v, 2), title: "Satisfaction" });
      return [
        ["The school is eighty percent A. Our respondents are only twenty percent A. A is quite satisfied, ninety percent. B only fifty.", b.draw([0.8, 0.2], { hot: { 0: "brand", 1: "accent" } })],
        ["The raw mean of our respondents is zero point five eight. Give each A respondent the weight of four people, and each B respondent a quarter, and the estimate becomes zero point eight two.", [b.draw([0.8, 0.2], { hot: { 0: "brand", 1: "accent" } }), est.draw([0.58, 0.82], { hot: { 0: "bad", 1: "good" } })]],
        ["This works only if the A children we did reach answer like the A children we missed. Weights fix the mix, not the people who never came.", [b.draw([0.8, 0.2], { hot: { 0: "brand", 1: "accent" } }), est.draw([0.58, 0.82], { hot: { 0: "bad", 1: "good" } }), note("Big weights also cost precision: 100 answers act like 31", "accent", 480)]],
      ];
    }),
    scene("Survivors tell a rosy story", () => {
      const steps4 = ["target population", "can be reached", "selected", "answered", "still in the data"];
      const n = [1000, 800, 300, 180, 120];
      return [
        ["Write the funnel down. Who is the target? Who could be reached at all? Who was picked, who answered, who survived the cleaning?", steps(...range(1, 5).map((k) => steps4.slice(0, k).map((s, i) => box(`f${i}`, 480 - Math.max(150, (n[i]! / 1000) * 380), 130 + i * 66, Math.max(300, (n[i]! / 1000) * 760), 54, `${s}: ${n[i]}`, { c: i === k - 1 ? "violet" : "muted", size: 17 }))))],
        ["Every step can remove a particular kind of person. The ones who stay are often healthier, keener or easier to reach than the rest. Name each loss before you trust a number.", [steps4.map((s, i) => box(`f${i}`, 480 - Math.max(150, (n[i]! / 1000) * 380), 130 + i * 66, Math.max(300, (n[i]! / 1000) * 760), 54, `${s}: ${n[i]}`, { c: i === 0 ? "brand" : "muted", size: 17 })), note("120 of 1,000: who are the other 880?", "bad")]],
      ];
    }),
  ],
  spot: {
    see: ["Data from volunteers, app users or one site", "Huge n, but a narrow way into the data", "Dropouts, nonresponse, filtered rows"],
    use: "Trace the path into the data",
    how: ["Name the target population first", "Compare the sample's mix with known totals", "Weight or post-stratify on known margins", "Say who is still uncovered and why"],
  },
  check: {
    q: "A fitness app has 2 million users and shows that its users exercise more than average. What is the main problem?",
    options: ["The sample is too small", "Active people are more likely to install a fitness app", "The average is computed wrong"],
    answer: 1,
    why: "The way into the data depends on the outcome itself. No sample size fixes that; you need a design or a population comparison.",
  },
  keep: ["Ask who could enter the data, not only how many did", "More rows reduce noise, not bias", "Weights fix the mix only when groups are alike inside"],
};

const missing: Film = {
  slug: "missing-data-imputation",
  hook: "When the struggling students skip their homework, why does the class look better than it is?",
  map: [
    ["Homework that is randomly lost", "MCAR: missing completely at random", "Shuffle"],
    ["Struggling kids hand in less", "MAR or MNAR: missingness has a reason", "TrendingDown"],
    ["Pretending a guess is real", "Single imputation: too confident", "TriangleAlert"],
  ],
  scenes: [
    scene("Who answered changes the answer", () => {
      const young = crowd("y", 10, { x: 120, y: 180, cols: 5, gap: 50, r: 18 });
      const old = crowd("o", 10, { x: 520, y: 180, cols: 5, gap: 50, r: 18 });
      const groups = (fill: boolean): Draw => [text("yt", 220, 138, "younger: score 20", { size: 18, wt: 700, a: "m", c: "brand" }), text("ot", 620, 138, "older: score 40", { size: 18, wt: 700, a: "m", c: "accent" }), young.draw({ tone: () => "brand", hollow: (i) => i === 9 && !fill }), old.draw({ tone: () => "accent", hollow: (i) => i >= 3 && !fill })];
      return [
        ["Twenty people, ten younger with a score of twenty, ten older with a score of forty. The true mean is thirty. But older people answer less: only three of them did.", groups(false)],
        ["Drop the empty rows and average the rest. Nine young and three old answers give twenty-five. The result is pulled toward the group that answers more.", [groups(false), stat("cc", 480, 380, "25", "complete-case mean (truth: 30)", "bad", 40, 300)]],
        ["Here missingness depends on age, which we know. So we can fill the gaps using each person's age group. The mean returns to thirty.", [groups(true), stat("cc", 480, 380, "30", "filled within age groups", "good", 40, 300), note("MAR: missing depends on something we observed", "good", 486)]],
      ];
    }),
    scene("Many guesses, honestly combined", () => {
      const est = [30.2, 29.6, 31.1, 30.4, 29.9];
      const p = plot({ x: 140, y: 150, w: 700, h: 200, xd: [27, 33.5], yd: [0, 6], xl: "estimated mean" });
      const row = (i: number) => p.dot(`e${i}`, est[i]!, 5.2 - i, { c: "violet", r: 9, label: `version ${i + 1}: ${est[i]}`, dx: 14, dy: 0, a: "s" });
      return [
        ["One filled-in value per gap pretends we knew the answer. Instead, fill the gaps several times, each time with a little random variation, and run the analysis on every version.", steps(...range(1, 5).map((n) => [p.axes({ xt: range(27, 33), yt: [] }), range(0, n - 1).map(row)]))],
        ["The pooled estimate is the average, thirty point two four. Its uncertainty adds two parts: the usual noise inside each version, and how much the versions disagree.", [p.axes({ xt: range(27, 33), yt: [] }), range(0, 4).map(row), p.vline("m", 30.24, { c: "good", dash: false, label: "pooled 30.24", sw: 3 }), note("total variance = within + (1 + 1/m) · between", "good", 470)]],
      ];
    }),
    scene("When the reason is the missing value", () => {
      const p = plot({ x: 140, y: 140, w: 700, h: 230, xd: [-0.2, 4.2], yd: [0, 1], xl: "how much does skipping depend on the answer itself?" });
      return [
        ["If people skip the question because of the answer itself, for example heavy drinkers skipping the alcohol question, no observed variable can fix it. That is missing not at random.", [p.axes({ xt: [[0, "not at all"], [2, "some"], [4, "strongly"]], yt: [], grid: false }), p.fn("bias", (x) => 0.18 * x + 0.05, { c: "bad", label: "possible bias", at: 3.5, dy: -20 })]],
        ["Then report a sensitivity analysis: if the missing answers were ten or twenty percent worse, would the conclusion change? Show the range, not one confident number.", [p.axes({ xt: [[0, "not at all"], [2, "some"], [4, "strongly"]], yt: [], grid: false }), rect("band", p.px(0), p.py(0.95), p.px(4) - p.px(0), p.py(0.05) - p.py(0.95), { c: "accent", look: "soft", stroke: "none", sw: 0, r: 4, fo: 0.5 }), p.fn("bias", (x) => 0.18 * x + 0.05, { c: "bad", label: "possible bias", at: 3.5, dy: -20 }), note("MNAR: show how the answer moves under assumptions", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Empty cells that are not spread evenly", "Dropping incomplete rows removes a whole kind of person", "One imputed value used as if it were measured"],
    use: "Name the mechanism, then impute several times",
    how: ["Tabulate who is missing what, by group", "Include predictors of missingness in the model", "Create m imputations, analyze each the same way", "Pool with Rubin's rules, then test MNAR scenarios"],
  },
  check: {
    q: "Why does filling every gap with one best guess give confidence intervals that are too narrow?",
    options: ["Because the mean changes", "Because the guesses are treated as measured, so their uncertainty is ignored", "Because fewer rows remain"],
    answer: 1,
    why: "A single fill pretends we know each missing value. Multiple imputation adds the between-version variance back.",
  },
  keep: ["Missingness is a selection process: ask why", "MAR given observed data can be fixed; MNAR needs assumptions", "Multiple imputation keeps the uncertainty honest"],
};

const cellsW = [{ n: 30, s: 0.6, name: "younger women" }, { n: 20, s: 0.5, name: "younger men" }, { n: 25, s: 0.4, name: "older women" }, { n: 5, s: 0.3, name: "older men" }];
function rake(passes: number) {
  const w = [1, 1, 1, 1];
  const young = [0, 1];
  const male = [1, 3];
  const total = 80;
  const hist: number[][] = [[...w]];
  for (let p = 0; p < passes; p++) {
    const yc = young.reduce((s, i) => s + cellsW[i]!.n * w[i]!, 0);
    const oc = total - yc;
    for (let i = 0; i < 4; i++) w[i]! *= young.includes(i) ? (0.5 * total) / yc : (0.5 * total) / oc;
    hist.push([...w]);
    const mc = male.reduce((s, i) => s + cellsW[i]!.n * w[i]!, 0);
    const fc = total - mc;
    for (let i = 0; i < 4; i++) w[i]! *= male.includes(i) ? (0.5 * total) / mc : (0.5 * total) / fc;
    hist.push([...w]);
  }
  return hist;
}
const raking: Film = {
  slug: "survey-weights-raking",
  hook: "Too many front-row kids in the class photo. How big should you print the back row?",
  map: [
    ["Printing back-row kids bigger", "Weights for underrepresented people", "Image"],
    ["Resizing for one fact, then the other", "Raking margin by margin", "RefreshCw"],
    ["A few kids printed huge", "Large weights cost precision", "TriangleAlert"],
  ],
  scenes: [
    scene("Fix one margin, then the other", () => {
      const hist = rake(6);
      const view = (k: number, label: string): Draw => {
        const w = hist[k]!;
        const share = (idx: number[]) => idx.reduce((s, i) => s + cellsW[i]!.n * w[i]!, 0) / 80;
        return [
          cellsW.map((c, i) => [text(`n${i}`, 300, 160 + i * 62, `${c.name} (${c.n})`, { size: 17, wt: 600, a: "e" }), rect(`b${i}`, 316, 144 + i * 62, Math.min(420, w[i]! * 140), 32, { c: i === 3 ? "accent" : "brand", look: "solid", r: 5 }), text(`v${i}`, 326 + Math.min(420, w[i]! * 140), 160 + i * 62, `weight ${fixed(w[i]!, 2)}`, { size: 16, wt: 600 })]),
          chip("ya", 330, 420, `younger ${Math.round(share([0, 1]) * 100)}%`, { c: Math.abs(share([0, 1]) - 0.5) < 0.01 ? "good" : "bad", size: 16 }),
          chip("ma", 530, 420, `men ${Math.round(share([1, 3]) * 100)}%`, { c: Math.abs(share([1, 3]) - 0.5) < 0.01 ? "good" : "bad", size: 16 }),
          text("lab", 690, 420, label, { size: 16, wt: 600, c: "muted" }),
        ];
      };
      return [
        ["Eighty respondents, but too many younger women and only five older men. We know the population is half younger, half male. Our sample is sixty-three percent younger and thirty-one percent men.", view(0, "start: all weights 1")],
        ["Step one: fix age. Scale younger people down and older people up until age is fifty-fifty. Sex is still wrong.", view(1, "after the age step")],
        ["Step two: fix sex. Men go up, women go down. That nudges age off again, so we repeat, back and forth.", steps(view(2, "after the sex step"), view(3, "age again"), view(4, "sex again"))],
        ["After a few rounds, both margins match. The five older men now each count for almost three people.", [view(12, "converged"), note("Raking: cycle through the margins until all match", "good")]],
      ];
    }),
    scene("Weights have a price", () => {
      const b = bars("b", { x: 230, y: 170, w: 500, h: 220, max: 80, labels: ["respondents", "effective sample"], fmt: (v) => String(Math.round(v)) });
      return [
        ["Unequal weights make estimates noisier. Kish's design effect turns that into a number: here eighty respondents carry about as much information as sixty equally weighted ones.", b.draw([80, 60], { hot: { 0: "muted", 1: "accent" } })],
        ["If a few weights get huge, cap them, rake again, and write the cap down. A little bias is often a fair price for a lot less noise.", [b.draw([80, 60], { hot: { 0: "muted", 1: "accent" } }), note("Report the design effect with every weighted estimate", "good", 450)]],
      ];
    }),
  ],
  spot: {
    see: ["Known population totals that the sample misses", "Some groups answered much more than others", "Weighted results with no word on precision"],
    use: "Calibrate weights, then check their cost",
    how: ["Start from design weights (1 / selection chance)", "Rake to trusted margins: age, sex, region", "Trim extreme weights, re-rake, document", "Report the design effect and use survey SEs"],
  },
  check: {
    q: "After raking, the weighted age and sex shares match the census. Is the estimate now unbiased?",
    options: ["Yes, the margins match", "Only if, within each cell, respondents resemble nonrespondents", "Only if all weights are below 3"],
    answer: 1,
    why: "Raking fixes the mix on the chosen margins. If the people who answered differ from those who did not inside a cell, bias remains.",
  },
  keep: ["Weights let each respondent stand for the right number of people", "Raking cycles through margins until all match", "Bigger weight spread, smaller effective sample"],
};

export const statsB: Film[] = [bayes, information, standardized, selection, missing, raking];
void [arrow, dot, line, sweep];
