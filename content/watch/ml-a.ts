/** Storyboards: leakage, features, regression, bias and variance, metrics, cross-validation and boosting. */
import { arrow, bars, box, cards, cells, chip, circle, fixed, lerp, line, matrix, note, plot, range, rect, scene, stat, steps, sweep, table, text } from "@/lib/watch/kit";
import { boxMuller, lehmer, logistic, mean, polyEval, polyFit, polyMse } from "@/lib/watch/math";
import type { Draw, Film, Tone } from "@/lib/watch/types";

/* The twelve noisy points of the bias-variance and cross-validation fixtures, seeded the same way. */
const uniform = lehmer(42);
const xTrain = range(0, 11).map((i) => -1 + (2 * i) / 11);
const xTest = range(0, 11).map((i) => -1 + (2 * (i + 0.5)) / 12);
const yTrain = xTrain.map((x) => Math.sin(Math.PI * x) + 0.25 * boxMuller(uniform));
const yTest = xTest.map((x) => Math.sin(Math.PI * x) + 0.25 * boxMuller(uniform));

/* ---------- Leakage ---------- */

const weekly = [10, 12, 11, 13, 12, 14, 30, 32, 31, 33];
const leakage: Film = {
  slug: "splits-and-leakage",
  hook: "The model scored brilliantly offline and failed on its first day. What did it see that it should not have?",
  map: [
    ["The answer key in the textbook", "Information from the future", "KeyRound"],
    ["Acing the practice test", "A leaky validation score", "ThumbsUp"],
    ["The real exam", "Production data", "GraduationCap"],
  ],
  scenes: [
    scene("Split by time, first", () => {
      const p = plot({ id: "s", x: 120, y: 150, w: 720, h: 250, xd: [0.5, 10.5], yd: [0, 36], xl: "week", yl: "value" });
      const axes = p.axes({ xt: range(1, 10), yt: [0, 10, 20, 30] });
      const pts = (split: boolean) => weekly.map((v, i) => p.dot(`w${i}`, i + 1, v, { c: !split ? "ink" : i < 6 ? "brand" : "accent", r: 8 }));
      return [
        ["Ten weekly measurements. At week seven, the level jumps from about twelve to about thirty-one.", [axes, pts(false)]],
        ["The model will be used on future weeks, so split by time. Train on weeks one to six and test on weeks seven to ten, just as deployment will.", [axes, pts(true), p.vline("cut", 6.5, { c: "muted", label: "split" }), text("tr", p.px(3.5), p.py(31), "train: weeks 1 to 6", { size: 16, wt: 700, a: "m", c: "brand" }), text("te", p.px(8.5), p.py(20), "test: weeks 7 to 10", { size: 16, wt: 700, a: "m", c: "accent" })]],
      ];
    }),
    scene("Fit the scaler on training rows only", () => {
      const labels = ["week 7", "week 8", "week 9", "week 10"];
      const honest = bars("hz", { x: 110, y: 210, w: 330, h: 190, max: 16, labels, fmt: (v) => v.toFixed(2), title: "test z-scores, train-only statistics" });
      const leaky = bars("lz", { x: 530, y: 210, w: 330, h: 190, max: 16, labels, fmt: (v) => v.toFixed(2), title: "test z-scores, statistics from all rows" });
      const left = [honest.draw([12.73, 14.14, 13.44, 14.85], { c: "brand" }), chip("ms", 275, 136, "mean 12.0, sd 1.41", { c: "brand", size: 15 })];
      return [
        ["Standardize with the six training weeks only: mean twelve, spread one point four. The test weeks land thirteen to fifteen standard deviations out. The shift is impossible to miss.", left],
        ["The leaky way fits the scaler on all ten weeks. The mean becomes nineteen point eight, and the same test weeks sit about one standard deviation out. The evaluation looks calm; production will not.", [left, leaky.draw([1, 1.2, 1.1, 1.3], { c: "bad" }), chip("ml", 695, 136, "mean 19.8, sd 10.15", { c: "bad", size: 15 })]],
      ];
    }),
    scene("Where leakage hides", () => {
      const c = cards(
        "lk",
        [
          { t: "Transforms fit on all rows", s: "scaling, imputing, encoding or feature selection before the split", icon: "SlidersHorizontal", c: "bad" },
          { t: "Features that peek", s: "built from the label, or recorded after prediction time", icon: "Eye", c: "bad" },
          { t: "Random splits of time data", s: "the model trains on the future", icon: "Shuffle", c: "accent" },
          { t: "One person on both sides", s: "rows from the same user or patient in train and test", icon: "Users", c: "accent" },
        ],
        { x: 70, y: 126, w: 820, h: 130, cols: 2, size: 18, subSize: 15 },
      );
      return [
        ["Leakage has favorite hiding places. Transforms fit on all rows, and features that peek at the label or at the future.", c.draw({ show: 2 })],
        ["Random splits of data that arrives in time order, and the same person on both sides of the split. The fix: split first, then fit every transform inside a pipeline.", [c.draw(), note("Split first. Fit transforms inside the pipeline, fold by fold.", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Validation scores that look too good", "Time-stamped data, or several rows per person", "Preprocessing done before the split"],
    use: "A leakage-safe split and pipeline",
    how: ["Split before any fitting: by time or by group", "Fit scalers, imputers and encoders on train only", "Wrap them with the model in one pipeline", "Ask: is every feature known at prediction time?"],
  },
  check: {
    q: "You fill missing values with the column mean of the full dataset, then split. What is the problem?",
    options: ["None; filling values does not use labels", "Test rows shaped the mean, so validation is optimistic", "Mean filling is always wrong"],
    answer: 1,
    why: "Any statistic fit on rows that include the evaluation set leaks information. Fit the imputer on the training fold only.",
  },
  keep: ["Split first, by time or by group", "Fit every transform on training rows only", "Too-good validation scores are a leakage alarm"],
};

/* ---------- Feature engineering ---------- */

const featTrain = [["lyon", 25, 30000, 0], ["pune", 32, 52000, 1], ["lyon", 41, 120000, 1], ["oslo", 29, 45000, 0], ["pune", 50, 80000, 1], ["oslo", 38, 61000, 1]] as const;
const ageMean = mean(featTrain.map((r) => r[1]));
const ageSd = Math.sqrt(mean(featTrain.map((r) => (r[1] - ageMean) ** 2)));
const globalRate = mean(featTrain.map((r) => r[3]));
const cityRate = (city: string) => {
  const ys = featTrain.filter((r) => r[0] === city).map((r) => r[3] as number);
  return (ys.reduce((a, b) => a + b, 0) + 2 * globalRate) / (ys.length + 2);
};
const features: Film = {
  slug: "feature-engineering",
  hook: "A model only sees numbers. How do you turn cities, ages and incomes into numbers without cheating?",
  map: [
    ["Chopping vegetables to one size", "Scaling", "Ruler"],
    ["Yes or no labels for each shop", "One-hot encoding", "Tags"],
    ["Measuring with the recipe's cup", "Fit on training rows only", "Scale"],
  ],
  scenes: [
    scene("Learn the recipe from training rows", () => {
      const t = table("tr", ["city", "age", "income", "bought"], featTrain.map((r) => [...r]), { x: 90, y: 150, w: [100, 80, 120, 90], rh: 40, size: 18 });
      const facts = ["age mean 35.83, sd 8.27", "cities: lyon, oslo, pune", "purchase rate 4 / 6 = 0.667"];
      const params = (n: number, frozen = false): Draw => [
        facts.slice(0, n).map((f, i) => box(`f${i}`, 560, 160 + i * 64, 330, 50, f, { c: frozen ? "good" : "brand", size: 17 })),
        frozen ? box("lock", 560, 362, 330, 50, "frozen, like a trained model", { c: "good", size: 17, icon: "Lock" }) : null,
      ];
      return [
        ["Six training rows: a city, an age, an income, and whether the person bought.", t.draw()],
        ["Fit every statistic on these rows only: the mean and spread of age, the list of cities, and the overall purchase rate of two thirds.", [t.draw({ cols: { 0: "brand", 1: "brand", 3: "brand" } }), params(3)]],
        ["Then freeze them. These numbers are now part of the model, and every later row is transformed with exactly the same ones.", [t.draw(), params(3, true)]],
      ];
    }),
    scene("Three ways to make numbers", () => {
      const cities = ["lyon", "oslo", "pune"];
      const rows = featTrain.map(([city, age, income]) => [city, ((age - ageMean) / ageSd).toFixed(2), Math.log1p(income).toFixed(2), ...cities.map((c) => (c === city ? 1 : 0)), cityRate(city).toFixed(3)]);
      const t = table("fx", ["city", "age z", "log income", "lyon", "oslo", "pune", "target rate"], rows, { x: 70, y: 150, w: [90, 90, 120, 80, 80, 80, 130], rh: 40, size: 17 });
      return [
        ["Scale age with the training mean and spread. A person of twenty-five becomes minus one point three: below average, in standard units.", t.draw({ hideCols: [2, 3, 4, 5, 6], cols: { 1: "brand" } })],
        ["Income is skewed to the right. A log squeezes thirty thousand and one hundred twenty thousand to ten point three and eleven point seven.", t.draw({ hideCols: [3, 4, 5, 6], cols: { 2: "brand" } })],
        ["Turn the city into one yes or no column per city. Each row has exactly one one.", t.draw({ hideCols: [6], cols: { 3: "brand", 4: "brand", 5: "brand" } })],
        ["Or encode a city by its purchase rate, smoothed toward the overall rate so tiny groups cannot swing it. Pune bought twice in two rows: two plus two times two thirds, over four, is point eight three.", [t.draw({ cols: { 6: "brand" }, cell: { "1,6": "accent", "4,6": "accent" } }), note("smoothed rate = (sum + m · global) / (n + m), with m = 2", "brand")]],
      ];
    }),
    scene("Apply the frozen recipe to new rows", () => {
      const t = table("te", ["city", "age", "income", "age z", "log income", "one-hot", "target rate"], [["lyon", 35, 70000, "-0.10", "11.16", "1, 0, 0", "0.583"], ["rome", 28, 40000, "-0.95", "10.60", "0, 0, 0", "0.667"]], { x: 60, y: 180, w: [80, 70, 100, 90, 120, 110, 120], rh: 50, size: 17 });
      return [
        ["Two new rows arrive. Lyon is known: its one-hot column is set, and it gets its rate of point five eight.", t.draw({ rows: [0], hot: { 0: "good" } })],
        ["Rome never appeared in training. It gets zeros in every one-hot column and the overall rate of point six seven. No crash, and no invented number.", t.draw({ hot: { 1: "accent" } })],
        ["Had we fit on train and test together, the age mean would move to thirty-four seventy-five. Small, but that is test data leaking into the model.", [t.draw({ hot: { 1: "accent" } }), note("Fit on train, apply everywhere: one pipeline object", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Categories, skewed amounts and mixed scales", "Categories that appear only in new data", "A model that needs numbers"],
    use: "A fitted feature pipeline",
    how: ["Scale numeric columns with train statistics", "Log-transform skewed positive values", "One-hot small categories; smoothed rates for many", "Handle unseen categories on purpose"],
  },
  check: {
    q: "A city has one training row, so its plain target encoding is exactly that row's label, 0 or 1. What is the fix?",
    options: ["Drop the city column", "Smooth toward the global rate, weighted by the row count", "Compute the rates on the test set"],
    answer: 1,
    why: "Smoothing blends a small group's rate with the global rate, so a single row cannot produce an extreme encoding.",
  },
  keep: ["Fit transforms on training rows, then freeze them", "Logs tame skew; one-hot or smoothed rates encode categories", "Plan for categories you have never seen"],
};

/* ---------- Linear and logistic regression ---------- */

const lx = [1, 2, 3, 4, 5, 6, 7, 8];
const ly = [2.1, 3.9, 6.2, 7.8, 10.1, 12.2, 13.8, 16.1];
const olsSlope = lx.reduce((s, x, i) => s + (x - mean(lx)) * (ly[i]! - mean(ly)), 0) / lx.reduce((s, x) => s + (x - mean(lx)) ** 2, 0);
const olsIntercept = mean(ly) - olsSlope * mean(lx);
const hours = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const passed = [0, 0, 0, 1, 0, 1, 0, 1, 1, 1];
const newton: (readonly [number, number])[] = (() => {
  let b0 = 0;
  let b1 = 0;
  const out: (readonly [number, number])[] = [[0, 0]];
  for (let k = 0; k < 6; k++) {
    let g0 = 0;
    let g1 = 0;
    let h00 = 0;
    let h01 = 0;
    let h11 = 0;
    hours.forEach((x, i) => {
      const p = logistic(b0 + b1 * x);
      const w = p * (1 - p);
      g0 += passed[i]! - p;
      g1 += (passed[i]! - p) * x;
      h00 += w;
      h01 += w * x;
      h11 += w * x * x;
    });
    const det = h00 * h11 - h01 * h01;
    b0 += (h11 * g0 - h01 * g1) / det;
    b1 += (h00 * g1 - h01 * g0) / det;
    out.push([b0, b1]);
  }
  return out;
})();
const regression: Film = {
  slug: "linear-logistic-regression",
  hook: "Two hours and forty-five minutes of study. What is the chance of passing?",
  map: [
    ["A ruler through a cloud of dots", "Least squares", "Ruler"],
    ["An S-shaped slide", "The logistic curve", "Spline"],
    ["Steepest where yes and no mix", "Most uncertain near one half", "Scale"],
  ],
  scenes: [
    scene("A ruler through the dots", () => {
      const p = plot({ id: "ls", x: 130, y: 140, w: 700, h: 270, xd: [0, 9], yd: [0, 18], xl: "x", yl: "y" });
      const view = (a: number, b: number): Draw => {
        const sse = lx.reduce((s, x, i) => s + (ly[i]! - a - b * x) ** 2, 0);
        return [
          p.axes({ xt: [0, 2, 4, 6, 8], yt: [0, 6, 12, 18] }),
          lx.map((x, i) => line(`r${i}`, [p.px(x), p.py(ly[i]!), p.px(x), p.py(a + b * x)], { c: "bad", sw: 2 })),
          p.fn("fit", (x) => a + b * x, { c: "brand", sw: 3 }),
          lx.map((x, i) => p.dot(`d${i}`, x, ly[i]!, { c: "ink", r: 7 })),
          chip("sse", 300, 170, `sum of squared misses ${fixed(sse, 2)}`, { c: "bad", size: 15 }),
        ];
      };
      return [
        ["Eight points that rise together. Any line through them misses each point by some amount. Those red gaps are the residuals.", view(1, 1.6)],
        ["Least squares picks the line with the smallest total of squared misses. Watch the total shrink as the line settles.", sweep((u) => view(lerp(1, olsIntercept, u), lerp(1.6, olsSlope, u)), 24)],
        ["The best line has slope two and an intercept near zero. It explains ninety-nine point nine percent of the variation.", [view(olsIntercept, olsSlope), note("slope = Sxy / Sxx, intercept = mean(y) − slope · mean(x)", "brand")]],
      ];
    }),
    scene("An S-shaped slide", () => {
      const p = plot({ id: "lg", x: 130, y: 150, w: 700, h: 250, xd: [0, 5.5], yd: [-0.1, 1.1], xl: "hours of study", yl: "chance of passing" });
      const [b0, b1] = newton[newton.length - 1]!;
      const base = [p.axes({ xt: [0, 1, 2, 3, 4, 5], yt: [0, 0.5, 1] }), hours.map((h, i) => p.dot(`h${i}`, h, passed[i]!, { c: passed[i] ? "good" : "bad", r: 8 }))];
      const straight = p.fn("ols", (x) => -0.133 + 0.2303 * x, { c: "muted", sw: 2, dash: true, from: 0.15, to: 5.3 });
      const curve = p.fn("s", (x) => logistic(b0 + b1 * x), { c: "brand", sw: 3 });
      return [
        ["Now the outcome is pass or fail. Ten students: hours of study across, and each dot sits at zero or one.", base],
        ["A straight line would predict below zero and above one. Logistic regression bends it into an S that always stays between them.", [base, straight, curve]],
        ["The curve crosses one half at two point seven five hours. Each extra hour multiplies the odds of passing by about three point nine: the odds ratio, e to the slope.", [base, curve, p.vline("half", 2.75, { c: "accent", to: 0.5 }), p.dot("mid", 2.75, 0.5, { c: "accent", r: 9, label: "2.75 hours → 50%", dx: 80, dy: 4 })]],
      ];
    }),
    scene("Newton's method finds the curve", () => {
      const p = plot({ id: "nw", x: 130, y: 160, w: 700, h: 240, xd: [0, 5.5], yd: [-0.1, 1.1], xl: "hours of study" });
      const view = (k: number): Draw => {
        const [b0, b1] = newton[k]!;
        return [
          p.axes({ xt: [0, 1, 2, 3, 4, 5], yt: [0, 0.5, 1] }),
          hours.map((h, i) => p.dot(`h${i}`, h, passed[i]!, { c: passed[i] ? "good" : "bad", r: 7 })),
          p.fn("s", (x) => logistic(b0 + b1 * x), { c: "brand", sw: 3 }),
          chip("k", 480, 130, `step ${k}: intercept ${fixed(b0, 4)}, slope ${fixed(b1, 4)}`, { c: "brand", size: 16, mono: true }),
        ];
      };
      return [
        ["How is the S found? Start flat: every student gets a fifty percent chance.", view(0)],
        ["Each Newton step uses the gradient, how far predictions miss, and the curvature, which is largest where predictions are unsure. It solves a two by two system and moves both numbers at once.", steps(view(1), view(2))],
        ["The steps shrink fast because the log-likelihood has a single peak. The fit settles at an intercept of minus three point seven two and a slope of one point three five. R's glm lands on the same numbers.", steps(view(3), view(6))],
      ];
    }),
  ],
  spot: {
    see: ["A numeric outcome with a roughly straight trend", "A yes or no outcome that needs probabilities", "Coefficients someone must interpret"],
    use: "Linear or logistic regression",
    how: ["Linear: minimize squared residuals (closed form)", "Logistic: model the log-odds, maximize the likelihood", "Read exp(slope) as an odds ratio", "Check residuals and calibration"],
  },
  check: {
    q: "A logistic slope for hours of study is 0.69. What does one more hour do?",
    options: ["Adds 0.69 to the probability of passing", "Roughly doubles the odds of passing", "Adds 69 percentage points"],
    answer: 1,
    why: "Slopes act on the log-odds. exp(0.69) is about 2, so each hour multiplies the odds by about two.",
  },
  keep: ["Least squares: the smallest sum of squared misses", "Logistic: an S-curve on the log-odds scale", "exp(slope) is the odds ratio per unit"],
};

/* ---------- Bias, variance and regularization ---------- */

const fits = { d1: polyFit(xTrain, yTrain, 1), d3: polyFit(xTrain, yTrain, 3), d9: polyFit(xTrain, yTrain, 9), r9: polyFit(xTrain, yTrain, 9, 0.01) };
const errorOf = (coef: readonly number[]) => [polyMse(coef, xTrain, yTrain), polyMse(coef, xTest, yTest)] as const;
const yLimit = Math.max(1.2, ...yTrain.map(Math.abs)) + 0.2;
const biasVariance: Film = {
  slug: "bias-variance-regularization",
  hook: "A wigglier curve fits the training points better. So why does it predict new points worse?",
  map: [
    ["A stiff ruler", "High bias: underfitting", "Ruler"],
    ["A wiggly line through every smudge", "High variance: overfitting", "Spline"],
    ["A bendy ruler that resists bending", "Regularization", "SlidersHorizontal"],
  ],
  scenes: [
    scene("Three curves, one dataset", () => {
      const p = plot({ id: "bv", x: 120, y: 130, w: 640, h: 290, xd: [-1.05, 1.05], yd: [-yLimit, yLimit] });
      const base = [p.axes({ xt: [-1, 0, 1], yt: [-1, 0, 1] }), p.fn("true", (x) => Math.sin(Math.PI * x), { c: "muted", dash: true, sw: 2, from: -1, to: 1 }), xTrain.map((x, i) => p.dot(`t${i}`, x, yTrain[i]!, { c: "ink", r: 6 }))];
      const view = (coef: readonly number[], c: Tone, name: string): Draw => {
        const [tr, te] = errorOf(coef);
        return [base, p.fn("fit", (x) => polyEval(coef, x), { c, sw: 3, from: -1, to: 1 }), text("nm", 790, 170, name, { size: 18, wt: 700, c }), text("e1", 790, 206, `train ${fixed(tr, 3)}`, { size: 16, c: "muted", mono: true }), text("e2", 790, 234, `test ${fixed(te, 3)}`, { size: 16, c: "muted", mono: true })];
      };
      return [
        ["Twelve noisy points drawn from a smooth wave. The dashed line is the true wave, which the model never sees.", base],
        ["A straight line cannot bend. Training error is point one six and test error point one eight. Both are high: that is bias.", view(fits.d1, "accent", "degree 1")],
        ["A cubic follows the wave. Both errors drop: point zero four on training, point zero nine on test.", view(fits.d3, "good", "degree 3")],
        ["Degree nine nearly threads every training point. Training error falls to point zero zero five, but test error rises to point one two. It learned the noise: that is variance.", view(fits.d9, "bad", "degree 9")],
      ];
    }),
    scene("Training error always falls", () => {
      const p = plot({ id: "er", x: 150, y: 170, w: 660, h: 230, xd: [0, 4], yd: [0, 0.2], yl: "mean squared error" });
      const models: readonly (readonly [string, readonly number[]])[] = [["degree 1", fits.d1], ["degree 3", fits.d3], ["degree 9", fits.d9], ["9 + ridge", fits.r9]];
      const view = (n: number, best = false): Draw => [
        p.axes({ yt: [0, 0.05, 0.1, 0.15, 0.2] }),
        chip("lt", 330, 132, "training error", { c: "brand", size: 15 }),
        chip("le", 520, 132, "test error", { c: "accent", size: 15 }),
        models.slice(0, n).map(([name, coef], i) => {
          const [tr, te] = errorOf(coef);
          return [
            p.bar(`tr${i}`, i + 0.14, i + 0.48, tr, { c: "brand", look: "soft", label: fixed(tr, 3) }),
            p.bar(`te${i}`, i + 0.52, i + 0.86, te, { c: best && i === 3 ? "good" : "accent", label: fixed(te, 3) }),
            text(`nm${i}`, p.px(i + 0.5), p.bottom + 18, name, { size: 15, a: "m", wt: 600 }),
          ];
        }),
      ];
      return [
        ["Line up the errors. Training error falls every time the model gets more flexible. Test error falls, then rises again.", view(3)],
        ["Ridge adds lambda times the squared size of the coefficients to the loss. With lambda point zero one, the degree nine coefficients shrink from thirty-five to under four, and test error drops to point zero eight, the best of all.", view(4, true)],
      ];
    }),
    scene("A bendy ruler", () => {
      const p = plot({ id: "rg", x: 120, y: 130, w: 640, h: 290, xd: [-1.05, 1.05], yd: [-yLimit, yLimit] });
      const base = [p.axes({ xt: [-1, 0, 1], yt: [-1, 0, 1] }), xTrain.map((x, i) => p.dot(`t${i}`, x, yTrain[i]!, { c: "ink", r: 6 }))];
      const wild = p.fn("d9", (x) => polyEval(fits.d9, x), { c: "bad", sw: 2, from: -1, to: 1, o: 0.55 });
      const calm = p.fn("r9", (x) => polyEval(fits.r9, x), { c: "good", sw: 3.5, from: -1, to: 1 });
      return [
        ["Here is the ridge fit beside the plain degree nine fit. Same flexibility, but the penalty keeps the curve smoother, with coefficients under four instead of thirty-five.", [base, wild, calm, text("a", 790, 180, "degree 9", { size: 17, wt: 700, c: "bad" }), text("b", 790, 214, "with ridge", { size: 17, wt: 700, c: "good" })]],
        ["Lasso penalizes absolute values instead and pushes some coefficients to exactly zero. Elastic net mixes the two. Pick lambda by cross-validation.", [base, wild, calm, text("a", 790, 180, "degree 9", { size: 17, wt: 700, c: "bad" }), text("b", 790, 214, "with ridge", { size: 17, wt: 700, c: "good" }), note("ridge: shrink all; lasso: zero some; tune lambda by CV", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Training error far below validation error", "Many features or a flexible model for few rows", "Huge coefficients, or ones that flip sign"],
    use: "Regularization and complexity control",
    how: ["Compare training and validation error", "Add an L2 (ridge) or L1 (lasso) penalty", "Pick lambda by cross-validation", "Simplify features or gather more data"],
  },
  check: {
    q: "Training error is 0.01 and validation error is 0.40. Which change is most likely to help?",
    options: ["A more flexible model", "Stronger regularization or a simpler model", "Training for longer"],
    answer: 1,
    why: "A large gap between training and validation error signals variance. Constrain the model or add data.",
  },
  keep: ["Bias: too stiff. Variance: too wiggly", "Training error always falls; test error does not", "Ridge and lasso shrink coefficients to tame variance"],
};

/* ---------- Classification metrics ---------- */

const truth = [1, 0, 1, 1, 0, 0, 1, 0, 1, 0];
const score = [0.9, 0.1, 0.8, 0.35, 0.6, 0.2, 0.7, 0.4, 0.55, 0.05];
const confusion = (t: number) => {
  const flag = score.map((s) => s >= t);
  const tp = flag.filter((f, i) => f && truth[i]).length;
  const fp = flag.filter((f, i) => f && !truth[i]).length;
  const fn = flag.filter((f, i) => !f && truth[i]).length;
  return { tp, fp, fn, tn: 10 - tp - fp - fn };
};
const metrics: Film = {
  slug: "classification-metrics",
  hook: "Ninety percent accurate. Is the model any good? It depends on which question you ask.",
  map: [
    ["Beeps that found real treasure", "Precision", "Crosshair"],
    ["Treasure the detector found", "Recall", "Search"],
    ["Turning up the sensitivity", "Moving the threshold", "SlidersHorizontal"],
  ],
  scenes: [
    scene("Scores and a threshold", () => {
      const p = plot({ id: "cm", x: 160, y: 170, w: 680, h: 150, xd: [0, 1], yd: [0, 2], xl: "model score" });
      const view = (t: number | null, stats = false): Draw => {
        const c = t === null ? null : confusion(t);
        return [
          p.axes({ xt: [0, 0.25, 0.5, 0.75, 1] }),
          t === null ? null : rect("flag", p.px(t), p.py(2), p.right - p.px(t), p.bottom - p.py(2), { c: "accent", look: "ghost" }),
          text("rp", 146, p.py(1.5), "positive", { size: 15, a: "e", wt: 600, c: "brand" }),
          text("rn", 146, p.py(0.5), "negative", { size: 15, a: "e", wt: 600, c: "muted" }),
          score.map((s, i) => circle(`c${i}`, p.px(s), p.py(truth[i] ? 1.5 : 0.5), 10, { c: truth[i] ? "brand" : "muted", look: truth[i] ? "solid" : "line", sw: 2.5 })),
          t === null ? null : p.vline("t", t, { c: "accent", label: `threshold ${fixed(t, 2)}`, dash: false }),
          c ? text("cnt", 480, 372, `TP ${c.tp}   FP ${c.fp}   FN ${c.fn}   TN ${c.tn}`, { size: 18, wt: 700, a: "m", mono: true }) : null,
          c && stats ? [stat("pr", 330, 420, fixed(c.tp / (c.tp + c.fp), 2), "precision = TP / flagged", "brand", 28, 260), stat("rc", 630, 420, fixed(c.tp / (c.tp + c.fn), 2), "recall = TP / real positives", "good", 28, 260)] : null,
        ];
      };
      return [
        ["Ten cases, each with a model score. Filled dots are real positives, and hollow dots are negatives.", view(null)],
        ["Pick a threshold of one half. Everything to the right is flagged: four true positives and one false alarm. One positive, at point three five, is missed.", view(0.5)],
        ["Precision asks: of the five flagged, how many were right? Four, so point eight. Recall asks: of the five real positives, how many were found? Also point eight.", view(0.5, true)],
        ["Lower the threshold to point three. Every positive is found, so recall is one. But there are two false alarms now, and precision drops to point seven one.", sweep((u) => view(lerp(0.5, 0.3, u), true), 20)],
      ];
    }),
    scene("AUC ranks, it does not threshold", () => {
      const pos = score.filter((_, i) => truth[i]).sort((a, b) => b - a);
      const neg = score.filter((_, i) => !truth[i]).sort((a, b) => b - a);
      const m = matrix("au", pos.map((a) => neg.map((b) => (a > b ? "win" : "loss"))), { x: 300, y: 190, cw: 74, ch: 44, gap: 5, size: 16, rows: pos.map((v) => v.toFixed(2)), cols: neg.map((v) => v.toFixed(2)), title: "positive scores (rows) against negative scores (columns)" });
      const losses = Object.fromEntries(pos.flatMap((a, r) => neg.map((b, c) => [`${r},${c}`, (a > b ? "good" : "bad") as Tone])));
      return [
        ["AUC ignores thresholds. Pair every positive with every negative: twenty-five pairs. A pair is a win when the positive scores higher.", m.draw()],
        ["The positives win twenty-two of the twenty-five pairs. AUC is point eight eight: the chance that a random positive outranks a random negative.", [m.draw({ hot: losses }), stat("auc", 790, 300, "22 / 25", "AUC = 0.88", "brand", 30, 180)]],
      ];
    }),
    scene("Are the probabilities honest?", () => {
      const brier = mean(score.map((s, i) => (s - truth[i]!) ** 2));
      const logLoss = -mean(score.map((s, i) => (truth[i] ? Math.log(s) : Math.log(1 - s))));
      return [
        ["A good ranking can still come with bad probabilities. The Brier score is the mean squared gap between each probability and the outcome: point one three four here. Lower is better.", stat("br", 300, 240, fixed(brier, 4), "Brier score", "brand", 44, 260)],
        ["Log loss punishes confident mistakes much harder. Check calibration too: among cases scored near point seven, about seventy percent should be positive.", [stat("br", 300, 240, fixed(brier, 4), "Brier score", "brand", 44, 260), stat("ll", 660, 240, fixed(logLoss, 4), "log loss", "violet", 44, 260), note("Choose the threshold from what each kind of error costs", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A classifier that outputs scores", "Errors of one kind cost more than the other", "Rare positives, where accuracy misleads"],
    use: "Precision, recall, AUC and calibration",
    how: ["Pick the threshold from error costs", "Precision = TP / flagged, recall = TP / positives", "AUC for ranking; PR AUC for rare positives", "Brier or log loss for probability quality"],
  },
  check: {
    q: "Missing a fraud case costs 50 times more than a false alarm. Which way should the threshold move?",
    options: ["Up, to raise precision", "Down, to raise recall", "It does not matter"],
    answer: 1,
    why: "When misses are expensive, flag more cases. A lower threshold raises recall at the cost of precision.",
  },
  keep: ["Precision: flagged and right. Recall: found of all positives", "AUC measures ranking", "Brier and log loss check the probabilities"],
};

/* ---------- Cross-validation ---------- */

const lambdas = [0, 0.0001, 0.001, 0.01, 0.1, 1];
const cvError = (lam: number) =>
  mean(
    range(0, 4).map((f) => {
      const tr = range(0, 11).filter((i) => i % 5 !== f);
      const va = range(0, 11).filter((i) => i % 5 === f);
      const c = polyFit(tr.map((i) => xTrain[i]!), tr.map((i) => yTrain[i]!), 9, lam);
      return polyMse(c, va.map((i) => xTrain[i]!), va.map((i) => yTrain[i]!));
    }),
  );
const cvScores = lambdas.map(cvError);
const foldTone: readonly Tone[] = ["brand", "accent", "violet", "sky", "good"];
const crossValidation: Film = {
  slug: "cross-validation-tuning",
  hook: "One lucky split can make a bad setting look good. How do you choose fairly?",
  map: [
    ["Five stacks of flash cards", "Five folds", "Layers"],
    ["Quizzing on the stack you skipped", "The validation fold", "ClipboardCheck"],
    ["Averaging the quiz scores", "Mean CV error", "Sigma"],
  ],
  scenes: [
    scene("Five folds, five turns", () => {
      const c = cells("cv", range(1, 12).map(String), { y: 200, cell: 58, gap: 10, size: 20 });
      const colored = Object.fromEntries(range(0, 11).map((i) => [i, foldTone[i % 5]!]));
      const legend = range(0, 4).map((f) => chip(`lf${f}`, 240 + f * 120, 330, `fold ${f + 1}`, { c: foldTone[f]!, size: 15 }));
      const turn = (f: number): Draw => [c.draw({ hot: Object.fromEntries(range(0, 11).map((i) => [i, (i % 5 === f ? "accent" : "brand") as Tone])) }), text("turn", 480, 330, `turn ${f + 1}: train on four folds, validate on fold ${f + 1}`, { size: 18, wt: 700, a: "m", c: "accent" })];
      return [
        ["Twelve training points, dealt into five folds. Point i goes to fold i mod five, so every fold spreads across the range.", [c.draw({ hot: colored }), legend]],
        ["Each fold takes one turn as the validation set. Train on the other four folds, then score the held-out one.", steps(...range(0, 4).map(turn))],
        ["Average the five scores. Every point was used for validation exactly once, so the estimate is steadier than any single split.", [c.draw({ hot: colored }), legend, note("CV error = mean of the five fold errors", "brand")]],
      ];
    }),
    scene("Tune lambda by its CV score", () => {
      const p = plot({ id: "lam", x: 150, y: 150, w: 600, h: 250, xd: [-0.4, 5.4], yd: [-1.3, 1.7], xl: "ridge penalty lambda", yl: "5-fold CV error (log scale)" });
      const pts = cvScores.map((v, i) => [i, Math.log10(v)] as const);
      const best = cvScores.indexOf(Math.min(...cvScores));
      const axes = p.axes({ xt: lambdas.map((l, i) => [i, String(l)] as const), yt: [[-1, "0.1"], [0, "1"], [1, "10"]] });
      const testErr = polyMse(polyFit(xTrain, yTrain, 9, lambdas[best]!), xTest, yTest);
      return [
        ["Tune the ridge penalty for the degree nine fit. With no penalty at all, the cross-validated error is twenty-seven: wild overfitting.", [axes, p.dot("p0", 0, pts[0]![1], { c: "bad", r: 8, label: fixed(cvScores[0]!, 1), dx: 30, dy: 0 })]],
        ["Try six values. Lambda of one in a thousand has the lowest average error, about point one. Bigger penalties start to underfit a little.", [axes, p.series("cv", pts, { c: "brand", dots: true }), p.dot("best", best, pts[best]![1], { c: "good", r: 9, label: fixed(cvScores[best]!, 3), dx: -48, dy: 0 })]],
        ["Refit with that lambda on all twelve training points. Then score the sealed test set, once: point zero eight.", [axes, p.series("cv", pts, { c: "brand", dots: true }), p.dot("best", best, pts[best]![1], { c: "good", r: 9, label: fixed(cvScores[best]!, 3), dx: -48, dy: 0 }), stat("test", 820, 300, fixed(testErr, 3), "test error, once", "good", 30, 160)]],
      ];
    }),
    scene("Keep the test set sealed", () => {
      const parts: Draw = [
        box("all", 330, 130, 300, 54, "all labeled data", { c: "ink", size: 18 }),
        arrow("a1", 420, 186, 300, 238, { c: "muted" }),
        arrow("a2", 540, 186, 660, 238, { c: "muted" }),
        box("trn", 120, 240, 360, 70, "training rows: 5-fold CV inside", { c: "brand", size: 17, sub: "pick lambda, then refit on all of them" }),
        box("tst", 560, 240, 260, 70, "test rows, sealed", { c: "accent", size: 17, icon: "Lock", sub: "scored exactly once" }),
      ];
      return [
        ["The test rows stay sealed while you tune. Cross-validation happens inside the training rows only.", parts],
        ["Need an honest estimate of the whole tuning process? Wrap it in an outer loop: nested cross-validation. For time series, always validate on later data.", [parts, note("Group folds for repeated people; time-ordered folds for time series", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Choosing hyperparameters or comparing models", "Small datasets where one split is noisy", "Grouped or time-ordered rows"],
    use: "K-fold cross-validation with a sealed test set",
    how: ["Split off the test set first", "For each setting, fit on k − 1 folds and score the k-th", "Pick the lowest mean CV error; refit on all training rows", "Score the test set exactly once"],
  },
  check: {
    q: "You try 200 settings and report the best CV score as the expected accuracy. What is the problem?",
    options: ["Nothing", "The best of many noisy scores is optimistic; use a held-out test set or nested CV", "200 settings are too few"],
    answer: 1,
    why: "Picking the maximum of many estimates biases it upward. Measure final performance on data the search never saw.",
  },
  keep: ["Every row validates exactly once", "Choose hyperparameters by mean CV error", "Touch the test set once, at the end"],
};

/* ---------- Trees and boosting ---------- */

const gx = [1, 2, 3, 4, 5, 6, 7, 8];
const gl = [0, 0, 0, 0, 1, 0, 1, 1];
const gini = (ys: readonly number[]) => (ys.length ? 1 - mean(ys) ** 2 - (1 - mean(ys)) ** 2 : 0);
const splits = range(1, 7).map((k) => {
  const left = gl.slice(0, k);
  const right = gl.slice(k);
  return { t: k + 0.5, g: (left.length * gini(left) + right.length * gini(right)) / gl.length };
});
const by = [1, 1.2, 1.1, 3, 3.2, 2.9, 5.1, 5];
const rounds: number[][] = (() => {
  let pred = by.map(() => mean(by));
  const out = [pred];
  for (let r = 0; r < 3; r++) {
    const res = by.map((y, i) => y - pred[i]!);
    let best = { sse: Infinity, t: 0, lv: 0, rv: 0 };
    for (let k = 1; k < gx.length; k++) {
      const t = (gx[k - 1]! + gx[k]!) / 2;
      const left = res.filter((_, i) => gx[i]! <= t);
      const right = res.filter((_, i) => gx[i]! > t);
      const lv = mean(left);
      const rv = mean(right);
      const sse = left.reduce((s, v) => s + (v - lv) ** 2, 0) + right.reduce((s, v) => s + (v - rv) ** 2, 0);
      if (sse < best.sse) best = { sse, t, lv, rv };
    }
    pred = pred.map((p, i) => p + 0.5 * (gx[i]! <= best.t ? best.lv : best.rv));
    out.push(pred);
  }
  return out;
})();
const boosting: Film = {
  slug: "trees-boosting",
  hook: "Why do a hundred weak little trees beat one big clever one?",
  map: [
    ["Twenty questions", "Splits that purify groups", "GitBranch"],
    ["A team of beginners", "Many small trees", "Users"],
    ["Each fixes the last one's mistakes", "Fitting the residuals", "Wrench"],
  ],
  scenes: [
    scene("Twenty questions", () => {
      const c = cells("g", gl.map(String), { y: 140, cell: 70, gap: 10, size: 24, index: true, base: 1 });
      const tones = Object.fromEntries(gl.map((v, i) => [i, (v ? "accent" : "brand") as Tone]));
      const b = bars("gb", { x: 150, y: 310, w: 660, h: 120, max: 0.45, labels: splits.map((s) => `x ≤ ${s.t}`), fmt: (v) => v.toFixed(3), title: "weighted Gini after the split" });
      const cut = (k: number) => line("cut", [(c.right(k) + c.left(k + 1)) / 2, 124, (c.right(k) + c.left(k + 1)) / 2, 226], { c: "bad", sw: 3, dash: true });
      const frame = (k: number): Draw => [c.draw({ hot: tones }), cut(k), b.draw(splits.map((s, i) => (i <= k ? s.g : null)), { c: "muted", hot: { [k]: "accent" } })];
      return [
        ["Eight examples along one feature: five of class zero and three of class one. All mixed together, the Gini impurity is point four seven.", [c.draw({ hot: tones }), chip("root", 480, 262, "root Gini 0.469", { c: "ink", size: 16 })]],
        ["A tree tries every split point and scores how pure the two sides become, weighted by their sizes.", steps(...range(0, 6).map(frame))],
        ["The best split is x at most four and a half. The left side is pure, four zeros, and the weighted impurity drops to point one nine.", [c.draw({ hot: { ...tones, 0: "good", 1: "good", 2: "good", 3: "good" } }), cut(3), b.draw(splits.map((s) => s.g), { c: "muted", hot: { 3: "good" } })]],
      ];
    }),
    scene("Boosting fixes what is still wrong", () => {
      const p = plot({ id: "bo", x: 140, y: 150, w: 600, h: 250, xd: [0.5, 8.5], yd: [0, 6], xl: "x", yl: "target" });
      const view = (r: number): Draw => {
        const pred = rounds[r]!;
        const mse = mean(by.map((y, i) => (y - pred[i]!) ** 2));
        return [
          p.axes({ xt: gx, yt: [0, 2, 4, 6] }),
          gx.map((x, i) => line(`res${i}`, [p.px(x), p.py(by[i]!), p.px(x), p.py(pred[i]!)], { c: "bad", sw: 2, dash: true })),
          p.series("pred", gx.flatMap((x, i) => [[x - 0.5, pred[i]!], [x + 0.5, pred[i]!]] as const), { c: "accent", sw: 3 }),
          gx.map((x, i) => p.dot(`pt${i}`, x, by[i]!, { c: "ink", r: 7 })),
          text("rd", 770, 190, r === 0 ? "start: the mean" : `after round ${r}`, { size: 17, wt: 700, c: "accent" }),
          text("ms", 770, 222, `MSE ${fixed(mse, 4)}`, { size: 16, mono: true, c: "muted" }),
        ];
      };
      return [
        ["Now a regression target. Start by predicting the mean for every example. The training error is two point three eight.", view(0)],
        ["The dashed red gaps are the residuals, what the model still gets wrong. Fit a one-split tree to them, and add half of its correction. Error falls to one point zero six.", view(1)],
        ["Repeat with a new stump on the new residuals, again at half strength. Error falls to point three two, then to point one three.", steps(view(2), view(3))],
        ["Each tree is weak alone. Many small corrections, a learning rate, and early stopping on validation data make the default strong model for tables.", [view(3), note("F(m) = F(m − 1) + learning rate × tree fit to the residuals", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Tabular data with mixed feature types", "Non-linear effects and interactions", "A strong baseline is needed fast"],
    use: "Gradient-boosted trees",
    how: ["Start from a constant prediction", "Fit a small tree to the residuals (gradients)", "Add it, scaled by a learning rate", "Stop when validation error stops falling"],
  },
  check: {
    q: "Training error keeps falling with more boosting rounds, but validation error has risen for 50 rounds. What should you do?",
    options: ["Add more rounds", "Stop at the round with the lowest validation error", "Raise the learning rate"],
    answer: 1,
    why: "Boosting can overfit. Early stopping keeps the round count where validation error is lowest.",
  },
  keep: ["Trees split to make groups purer", "Boosting adds small trees fitted to residuals", "A learning rate and early stopping control overfitting"],
};

export const mlA: Film[] = [leakage, features, regression, biasVariance, metrics, crossValidation, boosting];
