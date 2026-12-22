/** Storyboards: imbalance, fairness, clustering, kNN and Naive Bayes, networks, anomalies and recommenders. */
import { bars, cards, chip, circle, crowd, fixed, graph, line, matrix, note, plot, range, rect, scene, stat, table, text } from "@/lib/watch/kit";
import { lehmer, mean } from "@/lib/watch/math";
import type { Draw, Film, Tone } from "@/lib/watch/types";

/* ---------- Imbalanced classes ---------- */

const rng99 = lehmer(99);
const fraudLabels = range(0, 999).map((i) => (i % 50 === 0 ? 1 : 0));
const fraudScores = fraudLabels.map((y) => (y ? 0.3 + 0.7 * rng99() : 0.65 * rng99()));
const countAt = (t: number) => {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  fraudLabels.forEach((y, i) => {
    const flag = fraudScores[i]! >= t;
    if (flag && y) tp++;
    else if (flag) fp++;
    else if (y) fn++;
  });
  return { tp, fp, fn };
};
const costCurve = range(1, 19).map((k) => {
  const c = countAt(k / 20);
  return [k / 20, 50 * c.fn + c.fp] as const;
});
const imbalanced: Film = {
  slug: "imbalanced-data",
  hook: "A fraud model is 98 percent accurate and has never caught a single fraud. How?",
  map: [
    ["An alarm that never rings", "Always predicting the majority", "EyeOff"],
    ["Ringing for burnt toast", "False alarms", "Flame"],
    ["How bad is a missed fire?", "A cost-weighted threshold", "Scale"],
  ],
  scenes: [
    scene("The accuracy trap", () => {
      const people = crowd("cr", 100, { y: 150, cols: 20, gap: 24, r: 8 });
      const fraud = (i: number) => i === 0 || i === 50;
      const dots = people.draw({ tone: (i) => (fraud(i) ? "bad" : "muted"), r: 7 });
      return [
        ["One thousand transactions, and only twenty are fraud. That is two in every hundred, shown here in red.", dots],
        ["A model that always answers 'not fraud' is right ninety-eight percent of the time. But its recall, the share of fraud it catches, is zero.", [dots, stat("acc", 300, 330, "98.0%", "accuracy", "good", 38, 220), stat("rec", 640, 330, "0.0%", "recall: fraud caught", "bad", 38, 240)]],
        ["With rare positives, accuracy hides the failure. Judge the model by precision, recall and the precision-recall curve instead.", [dots, stat("acc", 300, 330, "98.0%", "accuracy", "muted", 38, 220), stat("rec", 640, 330, "0.0%", "recall: fraud caught", "bad", 38, 240), note("Rare positives: look at precision and recall, not accuracy", "accent")]],
      ];
    }),
    scene("Every threshold trades misses for false alarms", () => {
      const rows = [0.5, 0.4, 0.3].map((t) => {
        const c = countAt(t);
        return [t.toFixed(2), c.tp, c.fp, c.fn, fixed(c.tp / (c.tp + c.fp), 3), fixed(c.tp / (c.tp + c.fn), 3)];
      });
      const t = table("th", ["threshold", "caught", "false alarms", "missed", "precision", "recall"], rows, { x: 100, y: 170, w: [120, 110, 150, 110, 120, 110], rh: 52, size: 18 });
      return [
        ["A real model gives every case a score. At a threshold of one half, it catches twelve of the twenty frauds, with two hundred nineteen false alarms.", t.draw({ rows: [0], hot: { 0: "brand" } })],
        ["Lower it to point four, and it catches seventeen. At point three, it catches all twenty, but false alarms climb to five hundred twenty-seven.", t.draw({ hot: { 1: "accent", 2: "brand" } })],
        ["Precision stays tiny at every threshold, because real fraud is so rare. Which row is best? That depends on what each mistake costs.", [t.draw({ cols: { 4: "bad", 5: "good" } }), note("The threshold is a business decision, not a model property", "accent")]],
      ];
    }),
    scene("Price the mistakes", () => {
      const p = plot({ id: "co", x: 150, y: 150, w: 660, h: 250, xd: [0, 1], yd: [400, 950], xl: "threshold", yl: "total cost" });
      const best = costCurve.reduce((a, b) => (b[1] < a[1] ? b : a));
      const axes = p.axes({ xt: [0, 0.2, 0.4, 0.6, 0.8, 1], yt: [400, 600, 800] });
      return [
        ["Now price the mistakes. A missed fraud costs fifty, a false alarm costs one. Total cost is fifty times the misses, plus the false alarms.", [axes, p.series("c", costCurve, { c: "brand", dots: true })]],
        ["Scan the thresholds. The cheapest is point four: three misses and three hundred fifty-seven false alarms, for a cost of five hundred seven.", [axes, p.series("c", costCurve, { c: "brand", dots: true }), p.dot("best", best[0], best[1], { c: "good", r: 9, label: `${best[0].toFixed(2)}: cost ${best[1]}`, dy: 26 })]],
        ["If misses were cheaper, the best threshold would move up. Class weights and resampling are other levers, but the cost question comes first.", [axes, p.series("c", costCurve, { c: "brand", dots: true }), p.dot("best", best[0], best[1], { c: "good", r: 9, label: `${best[0].toFixed(2)}: cost ${best[1]}`, dy: 26 }), note("Pick the threshold with the lowest expected cost", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Positives under a few percent: fraud, churn, disease", "High accuracy but few positives caught", "Misses and false alarms with very different costs"],
    use: "Precision-recall metrics and a cost-based threshold",
    how: ["Report precision, recall and PR AUC", "Price each kind of mistake", "Scan thresholds for the lowest expected cost", "Then consider class weights or resampling"],
  },
  check: {
    q: "Only 1% of cases are positive. A model reaches 99% accuracy. What should you check first?",
    options: ["Nothing; 99% is excellent", "Its recall: it may never predict the positive class", "Its training time"],
    answer: 1,
    why: "Always predicting the majority gives 99% accuracy here. Recall and precision show whether any positives are found.",
  },
  keep: ["Accuracy misleads when positives are rare", "Every threshold trades misses for false alarms", "Choose the threshold from the costs"],
};

/* ---------- Fairness audits ---------- */

const groupScores = { A: [0.9, 0.8, 0.75, 0.7, 0.6, 0.55, 0.4, 0.3, 0.2, 0.1], B: [0.85, 0.65, 0.45, 0.42, 0.4, 0.35, 0.3, 0.25, 0.2, 0.1] };
const qualified = { A: [1, 1, 1, 0, 1, 0, 1, 0, 0, 0], B: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0] };
const fairness: Film = {
  slug: "fairness-audits",
  hook: "The same test picks 60 percent of one group and 20 percent of another. Is that fair?",
  map: [
    ["The speed test for the team", "A screening rule", "Timer"],
    ["Picking 60% of one group, 20% of another", "Selection rates", "Users"],
    ["Different kinds of mistakes", "Error rates by group", "Scale"],
  ],
  scenes: [
    scene("Selection rates and the four-fifths rule", () => {
      const row = (g: "A" | "B", y: number, showQual: boolean): Draw => [
        text(`g${g}`, 150, y, `group ${g}`, { size: 17, wt: 700, a: "e" }),
        groupScores[g].map((s, i) => {
          const sel = s >= 0.5;
          const q = qualified[g][i] === 1;
          return [
            circle(`${g}${i}`, 200 + i * 62, y, 20, { c: showQual ? (q ? "good" : "muted") : sel ? "brand" : "muted", look: sel ? "solid" : "line", sw: 2.5 }),
            text(`${g}s${i}`, 200 + i * 62, y + 36, s.toFixed(2), { size: 13, a: "m", c: "muted", mono: true }),
          ];
        }),
      ];
      const both = (q = false) => [row("A", 190, q), row("B", 320, q)];
      return [
        ["Ten applicants from each of two groups, sorted by score. The rule selects everyone scoring at least one half. Filled circles are selected.", both()],
        ["Group A: six of ten selected, sixty percent. Group B: two of ten, twenty percent.", [both(), text("ra", 840, 190, "60%", { size: 24, wt: 700, c: "brand" }), text("rb", 840, 320, "20%", { size: 24, wt: 700, c: "brand" })]],
        ["The adverse impact ratio divides the lower rate by the higher: twenty over sixty, point three three. That is far below the four-fifths guideline of point eight.", [both(), text("ra", 840, 190, "60%", { size: 24, wt: 700, c: "brand" }), text("rb", 840, 320, "20%", { size: 24, wt: 700, c: "bad" }), note("Adverse impact ratio = 0.20 / 0.60 = 0.33, below 0.8", "bad")]],
      ];
    }),
    scene("Look at the errors, not only the rates", () => {
      const t = table("er", ["group", "base rate", "true positive rate", "false positive rate", "precision"], [["A", "0.50", "0.80", "0.40", "0.67"], ["B", "0.40", "0.50", "0.00", "1.00"]], { x: 100, y: 190, w: [100, 130, 190, 190, 140], rh: 56, size: 19 });
      return [
        ["Now add the outcome: who was actually qualified. Among qualified applicants, A is selected eighty percent of the time, and B only fifty. B's qualified people are missed more often.", t.draw({ hideCols: [3, 4], cols: { 2: "accent" } })],
        ["Among unqualified applicants, A is selected forty percent of the time, and B never. Precision is point six seven for A and one for B. One threshold, two different error profiles.", t.draw({ cols: { 2: "accent", 3: "accent", 4: "brand" } })],
      ];
    }),
    scene("You cannot equalize everything", () => {
      const c = cards(
        "fx",
        [
          { t: "Selection-rate parity", s: "equal shares selected (adverse impact)", icon: "Users" },
          { t: "Equalized odds", s: "equal true and false positive rates", icon: "Scale" },
          { t: "Calibration within groups", s: "a score means the same risk in every group", icon: "Ruler" },
        ],
        { x: 70, y: 150, w: 820, h: 170, size: 18, subSize: 15 },
      );
      return [
        ["When base rates differ, here point five against point four, no threshold can equalize selection rates, error rates and precision all at once.", c.draw()],
        ["So choosing which errors matter most is a policy decision about harms. Write it down, check whether the labels carry past bias, apply lawful fixes, and keep monitoring.", [c.draw(), note("Audit the decision and its harms, not just the score", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A model or rule that screens people", "Groups with different selection or error rates", "Labels that may reflect past decisions"],
    use: "A fairness audit of the real decision",
    how: ["Name the decision and the harm of each error", "Compute selection rate, TPR, FPR and PPV per group", "Compare the adverse impact ratio with 0.8", "Choose criteria knowingly; document and monitor"],
  },
  check: {
    q: "Two groups have different base rates. Can one threshold give them equal selection rates and equal error rates?",
    options: ["Yes, always", "Generally no: these criteria conflict when base rates differ", "Only for large samples"],
    answer: 1,
    why: "With different base rates, selection-rate parity, equalized odds and calibration cannot all hold at once. Pick the criterion that matches the harm.",
  },
  keep: ["Selection rates: adverse impact ratio vs 0.8", "Error rates can differ even at one threshold", "Fairness criteria conflict; choose by harm"],
};

/* ---------- Clustering and PCA ---------- */

const pts9: readonly (readonly [number, number])[] = [[1, 1], [1.5, 2], [2, 1.2], [8, 8], [8.5, 9], [9, 8.2], [1, 8], [1.5, 9], [2, 8.5]];
const clusterTone: readonly Tone[] = ["brand", "accent", "good"];
const kmeans = (() => {
  let centers = [pts9[0]!, pts9[3]!, pts9[6]!];
  const history: { centers: (readonly [number, number])[]; labels: number[] }[] = [];
  for (let it = 0; it < 5; it++) {
    const labels = pts9.map(([x, y]) => {
      const d = centers.map(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2);
      return d.indexOf(Math.min(...d));
    });
    history.push({ centers, labels });
    const next = centers.map((c, k) => {
      const mine = pts9.filter((_, i) => labels[i] === k);
      return mine.length ? ([mean(mine.map((p) => p[0])), mean(mine.map((p) => p[1]))] as const) : c;
    });
    if (next.every((c, k) => c[0] === centers[k]![0] && c[1] === centers[k]![1])) break;
    centers = next;
  }
  return history;
})();
const pca = (() => {
  const mx = mean(pts9.map((p) => p[0]));
  const my = mean(pts9.map((p) => p[1]));
  const a = pts9.reduce((s, p) => s + (p[0] - mx) ** 2, 0) / 8;
  const d = pts9.reduce((s, p) => s + (p[1] - my) ** 2, 0) / 8;
  const b = pts9.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / 8;
  const mid = (a + d) / 2;
  const rad = Math.sqrt(((a - d) / 2) ** 2 + b * b);
  const l1 = mid + rad;
  const l2 = mid - rad;
  const angle = Math.atan2(l1 - a, b);
  return { mx, my, l1, l2, angle };
})();
const clustering: Film = {
  slug: "clustering-pca",
  hook: "No labels at all. How can a computer still find the groups, or the one direction that matters most?",
  map: [
    ["Ice cream stands on a beach", "Cluster centers", "Store"],
    ["Walking to the nearest stand", "Assignment step", "Footprints"],
    ["Stands move to their customers", "Update step", "ArrowRight"],
  ],
  scenes: [
    scene("Stands on a beach", () => {
      const p = plot({ id: "km", x: 220, y: 120, w: 330, h: 330, xd: [0, 10], yd: [0, 10] });
      const view = (k: number, colored: boolean, moved: boolean): Draw => {
        const h = kmeans[Math.min(k, kmeans.length - 1)]!;
        const centers = moved ? kmeans[Math.min(k + 1, kmeans.length - 1)]!.centers : h.centers;
        return [
          p.axes({ xt: [0, 5, 10], yt: [0, 5, 10] }),
          pts9.map(([x, y], i) => p.dot(`p${i}`, x, y, { c: colored ? clusterTone[h.labels[i]!]! : "ink", r: 7 })),
          centers.map(([x, y], c) => circle(`c${c}`, p.px(x), p.py(y), 16, { c: clusterTone[c]!, look: "line", sw: 3 })),
          centers.map(([x, y], c) => text(`ct${c}`, 600, 190 + c * 44, `center ${c + 1}: (${x.toFixed(2)}, ${y.toFixed(2)})`, { size: 17, wt: 600, c: clusterTone[c]!, mono: true })),
        ];
      };
      return [
        ["Nine points and no labels. Start three centers on three of the points, one in each region of the plot.", view(0, false, false)],
        ["Each point joins its nearest center. That is the assignment step.", view(0, true, false)],
        ["Each center then moves to the mean of its points. That always lowers the total squared distance.", view(0, true, true)],
        ["Assign again. Nobody switches, so the centers stop moving. Lloyd's algorithm has converged, here after two rounds.", [view(1, true, false), note("Production: k-means++ starts and several restarts", "brand")]],
      ];
    }),
    scene("The direction of most spread", () => {
      const p = plot({ id: "pc", x: 220, y: 120, w: 330, h: 330, xd: [0, 10], yd: [0, 10] });
      const axis = (key: string, ang: number, len: number, c: Tone): Draw => {
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len;
        return line(key, [p.px(pca.mx - dx), p.py(pca.my - dy), p.px(pca.mx + dx), p.py(pca.my + dy)], { c, sw: 4 });
      };
      const base = [p.axes({ xt: [0, 5, 10], yt: [0, 5, 10] }), pts9.map(([x, y], i) => p.dot(`p${i}`, x, y, { c: "ink", r: 7 }))];
      const share = pca.l1 / (pca.l1 + pca.l2);
      return [
        ["Now forget the clusters and ask a different question. Along which direction do these points spread the most?", base],
        ["That direction is the first principal component. It carries eighteen point six of the total variance of twenty-five point one: seventy-four percent.", [base, axis("pc1", pca.angle, Math.sqrt(pca.l1) * 1.3, "brand"), stat("v1", 760, 200, `${fixed(share * 100, 1)}%`, `PC1 variance ${fixed(pca.l1, 2)}`, "brand", 34, 260)]],
        ["The second component sits at a right angle and carries the other twenty-six percent. Keep one dimension, and you keep three quarters of the spread.", [base, axis("pc1", pca.angle, Math.sqrt(pca.l1) * 1.3, "brand"), axis("pc2", pca.angle + Math.PI / 2, Math.sqrt(pca.l2) * 1.3, "accent"), stat("v1", 760, 200, `${fixed(share * 100, 1)}%`, `PC1 variance ${fixed(pca.l1, 2)}`, "brand", 34, 260), stat("v2", 760, 320, `${fixed((1 - share) * 100, 1)}%`, `PC2 variance ${fixed(pca.l2, 2)}`, "accent", 34, 260)]],
      ];
    }),
    scene("Maps that keep neighbors", () => {
      const c = cards(
        "dr",
        [
          { t: "PCA", s: "linear; keeps the global spread; fast and repeatable", icon: "ArrowUpDown" },
          { t: "t-SNE", s: "keeps local neighbors; distances between clusters mean little", icon: "Network" },
          { t: "UMAP", s: "keeps neighbors, scales well, keeps some global shape", icon: "Map" },
        ],
        { x: 70, y: 150, w: 820, h: 170, size: 19, subSize: 15 },
      );
      return [
        ["PCA is a straight projection. t-SNE and UMAP bend space to keep each point near its neighbors, which makes clusters pop out in pictures.", c.draw()],
        ["Read their pictures carefully: cluster sizes and the gaps between clusters can mislead. Use PCA to compress, and the others to explore.", [c.draw(), note("Explore with t-SNE or UMAP; do not measure distances on them", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Unlabeled data and a need for groups", "Many correlated features", "A 2-D picture of high-dimensional data"],
    use: "k-means, PCA, or a neighbor embedding",
    how: ["Scale features first", "k-means: assign to nearest, move to mean, repeat", "PCA: eigenvectors of the covariance matrix", "Check stability across seeds and values of k"],
  },
  check: {
    q: "k-means gives a different answer each time you run it. Why?",
    options: ["The algorithm is broken", "It finds a local optimum that depends on the starting centers", "The data changes between runs"],
    answer: 1,
    why: "Lloyd's algorithm only reaches a local optimum. Use k-means++ starts and several restarts, and keep the best objective.",
  },
  keep: ["k-means: assign, move to the mean, repeat", "PCA: directions of greatest variance", "Embeddings are for exploring, not measuring"],
};

/* ---------- kNN and Naive Bayes ---------- */

const knnPts: readonly (readonly [number, number, "A" | "B"])[] = [[1, 1, "A"], [1.5, 2, "A"], [2, 1.2, "A"], [2.6, 2.4, "A"], [5, 5.5, "B"], [6, 5, "B"], [5.5, 6.5, "B"], [3.2, 3, "B"]];
const nearest = (qx: number, qy: number) => knnPts.map((p, i) => ({ i, d: Math.hypot(p[0] - qx, p[1] - qy), c: p[2] })).sort((a, b) => a.d - b.d);
const knnBayes: Film = {
  slug: "knn-naive-bayes",
  hook: "Two simple classifiers: ask your neighbors, or count the clues. When does each one win?",
  map: [
    ["Asking the kids sitting nearest you", "k-nearest neighbors", "Users"],
    ["Clues in a detective's notebook", "Word likelihoods", "NotebookPen"],
    ["Every clue nudges the guess", "Bayes' rule", "Scale"],
  ],
  scenes: [
    scene("Ask the nearest neighbors", () => {
      const p = plot({ id: "kn", x: 200, y: 120, w: 330, h: 330, xd: [0, 7], yd: [0, 7] });
      const near = nearest(3, 3);
      const view = (k: number | null): Draw => {
        const r = k === null ? 0 : near[k - 1]!.d;
        const votes = k === null ? null : near.slice(0, k).reduce((v, n) => ({ ...v, [n.c]: (v[n.c] ?? 0) + 1 }), {} as Record<string, number>);
        return [
          p.axes({ xt: [0, 2, 4, 6], yt: [0, 2, 4, 6] }),
          k === null ? null : circle("rad", p.px(3), p.py(3), (r * 330) / 7 + 10, { c: "accent", look: "dash", sw: 2 }),
          knnPts.map(([x, y, c], i) => p.dot(`k${i}`, x, y, { c: c === "A" ? "brand" : "good", r: 9 })),
          p.dot("q", 3, 3, { c: "accent", r: 9 }),
          text("la", 600, 170, "class A", { size: 17, wt: 700, c: "brand" }),
          text("lb", 600, 204, "class B", { size: 17, wt: 700, c: "good" }),
          text("lq", 600, 238, "new point (3, 3)", { size: 17, wt: 700, c: "accent" }),
          votes ? text("vt", 600, 300, `k = ${k}: A ${votes.A ?? 0}, B ${votes.B ?? 0}`, { size: 20, wt: 700, mono: true }) : null,
          votes ? text("pr", 600, 336, `prediction: ${(votes.A ?? 0) > (votes.B ?? 0) ? "A" : "B"}`, { size: 20, wt: 700, c: (votes.A ?? 0) > (votes.B ?? 0) ? "brand" : "good" }) : null,
        ];
      };
      return [
        ["Eight labeled points. Class A sits in the lower left and class B in the upper right, with one noisy B close to the A group.", view(null)],
        ["A new point arrives at three, three. With k equal to one, its single nearest neighbor is the noisy B. Prediction: B.", view(1)],
        ["With k equal to three, two A points outvote it. A small k follows the noise; a larger k smooths the boundary.", view(3)],
        ["Distances only make sense when features share a scale, so standardize first. And kNN must search the stored points for every prediction.", [view(3), note("Scale features; choose k by cross-validation", "brand")]],
      ];
    }),
    scene("Naive Bayes counts the clues", () => {
      const docs = [["win money now", "spam"], ["free money offer", "spam"], ["win a free prize", "spam"], ["meeting at noon", "ham"], ["lunch money tomorrow", "ham"], ["project meeting notes", "ham"], ["see you at lunch", "ham"]];
      const t = table("docs", ["training message", "class"], docs, { x: 90, y: 150, w: [260, 90], rh: 38, size: 17 });
      const posts = [["free money", 0.808], ["lunch meeting at noon", 0.021], ["win lunch", 0.483], ["free prize meeting", 0.675], ["hello world", 0.429]] as const;
      const b = bars("post", { x: 500, y: 150, w: 400, h: 260, max: 1, labels: posts.map((p) => p[0]), horizontal: true, labelW: 180, fmt: (v) => v.toFixed(3) });
      return [
        ["A spam filter learned from seven messages: three spam, four not. Before reading a word, the chance of spam is three in seven, point four three.", t.draw({ cols: { 1: "brand" } })],
        ["Count each word per class, and add one to every count so no word ever has zero chance. 'Free' appears twice in spam and never in normal mail.", [t.draw({ hot: { 1: "accent", 2: "accent" } }), chip("fr", 690, 220, "P(free | spam) = 3 / 26", { c: "accent", size: 16 }), chip("fh", 690, 270, "P(free | ham) = 1 / 29", { c: "brand", size: 16 })]],
        ["Multiply the prior by each word's chance under each class, then normalize. 'Free money' comes out eighty-one percent spam; 'lunch meeting at noon', two percent.", [t.draw(), b.draw(posts.map((p) => p[1]), { show: 2, hot: { 0: "bad", 1: "good" } })]],
        ["Unknown words are ignored, so 'hello world' falls back to the prior of point four three. Naive Bayes is fast and strong on text, even though words are not really independent.", [t.draw(), b.draw(posts.map((p) => p[1]), { hot: { 0: "bad", 1: "good", 4: "muted" }, c: "accent" })]],
      ];
    }),
  ],
  spot: {
    see: ["A quick, explainable baseline is needed", "Small data with a meaningful distance", "Short texts such as messages or tickets"],
    use: "kNN or Naive Bayes",
    how: ["kNN: scale features, pick k by CV, vote", "Naive Bayes: smoothed word counts per class", "Add log probabilities; normalize with softmax", "Compare against logistic regression"],
  },
  check: {
    q: "kNN with k = 1 is perfect on training data but poor on new data. Why?",
    options: ["Each training point is its own nearest neighbor, so it memorizes noise", "k = 1 is too smooth", "kNN cannot classify new points"],
    answer: 0,
    why: "With k = 1, every training point predicts itself. Larger k averages over neighbors and smooths away noise.",
  },
  keep: ["kNN: the k closest points vote", "Naive Bayes: prior times word likelihoods", "Smoothing stops zero counts from vetoing a class"],
};

/* ---------- Networks ---------- */

const netEdges: readonly (readonly [string, string])[] = [["Ana", "Ben"], ["Ana", "Cleo"], ["Ben", "Cleo"], ["Ben", "Dev"], ["Cleo", "Dev"], ["Dev", "Eli"], ["Kai", "Ana"], ["Kai", "Ben"], ["Eli", "Fay"], ["Fay", "Gus"], ["Fay", "Hana"], ["Gus", "Hana"], ["Gus", "Ivan"], ["Hana", "Ivan"], ["Ivan", "Jo"]];
const north = ["Ana", "Ben", "Cleo", "Dev", "Eli", "Kai"];
const netPos: Record<string, readonly [number, number]> = { Kai: [100, 240], Ana: [200, 160], Ben: [200, 320], Cleo: [310, 240], Dev: [410, 320], Eli: [500, 240], Fay: [600, 240], Gus: [700, 160], Hana: [700, 320], Ivan: [800, 240], Jo: [870, 340] };
const network: Film = {
  slug: "network-analysis",
  hook: "Who is the most important person in a network? The one with the most friends is often the wrong answer.",
  map: [
    ["Friends in your own class", "Ties within a group", "Users"],
    ["The one friend in the other class", "A broker", "Link"],
    ["Messages must pass through them", "Betweenness centrality", "Route"],
  ],
  scenes: [
    scene("Who connects whom", () => {
      const nodes = Object.fromEntries(Object.entries(netPos).map(([k, [x, y]]) => [k, { x, y, label: k, r: 30, tone: (north.includes(k) ? "brand" : "accent") as Tone }]));
      const g = graph("net", nodes, netEdges.map(([a, b]) => [a, b] as const), { round: true, r: 30, directed: false, size: 15 });
      const tones = Object.fromEntries(Object.keys(netPos).map((k) => [k, (north.includes(k) ? "brand" : "accent") as Tone]));
      return [
        ["Eleven colleagues and fifteen working ties. Six sit in the north team, in blue, and five in the south team. About a quarter of all possible ties exist.", g.draw({ hot: tones })],
        ["Degree counts direct ties. Ben has the most: four.", g.draw({ hot: { ...tones, Ben: "good" }, hotEdges: ["Ana>Ben", "Ben>Cleo", "Ben>Dev", "Kai>Ben"] })],
        ["Betweenness counts how many shortest paths run through a person. Eli has only two ties, but every path between the teams crosses Eli's tie to Fay. Eli scores highest.", g.draw({ hot: { ...tones, Eli: "bad" }, hotEdges: ["Dev>Eli", "Eli>Fay"] })],
        ["If Eli left, the two teams would have no tie at all. A broker is a single point of failure for information.", [g.draw({ hot: tones, hide: ["Eli"], hideEdges: ["Dev>Eli", "Eli>Fay"] }), note("Remove the broker, and the network splits in two", "bad")]],
      ];
    }),
    scene("Brokers and homophily", () => {
      const b = bars("bt", { x: 140, y: 170, w: 420, h: 240, max: 0.6, labels: ["Eli", "Dev", "Fay", "Ben"], fmt: (v) => v.toFixed(3), title: "normalized betweenness" });
      const vals = [0.556, 0.533, 0.533, 0.244];
      return [
        ["Normalized betweenness: Eli point five six, Dev and Fay point five three, and Ben only point two four, despite having the most ties.", b.draw(vals, { hot: { 0: "bad", 3: "good" }, c: "brand" })],
        ["Ninety-three percent of ties stay within a team, against forty-five percent if teams did not matter. Strong homophily: news crosses between the teams through one narrow bridge.", [b.draw(vals, { hot: { 0: "bad", 3: "good" }, c: "brand" }), stat("ho", 760, 250, "93% vs 45%", "ties within a team, observed vs random", "accent", 32, 280)]],
      ];
    }),
  ],
  spot: {
    see: ["Data about who works with, emails or advises whom", "'Who are the key connectors?'", "Teams or groups that rarely interact"],
    use: "Centrality and homophily measures",
    how: ["Define nodes and what counts as a tie", "Degree for activity, betweenness for brokerage", "Compare within-group ties with random mixing", "Use methods that respect dependence between ties"],
  },
  check: {
    q: "A person has few ties but very high betweenness. What does that suggest?",
    options: ["They are unimportant", "They bridge otherwise separate groups", "The data has an error"],
    answer: 1,
    why: "High betweenness with low degree marks a broker: many shortest paths between groups run through that person.",
  },
  keep: ["Degree counts ties; betweenness counts bridges", "Brokers can be single points of failure", "Homophily: ties cluster within groups"],
};

/* ---------- Anomalies and forecasting ---------- */

const series14 = [100, 102, 98, 101, 99, 103, 160, 100, 97, 102, 101, 99, 104, 100];
const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length / 2;
  return s.length % 2 ? s[Math.floor(m)]! : (s[m - 1]! + s[m]!) / 2;
};
const med14 = median(series14);
const mad14 = median(series14.map((x) => Math.abs(x - med14))) * 1.4826;
const mean14 = mean(series14);
const sd14 = Math.sqrt(series14.reduce((s, x) => s + (x - mean14) ** 2, 0) / (series14.length - 1));
const ses = (() => {
  let level = series14[0]!;
  const out: number[] = [];
  for (const x of series14.slice(1)) {
    out.push(level);
    level = 0.5 * x + 0.5 * level;
  }
  return [...out, level];
})();
const maeSes = mean(series14.slice(1).map((a, i) => Math.abs(a - ses[i]!)));
const maeNaive = mean(series14.slice(1).map((a, i) => Math.abs(a - series14[i]!)));
const anomaly: Film = {
  slug: "anomaly-forecasting",
  hook: "One day reads 160 when the usual is 100. Can the alarm still tell, if that day also skews the average?",
  map: [
    ["A thermostat's memory of usual", "A robust baseline", "Thermometer"],
    ["A wildly different reading", "An anomaly", "TriangleAlert"],
    ["Nudging memory halfway each time", "Exponential smoothing", "Waves"],
  ],
  scenes: [
    scene("A baseline the spike cannot drag", () => {
      const p = plot({ id: "an", x: 130, y: 140, w: 700, h: 260, xd: [-0.5, 13.5], yd: [85, 170], xl: "day", yl: "value" });
      const band = (lo: number, hi: number, c: Tone) => rect("band", p.px(-0.5), p.py(Math.min(hi, 170)), p.right - p.px(-0.5), p.py(Math.max(lo, 85)) - p.py(Math.min(hi, 170)), { c, look: "ghost" });
      const base = (spikeTone: Tone): Draw => [p.axes({ xt: [0, 2, 4, 6, 8, 10, 12], yt: [90, 100, 120, 140, 160] }), p.series("s", series14.map((v, i) => [i, v] as const), { c: "muted", sw: 2 }), series14.map((v, i) => p.dot(`d${i}`, i, v, { c: i === 6 ? spikeTone : "ink", r: 7 }))];
      return [
        ["Fourteen days of a metric that hovers around one hundred, with one day at one hundred sixty.", base("ink")],
        ["Mean and standard deviation are pulled by the spike itself. The band of three and a half standard deviations swallows it: its z-score is only three point four five.", [band(mean14 - 3.5 * sd14, mean14 + 3.5 * sd14, "accent"), base("accent"), chip("z1", 640, 190, `ordinary z = ${fixed((160 - mean14) / sd14, 2)}`, { c: "accent", size: 16 })]],
        ["Median and MAD ignore it: median one hundred point five, robust spread two point two. The spike sits about twenty-seven robust standard deviations out. Flagged.", [band(med14 - 3.5 * mad14, med14 + 3.5 * mad14, "good"), base("bad"), chip("z1", 640, 190, `robust z = ${fixed((160 - med14) / mad14, 2)}`, { c: "bad", size: 16 })]],
      ];
    }),
    scene("Forecast with exponential smoothing", () => {
      const p = plot({ id: "fc", x: 130, y: 140, w: 640, h: 260, xd: [-0.5, 14.5], yd: [85, 170], xl: "day" });
      const actual = [p.axes({ xt: [0, 2, 4, 6, 8, 10, 12, 14], yt: [90, 100, 120, 140, 160] }), series14.map((v, i) => p.dot(`d${i}`, i, v, { c: "ink", r: 6 }))];
      const f = p.series("ses", ses.map((v, i) => [i + 1, v] as const), { c: "brand", sw: 3, dots: true });
      return [
        ["Exponential smoothing keeps a level that moves halfway toward each new value. The forecast for tomorrow is today's level, drawn in blue.", [actual, f]],
        ["Score each forecast only against the next day. Smoothing misses by ten point four on average; the naive 'same as yesterday' forecast by eleven point seven. The spike hurts both.", [actual, f, text("m1", 800, 200, `smoothing MAE ${fixed(maeSes, 2)}`, { size: 15, wt: 700, c: "brand", a: "e" }), text("m2", 800, 230, `naive MAE ${fixed(maeNaive, 2)}`, { size: 15, wt: 700, c: "muted", a: "e" })]],
        ["The forecast for day fourteen is one hundred one point two. Send anomalies to a person, and ship every forecast with its baseline comparison.", [actual, f, p.dot("next", 14, ses[ses.length - 1]!, { c: "good", r: 10, label: fixed(ses[ses.length - 1]!, 1), dy: -22 }), note("Robust baseline for alerts; forecasts scored against a naive baseline", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Metrics that need alerts", "A forecast someone will plan with", "Spikes that would distort the baseline"],
    use: "Robust z-scores plus a smoothing forecast",
    how: ["Baseline with median and MAD", "Flag |robust z| > 3.5", "Forecast with exponential smoothing", "Compare one-step errors with a naive forecast"],
  },
  check: {
    q: "Why use median and MAD instead of mean and standard deviation for anomaly alerts?",
    options: ["They are faster to compute", "Outliers inflate the mean and SD and can hide themselves", "They work only for normal data"],
    answer: 1,
    why: "An extreme value inflates the standard deviation, which shrinks its own z-score. Median and MAD barely move.",
  },
  keep: ["Robust z: (x − median) / (1.4826 × MAD)", "Smoothing: level moves alpha of the way to each value", "Always compare a forecast with a naive baseline"],
};

/* ---------- Recommenders ---------- */

const films = ["alien", "brave", "coco", "dune", "elf", "frozen", "gravity", "moana"];
const viewers = ["ana", "ben", "chloe", "dev", "emma", "finn"];
const ratings = [
  [5, 0, 0, 5, 0, 1, 0, 2],
  [4, 1, 0, 5, 0, 0, 5, 0],
  [0, 5, 4, 0, 4, 5, 0, 0],
  [1, 4, 5, 0, 5, 0, 1, 5],
  [5, 0, 0, 4, 1, 2, 4, 0],
  [0, 5, 0, 1, 4, 4, 0, 5],
];
const column = (j: number) => ratings.map((r) => r[j]!);
const cosine = (a: number, b: number) => {
  const x = column(a);
  const y = column(b);
  return x.reduce((s, v, i) => s + v * y[i]!, 0) / (Math.hypot(...x) * Math.hypot(...y));
};
const scoreFor = (u: number) => films.map((_, j) => (ratings[u]![j] ? null : ratings[u]!.reduce((s, r, k) => s + (r ? cosine(j, k) * r : 0), 0)));
const recommenders: Film = {
  slug: "recommender-systems",
  hook: "You loved Dune. Which movie should come next, and what do you show someone who has watched nothing?",
  map: [
    ["Kids who loved Brave also loved Moana", "Item-item similarity", "Link"],
    ["Handing you Moana", "A recommendation", "Gift"],
    ["A new kid gets what most liked", "Cold start: popularity", "Star"],
  ],
  scenes: [
    scene("The ratings matrix", () => {
      const m = matrix("rt", ratings.map((r) => r.map((v) => (v ? v : ""))), { x: 190, y: 170, cw: 76, ch: 40, gap: 5, size: 18, rows: viewers, cols: films });
      return [
        ["Six people and eight movies. Each cell is a rating from one to five; blank cells were never watched.", m.draw()],
        ["Read the columns. People who rated Dune highly also rated Alien highly, so their columns point the same way: cosine similarity point nine seven.", [m.draw({ hot: Object.fromEntries(range(0, 5).flatMap((r) => [0, 3].filter((j) => ratings[r]![j]! > 0).map((j) => [`${r},${j}`, "accent" as Tone]))) }), chip("cs", 480, 446, `cosine(dune, alien) = ${fixed(cosine(3, 0), 2)}`, { c: "accent", size: 16 })]],
      ];
    }),
    scene("Score what Ana has not seen", () => {
      const ana = scoreFor(0);
      const unseen = films.map((f, j) => [f, ana[j]] as const).filter(([, s]) => s !== null) as (readonly [string, number])[];
      const b = bars("an", { x: 140, y: 170, w: 640, h: 220, max: 10, labels: unseen.map(([f]) => f), fmt: (v) => v.toFixed(2), title: "Ana's scores: sum of similarity × her rating" });
      return [
        ["Ana rated Alien and Dune five, Frozen one and Moana two. For each movie she has not seen, add up its similarity to her movies, weighted by her ratings.", b.draw(unseen.map(([, s]) => s), { c: "brand" })],
        ["Gravity wins with eight point one: it is close to Alien and Dune, which she loved. Chloe, who rates family films, gets Moana instead, at eleven point three.", [b.draw(unseen.map(([, s]) => s), { c: "brand", hot: { [unseen.findIndex(([f]) => f === "gravity")]: "good" } }), chip("ch", 480, 446, `Chloe's top pick: moana (${fixed(scoreFor(2)[7]!, 2)})`, { c: "violet", size: 16 })]],
      ];
    }),
    scene("Cold start and a fair test", () => {
      const pop = films.map((f, j) => {
        const rs = column(j).filter((v) => v > 0);
        return [f, rs.length >= 3 ? mean(rs) : null] as const;
      });
      const b = bars("po", { x: 140, y: 170, w: 640, h: 210, max: 5, labels: pop.map(([f]) => f), fmt: (v) => v.toFixed(2), title: "mean rating, movies with at least 3 ratings" });
      return [
        ["A brand-new user has no ratings to compare. Fall back to popularity, but require at least three ratings, so a single fan cannot crown a movie. Moana and Alien lead.", b.draw(pop.map(([, v]) => v), { c: "muted", hot: { 7: "good", 0: "brand" } })],
        ["To evaluate, hide one rating per user and check whether it comes back in the top two. All six come back: a hit rate of six out of six. Then confirm with an online test.", [b.draw(pop.map(([, v]) => v), { c: "muted", hot: { 7: "good", 0: "brand" } }), note("Leave-one-out hit rate@2 = 6 / 6", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["A catalog too large to browse", "Interaction data: views, ratings, purchases", "New users or items with no history"],
    use: "Item-item collaborative filtering plus a cold-start fallback",
    how: ["Cosine similarity between item columns", "Score unseen items by similarity × rating", "Popularity with a minimum count for new users", "Evaluate offline with held-out interactions, then online"],
  },
  check: {
    q: "A new movie has no ratings yet. Why can item-item filtering not recommend it?",
    options: ["Its similarity to other items is undefined without interactions", "New movies are always bad", "The matrix is too large"],
    answer: 0,
    why: "Collaborative filtering learns only from interactions. New items need content features, editorial picks or exploration.",
  },
  keep: ["Similar items share their fans", "Score unseen items by similarity × rating", "Cold start falls back to popularity or content"],
};

export const mlB: Film[] = [imbalanced, fairness, clustering, knnBayes, network, anomaly, recommenders];
