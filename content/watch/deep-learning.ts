/** Storyboards: backpropagation, optimizers, attention, numerical stability, CNNs and RNNs, and training at scale. */
import { bars, cells, chip, chips, fixed, graph, line, matrix, note, plot, range, rect, scene, steps, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

/* ---------- Backpropagation ---------- */

const BX = 1.5;
const BY = 0.5;
type Params = { w1: number; b1: number; w2: number; b2: number };
const paramKeys = ["w1", "b1", "w2", "b2"] as const;
const bp0: Params = { w1: 0.8, b1: -0.2, w2: 1.2, b2: 0.1 };
const forward = (p: Params) => {
  const z1 = p.w1 * BX + p.b1;
  const h = Math.tanh(z1);
  const yHat = p.w2 * h + p.b2;
  return { z1, h, yHat, loss: 0.5 * (yHat - BY) ** 2 };
};
const fw = forward(bp0);
const gYhat = fw.yHat - BY;
const gH = gYhat * bp0.w2;
const gZ1 = gH * (1 - fw.h ** 2);
const grads: Params = { w1: gZ1 * BX, b1: gZ1, w2: gYhat * fw.h, b2: gYhat };
const numericGrad = (k: keyof Params) => (forward({ ...bp0, [k]: bp0[k] + 1e-6 }).loss - forward({ ...bp0, [k]: bp0[k] - 1e-6 }).loss) / 2e-6;
const stepped: Params = { w1: bp0.w1 - 0.1 * grads.w1, b1: bp0.b1 - 0.1 * grads.b1, w2: bp0.w2 - 0.1 * grads.w2, b2: bp0.b2 - 0.1 * grads.b2 };
const lossAfter = forward(stepped).loss;
const bpNodes = {
  x: { x: 95, y: 220, label: "x", w: 92, h: 62 },
  z1: { x: 285, y: 220, label: "z1", w: 92, h: 62 },
  h: { x: 475, y: 220, label: "h", w: 92, h: 62 },
  yh: { x: 665, y: 220, label: "ŷ", w: 92, h: 62 },
  L: { x: 860, y: 220, label: "loss", w: 92, h: 62 },
};
const bpEdges = [["x", "z1", "w1 x + b1"], ["z1", "h", "tanh"], ["h", "yh", "w2 h + b2"], ["yh", "L", "½(ŷ - y)²"]] as const;
const bpValues: Record<string, string> = { x: "1.5", z1: fixed(fw.z1, 3), h: fixed(fw.h, 3), yh: fixed(fw.yHat, 3), L: fixed(fw.loss, 3) };

const backprop: Film = {
  slug: "backpropagation",
  hook: "A network has millions of knobs. How does it know which way to turn each one, all at once?",
  map: [
    ["Dominoes from each knob to the score", "A computation graph", "Workflow"],
    ["How hard each domino pushes the next", "A local derivative", "ArrowRight"],
    ["Walking back from the score", "Reverse-mode chain rule", "Undo2"],
  ],
  scenes: [
    scene("Forward: compute and remember", () => {
      const g = graph("bp", bpNodes, bpEdges, { size: 18 });
      const upTo = (n: number) => Object.fromEntries(Object.entries(bpValues).map(([k, v], i) => [k, i < n ? v : "?"]));
      const ps = chip("ps", 480, 130, "w1 = 0.8 · b1 = -0.2 · w2 = 1.2 · b2 = 0.1 · target 0.5", { size: 15, mono: true });
      return [
        ["A tiny network: one input, one hidden unit, one output. The input is one point five, and the target is point five.", [ps, g.draw({ sub: upTo(1), hot: { x: "brand" } })]],
        ["Forward pass. z1 is point eight times one point five, minus point two: exactly one. The hidden unit is tanh of one, about point seven six two.", [ps, g.draw({ sub: upTo(3), hot: { z1: "brand", h: "brand" }, hotEdges: { "x>z1": "brand", "z1>h": "brand" } })]],
        ["The output is one point two times that, plus point one: one point zero one four. The loss is half the squared error: point one three two.", [ps, g.draw({ sub: upTo(5), hot: { yh: "brand", L: "accent" }, hotEdges: { "h>yh": "brand", "yh>L": "brand" } })]],
        ["Keep every intermediate value. The backward pass needs all of them, which is why training uses much more memory than inference.", [ps, g.draw({ sub: upTo(5) }), note("Forward: compute and cache every intermediate value", "brand")]],
      ];
    }),
    scene("Backward: multiply the local slopes", () => {
      const g = graph("bp", bpNodes, bpEdges, { size: 18 });
      const gc = (id: string, x: number, y: number, s: string, c: Tone = "accent") => chip(id, x, y, s, { c, size: 15, mono: true });
      const c1 = gc("gy", 665, 310, `dL/dŷ = ${fixed(gYhat, 3)}`);
      const c2 = [gc("gh", 475, 310, `dL/dh = ${fixed(gH, 3)}`), gc("gw2", 570, 380, `dL/dw2 = ${fixed(grads.w2, 3)}`, "good"), gc("gb2", 570, 420, `dL/db2 = ${fixed(grads.b2, 3)}`, "good")];
      const c3 = gc("gz", 285, 310, `dL/dz1 = ${fixed(gZ1, 3)}`);
      const c4 = [gc("gw1", 190, 380, `dL/dw1 = ${fixed(grads.w1, 3)}`, "good"), gc("gb1", 190, 420, `dL/db1 = ${fixed(grads.b1, 3)}`, "good")];
      const at = (edges: readonly string[], hot: Record<string, Tone>) => g.draw({ sub: bpValues, hot, hotEdges: Object.fromEntries(edges.map((e) => [e, "accent" as Tone])) });
      return [
        ["Now walk backward from the loss. Its slope with respect to the output is simply the error: one point zero one four minus point five, which is point five one four.", [at(["yh>L"], { L: "accent", yh: "accent" }), c1]],
        ["One step back. The gradient for w2 multiplies the error by h: point three nine one. The bias b2 gets the error itself. The gradient flowing into h multiplies by w2: point six one seven.", [at(["yh>L", "h>yh"], { h: "accent" }), c1, c2]],
        ["Through tanh, multiply by its local slope, one minus h squared, which is about point four two. That gives point two five nine at z1.", [at(["yh>L", "h>yh", "z1>h"], { z1: "accent" }), c1, c2, c3]],
        ["Last, multiply by the input x to get the gradient for w1: point three eight eight. Each node did one small multiplication, using a value saved on the way forward.", [at(["yh>L", "h>yh", "z1>h", "x>z1"], {}), c1, c2, c3, c4]],
      ];
    }),
    scene("Check it, then take a step", () => {
      const rows = paramKeys.map((k) => [k, fixed(bp0[k], 3), fixed(grads[k], 6), fixed(numericGrad(k), 6), fixed(stepped[k], 4)]);
      const t = table("gc", ["parameter", "value", "chain rule", "finite difference", "after one step"], rows, { x: 120, y: 150, w: [140, 110, 150, 180, 160], rh: 46, size: 17 });
      const ls = chips("ls", 480, 410, [`loss before ${fixed(fw.loss, 3)}`, `loss after ${fixed(lossAfter, 3)}`], { size: 16, hot: { 0: "muted", 1: "good" } });
      return [
        ["Check the hand-derived gradients. Nudge each parameter up and down by one millionth and measure how the loss changes. The two columns agree to six decimals.", t.draw({ hideCols: [4], cols: { 2: "brand", 3: "good" } })],
        ["Now one step of gradient descent with learning rate point one: subtract a tenth of each gradient from its parameter.", t.draw({ cols: { 4: "accent" } })],
        ["The loss falls from point one three two to point zero seven six. PyTorch records this same graph during the forward pass and runs these local rules when you call backward on the loss.", [t.draw({ cols: { 4: "accent" } }), ls, note("Gradient check: chain rule against finite differences", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Hand-written gradients or a custom layer", "A loss that will not go down", "Questions about autograd or memory use in training"],
    use: "The chain rule, run backward, plus a gradient check",
    how: ["Run forward and cache intermediates", "Start from dL/dL = 1 and multiply local slopes backward", "Sum gradients where a value fans out", "Compare with central finite differences"],
  },
  check: {
    q: "Why does training need more memory than inference for the same model?",
    options: ["The backward pass reuses intermediate values saved during the forward pass", "Gradients are stored as text", "Inference skips the activation functions"],
    answer: 0,
    why: "Reverse mode needs the forward activations to compute local slopes, so they are kept until the backward pass uses them. Checkpointing trades that memory for recomputation.",
  },
  keep: ["Forward: compute and cache", "Backward: multiply local slopes from the loss", "Verify with finite differences"],
};

/* ---------- Optimizers ---------- */

type Pt = [number, number];
const valley = (x: number, y: number) => x * x + 10 * y * y;
const runGd = (lr: number, n = 50): Pt[] => {
  const pts: Pt[] = [[-4, 2]];
  let [x, y] = [-4, 2];
  for (let k = 0; k < n; k++) {
    [x, y] = [x - lr * 2 * x, y - lr * 20 * y];
    pts.push([x, y]);
  }
  return pts;
};
const runMomentum = (lr: number, beta: number, n = 50): Pt[] => {
  const pts: Pt[] = [[-4, 2]];
  let [x, y, vx, vy] = [-4, 2, 0, 0];
  for (let k = 0; k < n; k++) {
    [vx, vy] = [beta * vx + 2 * x, beta * vy + 20 * y];
    [x, y] = [x - lr * vx, y - lr * vy];
    pts.push([x, y]);
  }
  return pts;
};
const runAdam = (lr: number, n = 50): Pt[] => {
  const p = [-4, 2];
  const m = [0, 0];
  const v = [0, 0];
  const pts: Pt[] = [[-4, 2]];
  for (let t = 1; t <= n; t++) {
    const g = [2 * p[0]!, 20 * p[1]!];
    for (let i = 0; i < 2; i++) {
      m[i] = 0.9 * m[i]! + 0.1 * g[i]!;
      v[i] = 0.999 * v[i]! + 0.001 * g[i]! ** 2;
      p[i] = p[i]! - (lr * (m[i]! / (1 - 0.9 ** t))) / (Math.sqrt(v[i]! / (1 - 0.999 ** t)) + 1e-8);
    }
    pts.push([p[0]!, p[1]!]);
  }
  return pts;
};
const gd09 = runGd(0.09);
const gd105 = runGd(0.105);
const mom = runMomentum(0.02, 0.9);
const adam = runAdam(0.3);
const lastLoss = (pts: readonly Pt[]) => valley(...pts[pts.length - 1]!);
const sci = (v: number) => v.toExponential(1).replace("e+", "e");
const valleyPlot = () => {
  const p = plot({ id: "vl", x: 80, y: 124, w: 520, h: 284, xd: [-4.5, 4.5], yd: [-2.6, 2.6], xl: "x", yl: "y" });
  const rings = [1, 4, 9, 16].map((c, i) => line(`ring${i}`, range(0, 48).flatMap((k) => [p.px(Math.sqrt(c) * Math.cos((k / 48) * 2 * Math.PI)), p.py(Math.sqrt(c / 10) * Math.sin((k / 48) * 2 * Math.PI))]), { c: "hair", sw: 1.5 }));
  return { p, base: [p.axes({ xt: [-4, -2, 0, 2, 4], yt: [-2, 0, 2] }), rings, p.dot("start", -4, 2, { c: "ink", r: 7, label: "start", dx: 30, dy: 0 })] as Draw };
};
const sideNotes = (rows: readonly [string, string, Tone][]): Draw => rows.map(([h, s, c], i) => [text(`sn${i}h`, 640, 170 + i * 82, h, { size: 18, wt: 700, c }), text(`sn${i}s`, 640, 196 + i * 82, s, { size: 15, c: "muted", w: 260 })]);

const optimizers: Film = {
  slug: "optimizers-regularization",
  hook: "Same model, same data. One learning rate trains in minutes, a slightly bigger one blows up. Why?",
  map: [
    ["A ball in a long, narrow valley", "An ill-conditioned loss", "Mountain"],
    ["A heavy ball keeps rolling", "Momentum", "Weight"],
    ["A smart ball sizes each step", "Adam", "Gauge"],
  ],
  scenes: [
    scene("One valley, one learning rate", () => {
      const { p, base } = valleyPlot();
      const gd = p.series("gd", gd09.slice(0, 30), { c: "brand", dots: true, sw: 2 });
      const bad = p.series("bad", gd105.slice(0, 3), { c: "bad", dots: true, sw: 2 });
      return [
        ["This loss, x squared plus ten y squared, is a long, narrow valley: ten times steeper across y than along x. Start at minus four, two.", base],
        ["Gradient descent with learning rate point zero nine. Across the steep direction each step overshoots and flips sign, but by less each time. It is stable because point zero nine is below two over twenty.", [base, gd, sideNotes([["lr 0.09: stable", "below the limit 2 / 20 = 0.1 set by the steep direction", "brand"]])]],
        ["Raise it to point one zero five, just past the limit. Now every y step overshoots by more than it corrects: two, minus two point two, then two point four, and growing.", [base, bad, sideNotes([["lr 0.09: stable", "below the limit 2 / 20 = 0.1 set by the steep direction", "brand"], ["lr 0.105: diverges", "y grows by 1.1 times every step", "bad"]])]],
      ];
    }),
    scene("Momentum and Adam", () => {
      const { p, base } = valleyPlot();
      const m = p.series("mom", mom, { c: "accent", dots: true, sw: 2 });
      const a = p.series("adam", adam, { c: "good", dots: true, sw: 2 });
      return [
        ["Momentum keeps a running velocity. Pushes along x agree and add up, while pushes across y alternate and partly cancel. With a small step of point zero two it swings like a heavy ball before settling.", [base, m, sideNotes([["momentum", "lr 0.02, beta 0.9: velocity = 0.9 velocity + gradient", "accent"]])]],
        ["Adam divides each coordinate's step by the size of its recent gradients. At first both coordinates move about point three per step, so it heads almost straight for the valley floor.", [base, a, sideNotes([["momentum", "lr 0.02, beta 0.9: velocity = 0.9 velocity + gradient", "accent"], ["Adam", "lr 0.3: each step scaled by its own gradient size", "good"]])]],
        ["Both are tools for awkward surfaces: momentum smooths noisy, zigzagging directions, and Adam gives every parameter its own effective step size.", [base, m, a, sideNotes([["momentum", "lr 0.02, beta 0.9: velocity = 0.9 velocity + gradient", "accent"], ["Adam", "lr 0.3: each step scaled by its own gradient size", "good"]]), note("Momentum smooths; Adam rescales each parameter", "good")]],
      ];
    }),
    scene("Fifty steps later", () => {
      const p = plot({ id: "lc", x: 110, y: 126, w: 500, h: 270, xd: [0, 50], yd: [-8, 6], xl: "step", yl: "loss (log scale)" });
      const axes = p.axes({ xt: [0, 10, 20, 30, 40, 50], yt: [[-8, "1e-8"], [-4, "1e-4"], [0, "1"], [4, "1e4"]] });
      const curve = (key: string, pts: readonly Pt[], c: Tone) => p.series(key, pts.map(([x, y], k) => [k, Math.log10(valley(x, y))] as const), { c, sw: 2.5 });
      const legend = (rows: readonly [string, Tone][]): Draw => rows.map(([s, c], i) => [line(`lg${i}`, [640, 190 + i * 40, 668, 190 + i * 40], { c, sw: 3 }), text(`lt${i}`, 678, 190 + i * 40, s, { size: 15, wt: 600, c, va: "mid" })]);
      const two: [string, Tone][] = [[`GD 0.09: ${sci(lastLoss(gd09))}`, "brand"], [`GD 0.105: ${sci(lastLoss(gd105))}`, "bad"]];
      const four: [string, Tone][] = [...two, [`momentum: ${sci(lastLoss(mom))}`, "accent"], [`Adam: ${sci(lastLoss(adam))}`, "good"]];
      const all = [axes, curve("c09", gd09, "brand"), curve("c105", gd105, "bad"), curve("cm", mom, "accent"), curve("ca", adam, "good")];
      return [
        ["Now the loss over fifty steps, on a log scale. Plain gradient descent at point zero nine falls to about five times ten to the minus eight. At point one zero five it climbs past five hundred thousand.", [axes, curve("c09", gd09, "brand"), curve("c105", gd105, "bad"), legend(two)]],
        ["Momentum and Adam both end near point zero eight here. On a clean bowl, a well-chosen plain step wins. Their advantage shows on noisy, high-dimensional losses, where no single step size fits every direction.", [all, legend(four)]],
        ["Whatever the optimizer, tune the learning rate first, often with warmup and decay. Then regularize: weight decay, which AdamW applies separately from the gradient, dropout, data augmentation and early stopping.", [all, legend(four), chips("rg", 480, 456, ["weight decay", "dropout", "augmentation", "early stopping"], { size: 15, tone: "brand", hot: [0, 1, 2, 3] })]],
      ];
    }),
  ],
  spot: {
    see: ["Loss that explodes or turns into NaN", "Loss that zigzags or crawls", "Validation loss rising while training loss falls"],
    use: "Learning-rate tuning, an adaptive optimizer and regularization",
    how: ["Find the largest stable learning rate", "Use warmup and decay", "Try momentum or AdamW for awkward surfaces", "Add weight decay, dropout or early stopping"],
  },
  check: {
    q: "For loss x² + 10y², gradient descent is stable only when the learning rate is below what?",
    options: ["2 / 2 = 1", "2 / 20 = 0.1", "1 / 10 = 0.01 times x"],
    answer: 1,
    why: "The steepest curvature is 20, along y. Each y step multiplies y by (1 - 20 lr), which shrinks only if lr < 2/20.",
  },
  keep: ["The steepest direction caps the learning rate", "Momentum accumulates; Adam rescales per parameter", "Regularize once training is stable"],
};

/* ---------- Attention ---------- */

const Qm = [[1, 0], [0, 1], [1, 1]];
const Km = Qm;
const Vm = [[1, 2], [3, 4], [5, 6]];
const rawScores = Qm.map((q) => Km.map((k) => q[0]! * k[0]! + q[1]! * k[1]!));
const scaledScores = rawScores.map((r) => r.map((v) => v / Math.SQRT2));
const softmaxRow = (r: readonly number[]) => {
  const m = Math.max(...r);
  const e = r.map((v) => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};
const attnFull = scaledScores.map(softmaxRow);
const attnCausal = scaledScores.map((r, i) => softmaxRow(r.map((v, j) => (j <= i ? v : -Infinity))));
const mixValues = (w: readonly (readonly number[])[]) => w.map((row) => [0, 1].map((c) => row.reduce((s, x, j) => s + x * Vm[j]![c]!, 0)));
const outFull = mixValues(attnFull);
const outCausal = mixValues(attnCausal);
const tokens = ["t0", "t1", "t2"];

const attention: Film = {
  slug: "attention-transformers",
  hook: "How does a word decide which other words in the sentence matter to it?",
  map: [
    ["Each guest's question", "The query", "MessageSquare"],
    ["Each guest's name tag", "The key", "Tag"],
    ["Mixing the notebooks you listen to", "A weighted sum of values", "Combine"],
  ],
  scenes: [
    scene("Every query meets every key", () => {
      const qm = matrix("q", Qm, { x: 110, y: 200, cw: 60, ch: 46, gap: 4, size: 18, rows: tokens, cols: ["d1", "d2"], title: "queries Q" });
      const km = matrix("k", Km, { x: 330, y: 200, cw: 60, ch: 46, gap: 4, size: 18, rows: tokens, cols: ["d1", "d2"], title: "keys K" });
      const sc = matrix("s", rawScores, { x: 590, y: 200, cw: 84, ch: 46, gap: 4, size: 18, rows: ["q0", "q1", "q2"], cols: ["k0", "k1", "k2"], title: "scores: Q times K transposed" });
      const ss = matrix("ss", scaledScores, { x: 590, y: 200, cw: 84, ch: 46, gap: 4, size: 18, rows: ["q0", "q1", "q2"], cols: ["k0", "k1", "k2"], title: "scaled: divided by root 2" });
      const heat = (v: number) => v / 2.2;
      return [
        ["Three tokens. Each has a query, what it is looking for, and a key, what it offers. Here both are vectors of two numbers.", [qm.draw({}), km.draw({})]],
        ["Compare every query with every key using a dot product. Token two's query, one one, matches its own key best, with a score of two.", [qm.draw({ hot: { "2,0": "accent", "2,1": "accent" } }), km.draw({}), sc.draw({ heat, hot: { "2,2": "accent" } })]],
        ["Divide by the square root of the key size, here root two, so scores do not grow with the dimension and softmax does not saturate.", [qm.draw({}), km.draw({}), ss.draw({ heat, fmt: (v) => fixed(Number(v), 2) })]],
      ];
    }),
    scene("Softmax, then mix the values", () => {
      const wm = (vals: number[][]) => matrix("w", vals, { x: 110, y: 200, cw: 80, ch: 50, gap: 4, size: 18, rows: tokens, cols: tokens, title: "weights: each row sums to 1" });
      const vm = matrix("v", Vm, { x: 470, y: 200, cw: 62, ch: 50, gap: 4, size: 18, rows: tokens, cols: ["v1", "v2"], title: "values V" });
      const om = (vals: number[][]) => matrix("o", vals, { x: 700, y: 200, cw: 84, ch: 50, gap: 4, size: 18, rows: tokens, cols: ["out1", "out2"], title: "output" });
      const f3 = (v: string | number) => fixed(Number(v), 3);
      const f2 = (v: string | number) => fixed(Number(v), 2);
      const heat = (v: number) => v;
      const masked = (r: number, c: number) => c > r;
      return [
        ["Softmax turns each row of scores into weights that sum to one. Token zero listens to tokens zero and two at point four each, and to token one at point two.", wm(attnFull).draw({ heat, fmt: f3, hot: { "0,0": "brand", "0,2": "brand" } })],
        ["Each output is a weighted average of the value vectors. For token two: a quarter of one two, a quarter of three four, and half of five six, which gives three point five one and four point five one.", [wm(attnFull).draw({ heat, fmt: f3, hot: { "2,0": "accent", "2,1": "accent", "2,2": "accent" } }), vm.draw({}), om(outFull).draw({ fmt: f2, hot: { "2,0": "accent", "2,1": "accent" } })]],
        ["A decoder must not look ahead. Future scores are set to minus infinity, so their weights become exactly zero. Token zero now sees only itself, and its output is just its own value, one two.", [wm(attnCausal).draw({ heat, fmt: f3, dim: masked, hot: { "0,0": "accent" } }), vm.draw({}), om(outCausal).draw({ fmt: f2, hot: { "0,0": "accent", "0,1": "accent" } })]],
        ["Token one splits its attention between the first two tokens, point three three and point six seven. Token two could already see everyone, so its output does not change.", [wm(attnCausal).draw({ heat, fmt: f3, dim: masked, hot: { "1,0": "brand", "1,1": "brand" } }), vm.draw({}), om(outCausal).draw({ fmt: f2, hot: { "1,0": "brand", "1,1": "brand" } }), note("Causal mask: minus infinity before softmax, zero weight after", "accent")]],
      ];
    }),
    scene("A transformer block", () => {
      const y = 270;
      const n = (x: number, label: string, w = 96) => ({ x, y, label, w, h: 54 });
      const g = graph(
        "tb",
        { in: n(80, "x", 64), n1: n(200, "norm"), at: n(335, "attention", 112), a1: n(470, "+", 48), n2: n(590, "norm"), ml: n(715, "MLP", 84), a2: n(845, "+", 48) },
        [["in", "n1"], ["n1", "at"], ["at", "a1"], ["a1", "n2"], ["n2", "ml"], ["ml", "a2"], ["in", "a1", "", -62], ["a1", "a2", "", -62]],
        { size: 17 },
      );
      const first = ["n2", "ml", "a2"];
      return [
        ["A transformer block wraps attention in two habits. Normalize the input, attend across tokens, then add the result back to the input. That shortcut is a residual connection.", g.draw({ hide: first, hot: { at: "brand" }, hotEdges: { "in>a1": "accent" } })],
        ["Then the same pattern again, with a small MLP that transforms each token on its own.", g.draw({ hot: { at: "brand", ml: "good" }, hotEdges: { "in>a1": "accent", "a1>a2": "accent" } })],
        ["Attention moves information between tokens; the MLP processes each token. Models stack dozens of these blocks with many heads each, and add position information, because attention alone ignores order.", [g.draw({ hot: { at: "brand", ml: "good" }, hotEdges: { "in>a1": "accent", "a1>a2": "accent" } }), note("Residual + norm around attention, then around an MLP", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["Sequences where far-apart items interact", "Questions about context length, masking or KV caches", "Choosing between transformers and recurrent models"],
    use: "Scaled dot-product attention in transformer blocks",
    how: ["Project tokens to queries, keys and values", "Score with Q K^T / sqrt(d_k)", "Mask, softmax, and mix the values", "Wrap in residual, norm and MLP layers"],
  },
  check: {
    q: "In causal self-attention, what happens to the weight on a future token?",
    options: ["It becomes exactly zero after the mask and softmax", "It is halved", "It is replaced by the average weight"],
    answer: 0,
    why: "The mask adds minus infinity to future scores, and exp(-infinity) is zero, so those positions get no weight.",
  },
  keep: ["Weights = softmax(Q K^T / sqrt(d_k))", "Output = weighted average of values", "Causal mask: no peeking ahead"],
};

/* ---------- Numerical stability ---------- */

const logits = [1000, 1001];
const maxLogit = Math.max(...logits);
const shifted = logits.map((z) => z - maxLogit);
const expShifted = shifted.map(Math.exp);
const expSum = expShifted.reduce((a, b) => a + b, 0);
const probs = expShifted.map((e) => e / expSum);
const lse = maxLogit + Math.log(expSum);
const logSoftmax = logits.map((z) => z - lse);
const largestDouble = Math.log(Number.MAX_VALUE);

const stability: Film = {
  slug: "numerical-stability",
  hook: "Two perfectly ordinary scores, 1000 and 1001, and the softmax returns NaN. What went wrong?",
  map: [
    ["Towers too tall for the measuring stick", "Overflow", "Ruler"],
    ["Move the zero mark to the taller tower", "Subtract the maximum", "Minus"],
    ["Compare heights, not absolute sizes", "Work in log space", "ChartLine"],
  ],
  scenes: [
    scene("Finite numbers, infinite exponentials", () => {
      const lg = cells("lg", logits, { y: 140, cell: 120, h: 60, gap: 16, size: 22 });
      const p = plot({ id: "nl", x: 110, y: 270, w: 720, h: 60, xd: [0, 1100], yd: [0, 1], xl: "natural log of the number" });
      const axes = p.axes({ xt: [0, 200, 400, 600, 800, 1000] });
      const band = [rect("band", p.px(0), p.py(1), p.px(largestDouble) - p.px(0), p.py(0) - p.py(1), { c: "good", look: "soft", r: 6 }), text("band-t", p.px(largestDouble / 2), p.py(0.5), `doubles reach about e^${fixed(largestDouble, 1)}`, { size: 15, wt: 600, a: "m", c: "good" })];
      const marks = [p.vline("lim", largestDouble, { c: "good", dash: false, label: "1.8e308", dy: -2 }), p.dot("e1", 1000.5, 0.5, { c: "bad", r: 8, label: "e^1000, e^1001", dy: -24 })];
      return [
        ["Two logits: one thousand and one thousand and one. Their softmax probabilities are ordinary numbers, about a quarter and three quarters.", lg.draw()],
        [`But e to the thousand is about ten to the four hundred thirty-four. The largest double is about one point eight times ten to the three hundred eight, which is e to the ${fixed(largestDouble, 1)}.`, [lg.draw(), axes, band, marks]],
        ["So the exponentials overflow to infinity, and infinity over infinity is not a number. The naive softmax fails, even though nothing about the inputs was unusual.", [lg.draw({ hot: { 0: "bad", 1: "bad" } }), axes, band, marks, chips("nv", 480, 420, ["exp(1000) = inf", "exp(1001) = inf", "inf / inf = NaN"], { size: 16, mono: true, tone: "bad", hot: [0, 1, 2] })]],
      ];
    }),
    scene("Shift by the maximum", () => {
      const row = (id: string, y: number, label: string, vals: readonly (string | number)[], c?: Tone): Draw => {
        const cs = cells(id, vals, { x: 330, y, cell: 120, gap: 16, h: 54, size: 20, mono: true });
        return [text(`${id}-l`, 306, y + 27, label, { size: 16, wt: 600, a: "e", c: "muted", va: "mid" }), cs.draw(c ? { hot: [0, 1], tone: c } : {})];
      };
      const r1 = row("r1", 124, "logits", logits);
      const r2 = row("r2", 204, "minus max", shifted);
      const r3 = row("r3", 284, "exp", expShifted.map((v) => fixed(v, 3)), "brand");
      const r4 = row("r4", 364, "divide by sum", probs.map((v) => fixed(v, 3)), "good");
      const sum = chip("sum", 720, 311, `sum = ${fixed(expSum, 3)}`, { c: "brand", size: 16, mono: true });
      return [
        ["Subtract the largest logit from every logit. The shifted values are at most zero: minus one and zero.", [r1, r2]],
        ["Exponentiate those. Every value is now at most one, and the largest is exactly one, so the sum is at least one. Nothing can overflow, and nothing divides by zero.", [r1, r2, r3, sum]],
        ["Divide by the sum. Because e to the thousand appeared in both the numerator and the denominator, it cancels: the probabilities are point two six nine and point seven three one.", [r1, r2, r3, sum, r4, note("softmax(z) = exp(z - max) / sum of exp(z - max)", "good")]],
      ];
    }),
    scene("Stay in log space", () => {
      const lines = [
        ["logsumexp(z) = max + log(sum of exp(z - max))", "ink"],
        [`= 1001 + log(${fixed(expSum, 4)}) = ${fixed(lse, 6)}`, "brand"],
        [`log-softmax = z - logsumexp = [${logSoftmax.map((v) => fixed(v, 3)).join(", ")}]`, "brand"],
        [`cross-entropy for class 2 = ${fixed(-logSoftmax[1]!, 3)}`, "good"],
      ] as const;
      const show = (n: number): Draw => lines.slice(0, n).map(([s, c], i) => text(`ls${i}`, 120, 160 + i * 58, s, { size: 20, wt: 600, mono: true, c }));
      return [
        ["For log probabilities, never take the log of a probability that may have rounded to zero. Compute log-sum-exp instead: the maximum, plus the log of the small sum.", show(2)],
        ["Log-softmax is each logit minus that number: minus one point three one three and minus point three one three. The cross-entropy loss for the second class is point three one three.", show(4)],
        ["In practice, call the fused routines that take raw logits: log-softmax, logsumexp, and cross-entropy with logits. Clipping probabilities hides the problem instead of fixing it.", [show(4), note("Pass logits to fused log-space routines; do not clip", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["NaN or inf in a loss", "Softmax or sigmoid on large scores", "Products of many small probabilities"],
    use: "The max-shift trick and log-space routines",
    how: ["Subtract the max before exp", "Compute logsumexp as max + log(sum)", "Use log-softmax and cross-entropy on logits", "Sum log probabilities instead of multiplying"],
  },
  check: {
    q: "Why is softmax(z) equal to softmax(z - max(z))?",
    options: ["The common factor exp(max) cancels between numerator and denominator", "Because max(z) is zero", "It is only approximately equal"],
    answer: 0,
    why: "exp(z_i - m) = exp(z_i) / exp(m), and the same exp(m) divides every term in the denominator, so it cancels exactly.",
  },
  keep: ["Finite inputs can overflow inside exp", "Shift by the max before exponentiating", "Stay in log space; use fused routines"],
};

/* ---------- CNNs and RNNs ---------- */

const SIGNAL = [0, 0, 1, 1, 1, 0, 0, 2, 2, 0];
const KERNEL = [1, 0, -1];
const conv = range(0, SIGNAL.length - KERNEL.length).map((i) => KERNEL.reduce((s, w, k) => s + w * SIGNAL[i + k]!, 0));
const relu = conv.map((v) => Math.max(0, v));
const pooled = range(0, relu.length / 2 - 1).map((j) => Math.max(relu[2 * j]!, relu[2 * j + 1]!));
const rnnIn = [1, 0, 0, 1];
const rnnStates: number[] = [];
rnnIn.reduce((h, x) => {
  const next = Math.tanh(0.5 * x + 0.8 * h);
  rnnStates.push(next);
  return next;
}, 0);
const rnnFactors = rnnStates.slice(1).map((h) => 0.8 * (1 - h * h));
const rnnJacobian = rnnFactors.reduce((a, b) => a * b, 1);
const lstmCells: number[] = [];
[1, 0, 0].reduce((c, x) => {
  const next = 0.9 * c + 0.5 * Math.tanh(x);
  lstmCells.push(next);
  return next;
}, 0);
const rnnFade = rnnStates.slice(0, 3);

const cnnRnn: Film = {
  slug: "cnn-rnn",
  hook: "How can one small filter find edges anywhere in an image, and why do older sequence models forget?",
  map: [
    ["A stencil slid along a strip", "A convolution", "ScanLine"],
    ["Reading one word at a time", "A recurrent state", "BookOpen"],
    ["A summary that slowly fades", "Vanishing gradients", "TrendingDown"],
  ],
  scenes: [
    scene("Slide a stencil", () => {
      const sig = cells("sg", SIGNAL, { y: 150, cell: 58, gap: 8, index: true, size: 20 });
      const out = cells("cv", conv, { x: sig.left(1), y: 262, cell: 58, gap: 8, size: 20 });
      const pl = cells("pl", pooled, { x: sig.left(1) + 33, y: 372, cell: 58, gap: 74, size: 20 });
      const label = (id: string, y: number, s: string) => text(id, sig.left(0) - 14, y, s, { size: 15, wt: 600, a: "e", c: "muted", va: "mid" });
      const labels = (n: number): Draw => [label("l1", 179, "signal"), n > 1 ? label("l2", 291, "output") : null, n > 2 ? label("l3", 401, "pooled") : null];
      const frame = (i: number): Draw => [labels(2), sig.draw(), sig.window(i, i + 2, "x 1, 0, -1", "accent"), out.draw({ show: i + 1, hot: { [i]: "accent" } })];
      return [
        ["A strip of ten numbers, and a stencil of three weights: one, zero and minus one. At each position it computes the left value minus the right value.", [labels(1), sig.draw(), sig.window(0, 2, "x 1, 0, -1", "accent")]],
        ["Slide it one cell at a time. Where the signal falls from left to right, the stencil gives a positive number. Where it rises, a negative one.", steps(...range(0, conv.length - 1).map(frame))],
        ["ReLU keeps only the positive responses: the falling edges. The same three weights were used at every position. That weight sharing makes convolutions small and fast.", [labels(2), sig.draw(), out.draw({ vals: relu, hot: Object.fromEntries(relu.flatMap((v, i) => (v > 0 ? [[i, "good" as Tone]] : []))) })]],
        ["Max pooling with size two halves the length, keeping the strongest response in each pair. Stacked layers of this find edges, then shapes, then objects.", [labels(3), sig.draw(), out.draw({ vals: relu }), pl.draw({ hot: [0, 1, 2, 3], tone: "brand" })]],
      ];
    }),
    scene("Carry a state through time", () => {
      const xs = [200, 380, 560, 740];
      const nodes = Object.fromEntries(
        xs.flatMap((x, t) => [
          [`h${t + 1}`, { x, y: 210, label: `h${t + 1}`, w: 110, h: 64 }],
          [`x${t + 1}`, { x, y: 360, label: `x = ${rnnIn[t]}`, w: 90, h: 44 }],
        ]),
      );
      const edges = [...range(1, 4).map((t) => [`x${t}`, `h${t}`] as const), ...range(1, 3).map((t) => [`h${t}`, `h${t + 1}`] as const)];
      const g = graph("rn", nodes, edges, { size: 18 });
      const sub = (n: number) => Object.fromEntries(rnnStates.slice(0, n).map((h, t) => [`h${t + 1}`, fixed(h, 3)]));
      const hide = (n: number) => range(n + 1, 4).flatMap((t) => [`h${t}`, `x${t}`]);
      return [
        ["A recurrent network reads one input per step and carries a state. Step one: input one, and the state becomes tanh of point five: point four six two.", g.draw({ hide: hide(1), sub: sub(1), hot: { h1: "brand" } })],
        ["Then two zeros. With no new input, the state is tanh of point eight times the old state, so it fades: point three five four, then point two seven six.", g.draw({ hide: hide(3), sub: sub(3), hot: { h2: "muted", h3: "muted" } })],
        ["A new one arrives, and the state jumps to point six one seven. How much does step one still influence step four?", g.draw({ sub: sub(4), hot: { h1: "brand", h4: "accent" } })],
        [`The gradient from step four back to step one multiplies one factor per step: point eight times one minus h squared. That is ${rnnFactors.map((f) => fixed(f, 2)).join(", ")}, a product of ${fixed(rnnJacobian, 3)}. Over fifty steps it would vanish.`, [g.draw({ sub: sub(4), hot: { h1: "brand", h4: "accent" }, hotEdges: { "h1>h2": "bad", "h2>h3": "bad", "h3>h4": "bad" }, edgeLabel: Object.fromEntries(rnnFactors.map((f, i) => [`h${i + 1}>h${i + 2}`, `x ${fixed(f, 2)}`])) }), note(`d h4 / d h1 = ${fixed(rnnJacobian, 4)}: the past fades`, "bad")]],
      ];
    }),
    scene("Gates decide what to keep", () => {
      const eq = [
        text("e1", 480, 140, "forget f, input i, output o = sigmoid(...)   candidate g = tanh(...)", { size: 16, wt: 600, a: "m", mono: true }),
        text("e2", 480, 172, "c_t = f * c_(t-1) + i * g        h_t = o * tanh(c_t)", { size: 16, wt: 600, a: "m", mono: true, c: "brand" }),
      ];
      const p = plot({ id: "ls", x: 150, y: 230, w: 460, h: 190, xd: [0.7, 3.3], yd: [0, 0.5], xl: "step", yl: "memory of the first input" });
      const axes = p.axes({ xt: [1, 2, 3], yt: [0, 0.25, 0.5] });
      const rnnLine = p.series("rn", rnnFade.map((v, i) => [i + 1, v] as const), { c: "bad", dots: true });
      const cellLine = p.series("lc", lstmCells.map((v, i) => [i + 1, v] as const), { c: "good", dots: true });
      const kept = (v: readonly number[]) => `${Math.round((100 * v[2]!) / v[0]!)}% kept`;
      const side = (n: number): Draw => [
        text("k1", 650, 290, `RNN state: ${kept(rnnFade)}`, { size: 17, wt: 700, c: "bad" }),
        n > 1 ? text("k2", 650, 330, `LSTM cell: ${kept(lstmCells)}`, { size: 17, wt: 700, c: "good" }) : null,
      ];
      return [
        ["An LSTM adds a cell state guarded by gates between zero and one. The forget gate scales the old cell, the input gate admits new content, and the output gate decides what to show.", eq],
        [`Feed a one, then two zeros. The plain RNN state fades from point four six to point two eight: only ${kept(rnnFade).replace(" kept", "")} is left.`, [eq, axes, rnnLine, side(1)]],
        [`This teaching LSTM fixes its forget gate at point nine, so the cell keeps ninety percent each step: point three eight, point three four, point three one. ${kept(lstmCells).replace(" kept", "")} survives.`, [eq, axes, rnnLine, cellLine, side(2)]],
        ["Along the cell, the gradient is a product of forget gates, which the network can learn to hold near one. That is why LSTMs remember longer. Transformers go further: attention looks back at every step directly.", [eq, axes, rnnLine, cellLine, side(2), note("Gates keep memory and gradients alive", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Images, audio or signals with local patterns", "Sequences read in order", "Long-range dependencies that a model forgets"],
    use: "Convolutions for local patterns; gated or attention models for long sequences",
    how: ["Use small shared filters plus pooling for local structure", "Use RNNs only for short or streaming sequences", "Prefer LSTM or GRU over plain RNNs", "Reach for attention when dependencies are long"],
  },
  check: {
    q: "Why do plain RNNs struggle with long-range dependencies?",
    options: ["The gradient through time is a product of many factors below one, so it vanishes", "They cannot process numbers", "They use too many filters"],
    answer: 0,
    why: "Each step multiplies the gradient by w_h (1 - h²). Many such factors below one shrink it toward zero.",
  },
  keep: ["Convolution: one filter, every position", "RNN: a state carried through time", "Gates and attention fight vanishing gradients"],
};

/* ---------- Training at scale ---------- */

const TX = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];
const TY = [1.1, 2.1, 2.9, 4.2, 5.1, 5.8, 7.2, 8.1];
const gradW = (idx: readonly number[]) => idx.reduce((s, i) => s + 2 * (0.5 * TX[i]! - TY[i]!) * TX[i]!, 0) / idx.length;
const fullGrad = gradW(range(0, 7));
const microGrads = [0, 2, 4, 6].map((k) => gradW([k, k + 1]));
const accumulated = microGrads.reduce((s, g) => s + g / 4, 0);
const workerGrads = [gradW([0, 1, 2, 3]), gradW([4, 5, 6, 7])];
const allReduced = (workerGrads[0]! + workerGrads[1]!) / 2;
const bytesPerParam = [["bf16 weights", 2], ["bf16 grads", 2], ["fp32 master", 4], ["Adam m", 4], ["Adam v", 4]] as const;
const PARAMS = 7e9;
const perGpu = [16, 2 + 2 + 12 / 8, 2 + 14 / 8, 16 / 8].map((b) => (PARAMS * b) / 1e9);
const flops = 6 * PARAMS * 1e12;
const accelHours = flops / (400e12 * 0.4) / 3600;

const trainingScale: Film = {
  slug: "training-at-scale",
  hook: "A 7-billion-parameter model needs 112 GB just for its training state. How do you train it on GPUs with far less memory?",
  map: [
    ["Four friends each grade a quarter", "Data parallelism", "Users"],
    ["Averaging their marks properly", "Gradient all-reduce", "Merge"],
    ["Each friend carries part of the answer key", "Sharded optimizer state", "Boxes"],
  ],
  scenes: [
    scene("Same gradient, three ways", () => {
      const ex = cells("ex", TX, { y: 170, cell: 78, h: 56, gap: 10, size: 19 });
      const cap = text("ex-cap", 480, 252, "eight examples (x values)", { size: 14, a: "m", c: "muted" });
      const mid = (a: number, b: number) => (ex.left(a) + ex.right(b)) / 2;
      const mg = (show: boolean): Draw => (show ? [0, 1, 2, 3].map((k) => [ex.window(2 * k, 2 * k + 1, `batch ${k + 1}`, "brand", `w${k}`), chip(`mg${k}`, mid(2 * k, 2 * k + 1), 290, fixed(microGrads[k]!, 2), { size: 15, mono: true, c: "brand" })]) : []);
      const sum = (s: string, c: Tone) => chip("sum", 480, 360, s, { size: 17, mono: true, c });
      return [
        ["Eight training examples and one weight. Over the full batch, the gradient for the weight is minus nineteen point four one.", [cap, ex.draw(), sum(`full batch: grad_w = ${fixed(fullGrad, 4)}`, "ink")]],
        ["Too big for memory? Split it into four micro-batches of two. Run each one, divide its gradient by four, and add it into the same buffer. The total is exactly the same.", [cap, ex.draw(), mg(true), sum(`sum of batch gradients / 4 = ${fixed(accumulated, 4)}`, "good")]],
        ["Forget to divide by four, and the gradient comes out four times too large. With plain SGD that acts like a four times higher learning rate, and it changes when gradient clipping kicks in.", [cap, ex.draw(), mg(true), sum(`forgot to divide: ${fixed(4 * accumulated, 2)}, ${fixed((4 * accumulated) / fullGrad, 2)} times too large`, "bad")]],
        ["Data parallelism does the same across devices. Two workers each take half the batch, and an all-reduce averages their gradients. Every replica gets the same number and takes the same step.", [cap, ex.draw(), ex.window(0, 3, "worker 1", "accent", "wa"), ex.window(4, 7, "worker 2", "accent", "wb"), chip("wg0", mid(0, 3), 290, fixed(workerGrads[0]!, 2), { size: 15, mono: true, c: "accent" }), chip("wg1", mid(4, 7), 290, fixed(workerGrads[1]!, 2), { size: 15, mono: true, c: "accent" }), sum(`all-reduce mean = ${fixed(allReduced, 4)}`, "good")]],
      ];
    }),
    scene("Where the memory goes", () => {
      const scale = 52;
      let at = 64;
      const stack: Draw = bytesPerParam.map(([name, b], i) => {
        const x = at;
        at += b * scale;
        return [rect(`bp${i}`, x, 170, b * scale - 4, 62, { c: i < 2 ? "brand" : "accent", look: "soft", r: 8 }), text(`bp${i}t`, x + (b * scale - 4) / 2, 192, name, { size: 14, wt: 600, a: "m" }), text(`bp${i}n`, x + (b * scale - 4) / 2, 214, `${b} bytes`, { size: 13, a: "m", c: "muted" })];
      });
      const total = text("bt", 480, 262, `16 bytes per parameter x 7 billion = ${fixed((PARAMS * 16) / 1e9, 0)} GB, before activations`, { size: 18, wt: 700, a: "m" });
      const b = bars("gpu", { x: 170, y: 170, w: 620, h: 220, max: 120, labels: ["no sharding", "ZeRO-1: optimizer", "ZeRO-2: + gradients", "ZeRO-3: + weights"], fmt: (v) => `${fixed(v, 2)} GB`, size: 15, title: "memory per GPU, 8 GPUs, 7B parameters" });
      return [
        ["Mixed-precision training with Adam keeps sixteen bytes per parameter: two for bf16 weights, two for gradients, and twelve for fp32 master weights and Adam's two moments.", [stack]],
        ["For seven billion parameters, that is one hundred twelve gigabytes, before any activations.", [stack, total]],
        ["Plain data parallelism copies all of it to every GPU. Sharding splits it across eight GPUs. Stage one shards the optimizer states: thirty-eight and a half gigabytes each. Stage two adds gradients: twenty-six. Stage three adds the weights: fourteen.", b.draw(perGpu, { c: "brand", hot: { 0: "bad", 3: "good" } })],
        ["Sharding is not free: gathering weights and reducing gradients costs network time. Activations need room too; activation checkpointing recomputes them instead of storing them.", [b.draw(perGpu, { c: "brand", hot: { 0: "bad", 3: "good" } }), note("Shard state across devices; trade memory for communication", "brand")]],
      ];
    }),
    scene("How long will it take?", () => {
      const rows = [
        ["6 x 7e9 parameters x 1e12 tokens", `${flops.toExponential(1).replace("e+", "e")} FLOPs`, "brand"],
        ["/ (400 TFLOP/s peak x 40% utilization)", `${Math.round(accelHours).toLocaleString("en-US")} accelerator-hours`, "accent"],
        ["/ 512 accelerators / 24 hours", `${fixed(accelHours / 512 / 24, 1)} days`, "good"],
      ] as const;
      const show = (n: number): Draw => rows.slice(0, n).map(([l, r, c], i) => [text(`hl${i}`, 90, 170 + i * 84, l, { size: 18, wt: 600, mono: true }), text(`hr${i}`, 880, 170 + i * 84, r, { size: 24, wt: 700, a: "e", c })]);
      return [
        ["A rule of thumb: training costs about six floating point operations per parameter per token. Seven billion parameters on a trillion tokens is about four times ten to the twenty-two.", show(1)],
        ["A hypothetical accelerator peaks at four hundred teraflops per second, and real jobs reach maybe forty percent of peak. That is about seventy-three thousand accelerator-hours.", show(2)],
        ["Spread across five hundred twelve accelerators, it takes about six days, if nothing fails. Estimates like this set the budget before anyone writes training code.", [show(3), note("Compute ~ 6 x parameters x tokens", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["A model or batch that does not fit on one device", "Out-of-memory errors in training", "A training budget or schedule to estimate"],
    use: "Gradient accumulation, data parallelism and sharding",
    how: ["Accumulate micro-batches, dividing each loss by their count", "All-reduce gradients across replicas", "Shard optimizer state, gradients, then weights", "Estimate compute as 6 x parameters x tokens"],
  },
  check: {
    q: "You accumulate gradients over 4 micro-batches but forget to divide each loss by 4. What happens with plain SGD?",
    options: ["Nothing changes", "It acts like a 4 times larger learning rate", "Training uses 4 times less memory"],
    answer: 1,
    why: "The summed gradient is 4 times the average, so each update is 4 times larger, as if the learning rate had been multiplied by 4.",
  },
  keep: ["Accumulate and divide: same gradient as one big batch", "All-reduce keeps replicas in step", "16 bytes per parameter for mixed-precision Adam"],
};

export const deepLearning: Film[] = [backprop, optimizers, attention, stability, cnnRnn, trainingScale];
