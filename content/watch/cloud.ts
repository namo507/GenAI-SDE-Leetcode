/** Storyboards: canary releases, cloud availability and pricing, feature stores, containers and Kubernetes, drift, identity and networks, infrastructure as code and managed AI services. */
import { bars, box, cards, chip, chips, code, fixed, graph, lanes, line, normalPdf, plot, range, rect, scene, stack, steps, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const int = (v: number) => Math.round(v).toLocaleString("en-US");
const usd = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- CI/CD and canary releases ---------- */

const BASE_LAT = [120, 130, 125, 140, 135, 150, 128, 132, 145, 160, 138, 127, 133, 129, 142, 136, 131, 126, 139, 300];
const CAN_LAT = [118, 129, 124, 137, 133, 148, 126, 130, 141, 150, 135, 125, 131, 128, 140, 134, 129, 124, 136, 280];
const p95 = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.ceil(0.95 * xs.length) - 1]!;
const BASE_ERR = 25;
const BASE_N = 10_000;
const CAN_ERR = 6;
const CAN_N = 1_000;
const Z_CRIT = 1.645;
const LAT_TOLERANCE = 1.1;
const errBase = BASE_ERR / BASE_N;
const errCan = CAN_ERR / CAN_N;
const pooledErr = (BASE_ERR + CAN_ERR) / (BASE_N + CAN_N);
const zErr = (errCan - errBase) / Math.sqrt(pooledErr * (1 - pooledErr) * (1 / BASE_N + 1 / CAN_N));
const p95Base = p95(BASE_LAT);
const p95Can = p95(CAN_LAT);
const latLimit = LAT_TOLERANCE * p95Base;
const errorOk = zErr <= Z_CRIT;
const latOk = p95Can <= latLimit;
const pct = (v: number, d = 2) => `${fixed(100 * v, d)}%`;

const canary: Film = {
  slug: "cicd-canary",
  hook: "Version 42 passed every test. Should it go to all your users at once?",
  map: [
    ["A few tables try the new dish", "A canary release", "Bird"],
    ["Plates sent back to the kitchen", "An error-rate gate", "TriangleAlert"],
    ["Back to the usual dish", "Automatic rollback", "Undo2"],
  ],
  scenes: [
    scene("Ship one image, test it on a slice", () => {
      const g = graph(
        "cd",
        {
          commit: { x: 100, y: 170, label: "merge", icon: "GitMerge" },
          build: { x: 290, y: 170, label: "build image", sub: "immutable, tagged by digest" },
          tests: { x: 490, y: 170, label: "tests" },
          reg: { x: 680, y: 170, label: "registry", icon: "Package" },
          users: { x: 100, y: 355, label: "users", icon: "Users" },
          router: { x: 290, y: 355, label: "router" },
          can: { x: 560, y: 300, label: "canary v42", sub: `${int(CAN_N)} requests` },
          base: { x: 560, y: 420, label: "baseline v41", sub: `${int(BASE_N)} requests` },
          gate: { x: 810, y: 360, label: "gates", sub: "errors and p95 latency" },
        },
        [["commit", "build"], ["build", "tests"], ["tests", "reg"], ["reg", "can", "deploy"], ["users", "router"], ["router", "can", `${Math.round((100 * CAN_N) / (CAN_N + BASE_N))}%`], ["router", "base", `${Math.round((100 * BASE_N) / (CAN_N + BASE_N))}%`], ["can", "gate"], ["base", "gate"]],
        { size: 16 },
      );
      const ci = ["commit", "build", "tests", "reg"];
      return [
        ["Continuous integration builds one immutable container image per merge, tags it by digest, and runs the tests. The same image moves through every environment, so what you tested is what ships.", g.draw({ show: ci, hot: { build: "brand" }, flow: ["commit>build", "build>tests", "tests>reg"] })],
        [`Continuous delivery sends the new version to a canary: a small slice of real traffic, here ${int(CAN_N)} of ${int(CAN_N + BASE_N)} requests, while the rest stays on the current baseline.`, g.draw({ hide: ["gate"], hot: { can: "accent" }, flow: ["router>can", "router>base", "reg>can"] })],
        ["Gates compare the canary with the baseline running at the same time, on error rate and on latency. Comparing over the same minutes cancels out the daily swings in traffic.", g.draw({ hot: { can: "accent", gate: "brand" }, hotEdges: { "can>gate": "brand", "base>gate": "brand" } })],
      ];
    }),
    scene("Gate 1: is the error rate worse?", () => {
      const b = bars("er", { x: 80, y: 170, w: 300, h: 220, max: 0.8, labels: ["baseline v41", "canary v42"], fmt: (v) => `${fixed(v, 2)}%`, size: 15, title: "error rate" });
      const p = plot({ id: "zn", x: 480, y: 160, w: 400, h: 210, xd: [-3.5, 3.5], yd: [0, 0.45], xl: "z" });
      const curve: Draw = [
        p.axes({ xt: [-3, -2, -1, 0, 1, 2, 3], yt: [] }),
        p.area("tail", (x) => normalPdf(x), Z_CRIT, 3.5, { c: "bad", fo: 0.3 }),
        p.fn("pdf", (x) => normalPdf(x), { c: "ink", sw: 2.5 }),
        p.vline("crit", Z_CRIT, { c: "bad", label: `${Z_CRIT}`, to: 0.3 }),
        p.dot("z", zErr, normalPdf(zErr), { c: "accent", r: 8, label: `z = ${fixed(zErr, 2)}`, dx: 14, dy: -22, a: "s" }),
      ];
      return [
        [`The canary had ${CAN_ERR} errors in ${int(CAN_N)} requests, ${pct(errCan)}. The baseline had ${BASE_ERR} in ${int(BASE_N)}, ${pct(errBase)}. Is that gap real, or noise from a small sample?`, b.draw([100 * errBase, 100 * errCan], { hot: { 0: "muted", 1: "accent" } })],
        [`A one-sided two-proportion z-test answers it. Pool the error rates, compute the standard error, and z comes out at ${fixed(zErr, 2)}. Beyond ${Z_CRIT}, a gap this large would arise from noise less than 5 percent of the time: the gate ${errorOk ? "passes" : "fails"}.`, [b.draw([100 * errBase, 100 * errCan], { hot: { 0: "muted", 1: "accent" } }), curve, text("zf", 680, 440, `${errorOk ? "pass" : "fail"}: z = ${fixed(zErr, 2)} > ${Z_CRIT}`, { size: 17, wt: 700, a: "m", c: errorOk ? "good" : "bad" })]],
      ];
    }),
    scene("Gate 2: latency, then the decision", () => {
      const p = plot({ id: "lt", x: 160, y: 150, w: 700, h: 200, xd: [110, 310], yd: [0.3, 2.7], xl: "latency (ms)" });
      const axes = p.axes({ xt: [120, 160, 200, 240, 280], yt: [[2, "baseline"], [1, "canary"]], grid: false });
      const dots: Draw = [BASE_LAT.map((v, i) => p.dot(`b${i}`, v, 2, { c: "muted", r: 6 })), CAN_LAT.map((v, i) => p.dot(`c${i}`, v, 1, { c: "accent", r: 6 }))];
      const marks: Draw = [
        p.dot("pb", p95Base, 2, { c: "ink", r: 9, label: `p95 ${p95Base} ms`, dy: -20 }),
        p.dot("pc", p95Can, 1, { c: "brand", r: 9, label: `p95 ${p95Can} ms`, dy: 24 }),
        p.vline("lim", latLimit, { c: "good", label: `limit ${fixed(latLimit, 0)} ms`, dash: true }),
      ];
      const verdict = chips("vd", 480, 440, [`error gate: ${errorOk ? "pass" : "fail"}`, `latency gate: ${latOk ? "pass" : "fail"}`, `decision: ${errorOk && latOk ? "promote" : "rollback"}`], { size: 16, hot: { 0: errorOk ? "good" : "bad", 1: latOk ? "good" : "bad", 2: errorOk && latOk ? "good" : "bad" } });
      return [
        [`The latency gate compares 95th percentiles. The baseline's p95 is ${p95Base} milliseconds and the canary's is ${p95Can}, inside the 10 percent tolerance of ${fixed(latLimit, 0)}: this gate ${latOk ? "passes" : "fails"}.`, [axes, dots, marks]],
        [`One failed gate is enough. The decision is ${errorOk && latOk ? "promote" : "rollback"}, automatically, before most users ever see version 42. Had both gates passed, traffic would have stepped up to 25, 50 and then 100 percent.`, [axes, dots, marks, verdict]],
      ];
    }),
  ],
  spot: {
    see: ["A risky change to a live service", "Metrics that compare two versions", "Rollback that must be fast and automatic"],
    use: "An immutable image, a canary slice and statistical gates",
    how: ["Build once; promote the same image", "Route a small share of traffic to the canary", "Gate on error rate (z-test) and p95 latency", "Roll back automatically on any failed gate"],
  },
  check: {
    q: "The canary's error rate is 0.60% against a baseline of 0.25%, with z = 1.99 and a one-sided threshold of 1.645. What happens?",
    options: ["Promote: latency passed", "Roll back: the error gate failed", "Wait for more traffic before deciding anything"],
    answer: 1,
    why: "Any failed gate triggers rollback. z = 1.99 exceeds 1.645, so the higher error rate is unlikely to be noise.",
  },
  keep: ["Build once, promote the same image", "Compare canary and baseline at the same time", "Any failed gate means rollback"],
};

/* ---------- Cloud fundamentals ---------- */

const MONTH_MIN = 30 * 24 * 60;
const serialAv = (...parts: number[]) => parts.reduce((a, b) => a * b, 1);
const parallelAv = (a: number, copies: number) => 1 - (1 - a) ** copies;
const LB_AV = 0.9999;
const APP_AV = 0.995;
const DB_AV = 0.999;
const DB_MZ_AV = 0.9995;
const DESIGNS = [
  { name: "single zone", av: serialAv(LB_AV, APP_AV, DB_AV), app: APP_AV, db: DB_AV, appLabel: "1 app copy" },
  { name: "two zones", av: serialAv(LB_AV, parallelAv(APP_AV, 2), DB_MZ_AV), app: parallelAv(APP_AV, 2), db: DB_MZ_AV, appLabel: "2 app copies" },
  { name: "two zones, 3 app copies", av: serialAv(LB_AV, parallelAv(APP_AV, 3), DB_MZ_AV), app: parallelAv(APP_AV, 3), db: DB_MZ_AV, appLabel: "3 app copies" },
];
const downtime = (av: number) => (1 - av) * MONTH_MIN;
const HOURS = 30 * 24;
const ON_DEMAND = 0.4;
const COMMITTED = 0.25;
const SPOT = 0.12;
const SPOT_FALLBACK = 0.1;
const BASE_HOURS = 10 * HOURS;
const PEAK_HOURS = 20 * 6 * 30;
const PLANS = [
  { name: "all on-demand", cost: (BASE_HOURS + PEAK_HOURS) * ON_DEMAND },
  { name: "commit to the peak", cost: 30 * HOURS * COMMITTED },
  { name: "commit base, on-demand peak", cost: BASE_HOURS * COMMITTED + PEAK_HOURS * ON_DEMAND },
  { name: "commit base, spot peak", cost: BASE_HOURS * COMMITTED + PEAK_HOURS * ((1 - SPOT_FALLBACK) * SPOT + SPOT_FALLBACK * ON_DEMAND) },
];
const avPct = (a: number) => `${fixed(100 * a, 4)}%`;
const nines = (a: number) => `${Number((100 * a).toFixed(7))}%`;

const cloudBasics: Film = {
  slug: "cloud-fundamentals",
  hook: "Your app runs in one data center. What happens when that building loses power, and what does it cost to not care?",
  map: [
    ["Lamps on different power stations", "Availability zones", "Building2"],
    ["One shared extension cord", "The weakest serial link", "Link"],
    ["Paying for the lamps you switch on", "On-demand, committed and spot pricing", "Coins"],
  ],
  scenes: [
    scene("Regions and zones", () => {
      const zone = (i: number, down: boolean): Draw => box(`az${i}`, 90 + i * 275, 170, 240, 230, "", { c: down ? "bad" : "muted", look: down ? "soft" : "ghost", r: 12 });
      const zoneLabel: Draw = range(0, 2).map((i) => text(`azl${i}`, 210 + i * 275, 190, `zone ${"abc"[i]}`, { size: 15, wt: 700, a: "m", c: "muted" }));
      const part = (id: string, x: number, y: number, label: string, tone?: Tone, o?: number): Draw => box(id, x - 75, y - 22, 150, 44, label, { size: 15, ...(tone ? { c: tone } : {}), ...(o === undefined ? {} : { o }) });
      const frame: Draw = [rect("rg", 70, 140, 820, 280, { look: "dash", r: 16 }), text("rgl", 86, 128, "one region: zones with separate power, cooling and network", { size: 15, wt: 600, c: "muted" })];
      const lb = (o?: number): Draw => box("lb", 720, 104, 150, 30, "load balancer", { size: 14, c: "brand", ...(o === undefined ? {} : { o }) });
      return [
        ["A cloud region is a geographic area made of several availability zones: separate buildings with independent power, cooling and networking, close enough for fast links.", [frame, range(0, 2).map((i) => zone(i, false)), zoneLabel]],
        ["Put everything in one zone and a single zone failure takes the whole app down: the app server and the database go dark together.", [frame, zone(0, true), zone(1, false), zone(2, false), zoneLabel, lb(), part("app1", 210, 260, "app", "bad"), part("db1", 210, 340, "database", "bad")]],
        ["Spread across zones: app copies in zone a and zone b, a database primary with a standby in another zone. Lose zone a and traffic shifts to zone b.", [frame, zone(0, true), zone(1, false), zone(2, false), zoneLabel, lb(), part("app1", 210, 260, "app", "bad", 0.45), part("app2", 485, 260, "app", "good"), part("db1", 210, 340, "database", "bad", 0.45), part("db2", 485, 340, "database standby", "good")]],
      ];
    }),
    scene("Multiply the chain", () => {
      const row = (k: number, show: boolean, weak = false): Draw => {
        if (!show) return null;
        const d = DESIGNS[k]!;
        const y = 175 + k * 95;
        return [
          box(`lb${k}`, 50, y - 26, 140, 52, "load balancer", { sub: nines(LB_AV), size: 14, subSize: 14 }),
          text(`x1${k}`, 205, y, "x", { size: 18, wt: 700, a: "m", c: "muted" }),
          box(`ap${k}`, 220, y - 26, 160, 52, d.appLabel, { sub: nines(d.app), size: 14, subSize: 14, c: k > 0 ? "good" : "ink" }),
          text(`x2${k}`, 395, y, "x", { size: 18, wt: 700, a: "m", c: "muted" }),
          box(`db${k}`, 410, y - 26, 160, 52, k > 0 ? "database, 2 zones" : "database", { sub: nines(d.db), size: 14, subSize: 14, c: weak ? "bad" : k > 0 ? "good" : "ink" }),
          text(`eq${k}`, 590, y, "=", { size: 18, wt: 700, a: "m", c: "muted" }),
          text(`av${k}`, 610, y - 10, avPct(d.av), { size: 20, wt: 700, c: k === 0 ? "bad" : "good" }),
          text(`dt${k}`, 610, y + 14, `${fixed(downtime(d.av), 1)} minutes down a month`, { size: 14, c: "muted" }),
        ];
      };
      return [
        [`Availabilities in series multiply. A 99.99 percent load balancer, a 99.5 percent app server and a 99.9 percent database give ${avPct(DESIGNS[0]!.av)}: about ${fixed(downtime(DESIGNS[0]!.av), 0)} minutes of downtime a month.`, [row(0, true)]],
        [`Copies in parallel fail only together. Two app copies in two zones reach ${avPct(DESIGNS[1]!.app)}, and with a multi-zone database the chain reaches ${avPct(DESIGNS[1]!.av)}: about ${fixed(downtime(DESIGNS[1]!.av), 0)} minutes a month.`, [row(0, true), row(1, true)]],
        [`A third app copy barely helps: ${avPct(DESIGNS[2]!.av)}. The database is now the weakest serial link, so the next nine has to come from there. And copies only help if their failures are independent.`, [row(0, true), row(1, true), row(2, true, true)]],
      ];
    }),
    scene("Pay for the shape of demand", () => {
      const p = plot({ id: "dm", x: 100, y: 160, w: 340, h: 220, xd: [0, 24], yd: [0, 34], xl: "hour of day", yl: "instances" });
      const demand: Draw = [
        p.axes({ xt: [0, 6, 12, 18, 24], yt: [0, 10, 20, 30] }),
        p.bar("base", 0, 24, 10, { c: "good", fo: 0.35, label: "" }),
        p.bar("peak", 12, 18, 30, { c: "accent", fo: 0.45, from: 10 }),
        text("dbl", p.px(5), p.py(5), "10 all day", { size: 14, wt: 600, a: "m", c: "good" }),
        text("dpl", p.px(15), p.py(20), "+20", { size: 15, wt: 700, a: "m", c: "accent" }),
      ];
      const b = bars("pc", { x: 500, y: 170, w: 410, h: 220, max: 8000, labels: PLANS.map((pl) => pl.name), horizontal: true, labelW: 160, fmt: (v) => `USD ${usd(v)}`, size: 14, title: "cost per month" });
      const cheapest = PLANS.reduce((best, pl, i) => (pl.cost < PLANS[best]!.cost ? i : best), 0);
      return [
        ["The workload: 10 instances around the clock, plus 20 more for six hours every day. Hypothetical prices: 40 cents an hour on demand, 25 committed, 12 on spot.", demand],
        [`All on demand costs USD ${usd(PLANS[0]!.cost)} a month. Committing to the peak of 30 costs more, USD ${usd(PLANS[1]!.cost)}, because a commitment is paid for even when the machines sit idle.`, [demand, b.draw(PLANS.map((pl) => pl.cost), { show: 2, hot: { 0: "muted", 1: "bad" } })]],
        [`Commit to the baseline and buy the peak on demand: USD ${usd(PLANS[2]!.cost)}. Run the peak on spot, assuming 10 percent of those hours get interrupted and rerun on demand: USD ${usd(PLANS[3]!.cost)}, the cheapest. Spot suits work that can be stopped and retried.`, [demand, b.draw(PLANS.map((pl) => pl.cost), { hot: { 0: "muted", 1: "bad", 2: "brand", [cheapest]: "good" } })]],
      ];
    }),
  ],
  spot: {
    see: ["An availability target in nines", "A single zone or a single database in the request path", "A bill dominated by idle capacity"],
    use: "Multi-zone redundancy where it counts, plus a purchase mix that matches demand",
    how: ["Multiply serial availabilities; parallel copies fail together only", "Fix the weakest serial link first", "Commit to the baseline", "Run interruptible peaks on spot"],
  },
  check: {
    q: "Two app copies are at 99.9975% and the database is at 99.95%. Where does the next nine come from?",
    options: ["A third app copy", "The database, the weakest serial link", "A faster load balancer"],
    answer: 1,
    why: "Serial availabilities multiply, so the lowest one dominates. A third app copy only moves the total from 99.9375% to 99.9400%.",
  },
  keep: ["Serial multiplies; parallel fails only together", "Improve the weakest serial link", "Commit to the baseline, spot for peaks"],
};

/* ---------- Feature stores and point-in-time joins ---------- */

const FEATURES: Record<string, readonly (readonly [number, number])[]> = { u1: [[5, 12], [12, 8], [18, 3], [25, 0]], u2: [[10, 6], [16, 9]] };
const LABELS: readonly (readonly [string, number, number])[] = [["u1", 10, 0], ["u1", 20, 1], ["u2", 15, 0]];
const asOf = (history: readonly (readonly [number, number])[], t: number) => {
  const eligible = history.filter(([ts]) => ts <= t);
  return eligible.length ? eligible[eligible.length - 1]! : null;
};
const latestOf = (history: readonly (readonly [number, number])[]) => history[history.length - 1]!;
const leakyRows = LABELS.filter(([u, t]) => latestOf(FEATURES[u]!)[0] > t).length;

const featureStore: Film = {
  slug: "feature-stores-serving",
  hook: "Your churn model scored 0.95 offline and 0.70 in production. What did it know during training that it cannot know live?",
  map: [
    ["Only the sky as it looked before the forecast", "Point-in-time joins", "Clock"],
    ["Peeking at tomorrow's photos", "Feature leakage", "EyeOff"],
    ["One recipe, two kitchens", "Offline and online stores", "Database"],
  ],
  scenes: [
    scene("As of the prediction time", () => {
      const users = Object.keys(FEATURES);
      const l = lanes("pt", { t: [0, 30], lanes: users, x: 150, y: 170, w: 730, lh: 110, labelW: 80, size: 16 });
      const events = (tone: (u: string, ts: number) => Tone | null): Draw =>
        users.map((u, lane) => FEATURES[u]!.map(([ts, v]) => {
          const c = tone(u, ts);
          return l.event(`${u}${ts}`, lane, ts, String(v), { c: c ?? "muted", r: c === "good" ? 11 : 8, size: 15, dy: -22, ...(c === null ? { o: 0.35 } : {}) });
        }));
      const flags = (active: number | null): Draw =>
        LABELS.map(([u, t], i) => {
          const lane = users.indexOf(u);
          const c: Tone = active === null || active === i ? "accent" : "muted";
          return [line(`fl${i}`, [l.px(t), l.mid(lane) - 38, l.px(t), l.mid(lane) + 30], { c, sw: 2.5, dash: true }), text(`flt${i}`, l.px(t), l.mid(lane) + 44, `predict at ${t}`, { size: 14, wt: 600, a: "m", c })];
        });
      const base = l.base([0, 5, 10, 15, 20, 25, 30]);
      const pick = (i: number): Draw => {
        const [u, t] = LABELS[i]!;
        const chosen = asOf(FEATURES[u]!, t);
        return [base, flags(i), events((uu, ts) => (uu !== u ? null : ts > t ? "bad" : chosen && ts === chosen[0] ? "good" : "brand"))];
      };
      return [
        ["Each label row has a prediction time, and each feature value has the time it became true. User u1's feature changes four times; u2's changes twice.", [base, flags(null), events(() => "brand")]],
        [`For each label, keep only feature values at or before its time, and take the newest. u1 at time 10 gets ${asOf(FEATURES.u1!, 10)![1]}; u1 at 20 gets ${asOf(FEATURES.u1!, 20)![1]}; u2 at 15 gets ${asOf(FEATURES.u2!, 15)![1]}.`, steps(pick(0), pick(1), pick(2))],
        [`A naive join takes each user's latest value instead: ${latestOf(FEATURES.u1!)[1]} for u1 and ${latestOf(FEATURES.u2!)[1]} for u2. Every one of those values was recorded after the prediction time, so the model trains on the future.`, [base, flags(null), events((u, ts) => (ts === latestOf(FEATURES[u]!)[0] ? "bad" : null))]],
      ];
    }),
    scene("Leaky versus point-in-time", () => {
      const t = table(
        "lk",
        ["user", "predict at", "label", "point-in-time value", "latest value"],
        LABELS.map(([u, ts, y]) => [u, ts, y, asOf(FEATURES[u]!, ts)?.[1] ?? null, latestOf(FEATURES[u]!)[1]]),
        { y: 170, w: [100, 130, 100, 210, 170], rh: 46, size: 17 },
      );
      return [
        ["Side by side, the training rows differ completely. The point-in-time column holds what was knowable at each moment.", t.draw({ cols: { 3: "good" } })],
        [`The latest-value column leaks on ${leakyRows} of ${LABELS.length} rows. A leaky feature looks brilliant offline, because it already reflects the outcome, then disappoints in production, where the future is not available.`, t.draw({ cols: { 3: "good", 4: "bad" } })],
      ];
    }),
    scene("One definition, two stores", () => {
      const g = graph(
        "fs",
        {
          def: { x: 120, y: 275, label: "feature definitions", icon: "Code" },
          job: { x: 330, y: 275, label: "pipelines", sub: "batch and streaming" },
          off: { x: 560, y: 185, label: "offline store", sub: "full history" },
          train: { x: 800, y: 185, label: "training sets", sub: "point-in-time joins" },
          on: { x: 560, y: 365, label: "online store", sub: "latest value per key" },
          serve: { x: 800, y: 365, label: "model service", sub: "inside a latency budget" },
        },
        [["def", "job"], ["job", "off"], ["job", "on"], ["off", "train"], ["on", "serve"], ["serve", "off", "log served features", -60]],
        { size: 16 },
      );
      return [
        ["A feature store keeps one definition per feature and computes it twice: into an offline store with full history for training, and an online store with the latest value per key for serving.", g.draw({ hideEdges: ["serve>off"], hide: ["train", "serve"], flow: ["job>off", "job>on"] })],
        ["Training sets come from point-in-time joins on the offline store; the model service reads the online store within its latency budget. Log the features actually served and compare them with training to catch skew.", g.draw({ hot: { train: "good", serve: "brand" }, hotEdges: { "serve>off": "accent" } })],
        ["Not every model needs online features. Batch scoring writes predictions to a table on a schedule; on-demand features are computed from the request itself.", [g.draw({}), chips("mode", 480, 455, ["batch scoring: scores in a table", "online: features per request", "on-demand: from the request"], { size: 15, hot: { 0: "good", 1: "brand", 2: "accent" } })]],
      ];
    }),
  ],
  spot: {
    see: ["Training data built by joining features to labels", "Offline scores far above production", "Features needed at request time"],
    use: "Point-in-time joins plus offline and online stores from one definition",
    how: ["Timestamp every label and feature value", "Join the newest value at or before each label time", "Fill online and offline stores from the same code", "Log served features to check parity"],
  },
  check: {
    q: "A label is at time 20 and the feature changed at times 5, 12, 18 and 25. Which value belongs in the training row?",
    options: ["The value from time 25, the most recent", "The value from time 18, the newest at or before 20", "The average of all four"],
    answer: 1,
    why: "A point-in-time join takes the newest value at or before the label time. The value at 25 did not exist yet.",
  },
  keep: ["Join as of the prediction time", "Latest-value joins leak the future", "One definition feeds offline and online stores"],
};

/* ---------- Containers and Kubernetes ---------- */

const NODE_CPU = 4000;
const NODE_MEM = 16_384;
type Pod = { name: string; cpu: number; mem: number };
const POD_KINDS: readonly (readonly [Pod, number])[] = [[{ name: "api", cpu: 500, mem: 1024 }, 6], [{ name: "worker", cpu: 1500, mem: 4096 }, 3], [{ name: "model", cpu: 2000, mem: 8192 }, 2], [{ name: "cron", cpu: 250, mem: 512 }, 2]];
const PODS: readonly Pod[] = POD_KINDS.flatMap(([p, n]) => range(1, n).map(() => p));
const POD_TONE: Record<string, Tone> = { api: "brand", worker: "violet", model: "accent", cron: "sky" };
const packPods = (order: readonly number[]) => {
  const nodes: { cpu: number; mem: number; pods: number[] }[] = [];
  for (const i of order) {
    const p = PODS[i]!;
    const node = nodes.find((n) => n.cpu + p.cpu <= NODE_CPU && n.mem + p.mem <= NODE_MEM);
    if (node) {
      node.cpu += p.cpu;
      node.mem += p.mem;
      node.pods.push(i);
    } else nodes.push({ cpu: p.cpu, mem: p.mem, pods: [i] });
  }
  return nodes;
};
const byKey = (key: (p: Pod) => readonly [number, number, string]) => PODS.map((_, i) => i).sort((a, b) => {
  const [x, y] = [key(PODS[a]!), key(PODS[b]!)];
  return x[0] - y[0] || x[1] - y[1] || (x[2] < y[2] ? -1 : x[2] > y[2] ? 1 : 0);
});
const arrivalNodes = packPods(byKey((p) => [p.cpu, p.mem, p.name]));
const ffdNodes = packPods(byKey((p) => [-p.cpu, -p.mem, p.name]));
const POD_REQUEST = 500;
const TARGET_UTIL = 60;
const TOLERANCE = 0.1;
const MIN_REPLICAS = 2;
const MAX_REPLICAS = 10;
const DEMAND = [900, 1500, 1800, 1800, 1200, 600, 600];
const hpaTrace = (() => {
  let replicas = 3;
  return DEMAND.map((demand, minute) => {
    const util = (100 * demand) / (replicas * POD_REQUEST);
    const next = Math.abs(util / TARGET_UTIL - 1) <= TOLERANCE ? replicas : Math.min(MAX_REPLICAS, Math.max(MIN_REPLICAS, Math.ceil((100 * demand) / (TARGET_UTIL * POD_REQUEST))));
    const row = { minute, demand, replicas, util, next, action: next === replicas ? "hold" : next > replicas ? "scale up" : "scale down" };
    replicas = next;
    return row;
  });
})();

const kubernetes: Film = {
  slug: "containers-kubernetes",
  hook: "Thirteen services need somewhere to run. How many machines do you rent, and who adds more at lunchtime?",
  map: [
    ["A labeled shipping box", "A container image", "Package"],
    ["Fitting boxes onto ships", "Scheduling by requests", "Boxes"],
    ["Calling in more boxes when cargo arrives", "Autoscaling", "TrendingUp"],
  ],
  scenes: [
    scene("Layers and isolation", () => {
      const s = stack("ly", { x: 90, base: 420, w: 380, h: 54, gap: 6, title: "image layers, bottom up", size: 16 });
      const docker = code("df", ["FROM python:3.12-slim", "COPY requirements.txt .", "RUN pip install -r requirements.txt", "COPY src/ ./src", 'CMD ["python", "-m", "src.main"]'], { x: 530, y: 170, w: 380, lang: "text", title: "Dockerfile" });
      const layers = (n: number, cached = false): Draw =>
        s.draw(
          [
            ["base image", cached ? "cached" : "python:3.12-slim"],
            ["dependencies", cached ? "cached" : "pip install"],
            ["app code", cached ? "rebuilt in seconds" : "COPY src/"],
            ["writable layer", "only while the container runs"],
          ].slice(0, n) as [string, string][],
          { hot: cached ? { 2: "accent" } : n === 4 ? { 3: "good" } : {}, dim: cached ? [0, 1] : [] },
        );
      return [
        ["A Dockerfile builds an image in layers. Each instruction that changes files adds an immutable layer on top of the one before.", [layers(3), docker.draw({ hot: [0, 2, 3], tone: "brand" })]],
        ["Order matters for the build cache. Copy the dependency list and install first, then copy the source: editing code rebuilds only the top layer, and the slow install stays cached.", [layers(3, true), docker.draw({ hot: { 1: "good", 2: "good", 3: "accent" } })]],
        ["A running container adds a thin writable layer and runs as an isolated process. Namespaces give it its own view of processes, network and files; cgroups cap its CPU and memory; it shares the host's kernel.", [layers(4), chips("iso", 690, 430, ["namespaces: own view", "cgroups: resource caps", "shared kernel"], { size: 14, hot: { 0: "brand", 1: "accent", 2: "muted" } })]],
      ];
    }),
    scene("Fit pods onto nodes", () => {
      const X0 = 190;
      const W = 600;
      const rowY = (k: number) => 168 + k * 66;
      const layout = (nodes: typeof arrivalNodes): Draw =>
        nodes.map((n, k) => {
          let at = 0;
          return [
            text(`nl${k}`, X0 - 14, rowY(k) + 22, `node ${k + 1}`, { size: 15, wt: 700, a: "e" }),
            rect(`nf${k}`, X0, rowY(k), W, 44, { look: "line", r: 8 }),
            n.pods.map((i) => {
              const p = PODS[i]!;
              const x = X0 + (at / NODE_CPU) * W;
              const w = (p.cpu / NODE_CPU) * W;
              at += p.cpu;
              return box(`pod${i}`, x + 1.5, rowY(k) + 3, w - 3, 38, p.cpu >= 500 ? p.name : "", { c: POD_TONE[p.name]!, look: "soft", size: 13, r: 6 });
            }),
            text(`nu${k}`, X0 + W + 14, rowY(k) + 22, `${fixed(n.cpu / 1000, 2).replace(/0$/, "")} CPU, ${n.mem / 1024} GiB`, { size: 13, c: n.cpu === NODE_CPU ? "good" : "muted", wt: 600 }),
          ];
        });
      const legend = chips("pk", 480, 128, POD_KINDS.map(([p, n]) => `${n} x ${p.name}: ${p.cpu / 1000} CPU, ${p.mem / 1024} GiB`), { size: 13, hot: Object.fromEntries(POD_KINDS.map(([p], i) => [i, POD_TONE[p.name]!])) });
      return [
        [`Each pod declares requests, and the scheduler places it on a node with enough free CPU and memory: 4 cores and 16 GiB here. Placed in arrival order, smallest first, first fit needs ${arrivalNodes.length} nodes and strands gaps no large pod can use.`, [legend, layout(arrivalNodes)]],
        [`Place the biggest pods first, first fit decreasing, and the same ${PODS.length} pods fit on ${ffdNodes.length} nodes with every requested core in use. One node fewer for the same work.`, [legend, layout(ffdNodes)]],
        ["Requests drive placement; limits cap use. A container over its memory limit is killed; one over its CPU limit is throttled. Set requests from measured use, or the packing is fiction.", [legend, layout(ffdNodes), chips("lim", 480, 410, ["over the memory limit: killed", "over the CPU limit: throttled"], { size: 15, hot: { 0: "bad", 1: "accent" } })]],
      ];
    }),
    scene("Scale with demand", () => {
      const p = plot({ id: "hp", x: 130, y: 170, w: 720, h: 220, xd: [-0.6, 6.6], yd: [0, 8], xl: "minute, with demand in millicores", yl: "pods running" });
      const axes = p.axes({ xt: hpaTrace.map((r) => [r.minute, `${r.minute}: ${r.demand}m`] as const), yt: [0, 2, 4, 6, 8] });
      const toneOf = (a: string): Tone => (a === "hold" ? "good" : a === "scale up" ? "brand" : "accent");
      const col = (m: number): Draw => {
        const r = hpaTrace[m]!;
        return [p.bar(`b${m}`, m - 0.3, m + 0.3, r.replicas, { c: toneOf(r.action), fo: 0.85, label: `${fixed(r.util, 0)}%` }), text(`a${m}`, p.px(m), p.py(r.replicas) - 30, r.action === "hold" ? "hold" : `to ${r.next}`, { size: 13, wt: 700, a: "m", c: toneOf(r.action) })];
      };
      const formula = text("hf", 480, 132, `desired pods = ceil(demand / (${TARGET_UTIL}% x ${POD_REQUEST}m)), held within 10% of target`, { size: 15, wt: 600, a: "m", mono: true });
      const upto = (n: number): Draw => [axes, formula, range(0, n).map(col)];
      return [
        [`The Horizontal Pod Autoscaler targets ${TARGET_UTIL} percent of requested CPU, and each pod requests half a core. At ${hpaTrace[0]!.demand} millicores on ${hpaTrace[0]!.replicas} pods, use is exactly ${fixed(hpaTrace[0]!.util, 0)} percent: hold.`, upto(0)],
        [`Demand jumps to ${hpaTrace[1]!.demand}: ${fixed(hpaTrace[1]!.util, 0)} percent of requests, so it scales to ${hpaTrace[1]!.next}. At ${hpaTrace[2]!.demand} on ${hpaTrace[2]!.replicas} pods it is ${fixed(hpaTrace[2]!.util, 0)} percent, outside the 10 percent tolerance: ${hpaTrace[2]!.next} pods, and back to ${fixed(hpaTrace[3]!.util, 0)}.`, steps(upto(1), upto(2), upto(3))],
        [`As demand falls to ${hpaTrace[4]!.demand} and then ${hpaTrace[5]!.demand}, it scales down to ${hpaTrace[4]!.next} and then to the minimum of ${MIN_REPLICAS}. Real clusters add a stabilization window so replicas do not flap.`, steps(upto(4), upto(5), upto(6))],
      ];
    }),
  ],
  spot: {
    see: ["Many services sharing machines", "Traffic that rises and falls", "Builds that are slow to rebuild"],
    use: "Layered images, requests-based scheduling and the HPA",
    how: ["Order Dockerfile steps from stable to changing", "Set requests from measured use; limits as caps", "Pack big pods first", "Autoscale on utilization of requests"],
  },
  check: {
    q: "Pods request 500m each and the HPA targets 60%. Demand is 1,800m. How many pods does it want?",
    options: ["3", "6", "9"],
    answer: 1,
    why: "ceil(1800 / (0.6 x 500)) = ceil(6) = 6 pods, which puts utilization back at 60%.",
  },
  keep: ["Images are layers; order for the cache", "Requests place pods; limits cap them", "HPA: ceil(demand / (target x request))"],
};

/* ---------- Drift and observability ---------- */

const PSI_BASE = [100, 200, 400, 200, 100];
const PSI_CURRENT: Record<string, readonly number[]> = { "feature A": [90, 210, 390, 210, 100], "feature B": [300, 300, 250, 100, 50] };
const shares = (xs: readonly number[]) => {
  const total = xs.reduce((a, b) => a + b, 0);
  return xs.map((x) => Math.max(x / total, 1e-6));
};
const psiTerms = (expected: readonly number[], actual: readonly number[]) => {
  const e = shares(expected);
  const a = shares(actual);
  return e.map((pe, i) => (a[i]! - pe) * Math.log(a[i]! / pe));
};
const psiOf = (actual: readonly number[]) => psiTerms(PSI_BASE, actual).reduce((s, v) => s + v, 0);
const psiA = psiOf(PSI_CURRENT["feature A"]!);
const psiB = psiOf(PSI_CURRENT["feature B"]!);
const psiStatus = (v: number) => (v < 0.1 ? "stable" : v < 0.25 ? "moderate" : "major");

const drift: Film = {
  slug: "drift-observability",
  hook: "Your model has not changed in months, but its predictions have started to look strange. What moved?",
  map: [
    ["A new crowd of customers", "Data drift", "Users"],
    ["Customers wanting different things", "Concept drift", "RefreshCw"],
    ["Watching the till, not just the door", "Observability", "Activity"],
  ],
  scenes: [
    scene("Compare bin shares", () => {
      const panel = (key: string, x: number, tone: Tone): Draw => {
        const p = plot({ id: `ps${key}`, x, y: 170, w: 330, h: 210, xd: [0.4, 5.6], yd: [0, 0.45], xl: "bin", title: key });
        const e = shares(PSI_BASE);
        const a = shares(PSI_CURRENT[key]!);
        return [
          p.axes({ xt: range(1, 5), yt: [[0, "0%"], [0.2, "20%"], [0.4, "40%"]] }),
          e.map((v, i) => p.bar(`e${i}`, i + 0.62, i + 0.98, v, { c: "muted", fo: 0.55 })),
          a.map((v, i) => p.bar(`a${i}`, i + 1.02, i + 1.38, v, { c: tone })),
        ];
      };
      const legend: Draw = [rect("lg0", 300, 124, 16, 16, { c: "muted", look: "solid", fo: 0.55, r: 3 }), text("lg0t", 324, 132, "training baseline", { size: 15, va: "mid" }), rect("lg1", 500, 124, 16, 16, { c: "brand", look: "solid", r: 3 }), text("lg1t", 524, 132, "this week", { size: 15, va: "mid" })];
      return [
        ["Freeze each feature's training distribution in bins. This week, feature A's shares barely moved: 10, 20, 40, 20 and 10 percent became 9, 21, 39, 21 and 10.", [legend, panel("feature A", 100, "brand")]],
        ["Feature B moved. Its mass shifted toward the low bins: 30 percent in each of the first two, where training had 10 and 20.", [legend, panel("feature A", 100, "brand"), panel("feature B", 540, "accent")]],
      ];
    }),
    scene("PSI, bin by bin", () => {
      const e = shares(PSI_BASE);
      const a = shares(PSI_CURRENT["feature B"]!);
      const terms = psiTerms(PSI_BASE, PSI_CURRENT["feature B"]!);
      const t = table("pt", ["bin", "training", "this week", "(a - e) ln(a / e)"], [...e.map((pe, i) => [i + 1, fixed(pe, 2), fixed(a[i]!, 2), fixed(terms[i]!, 4)]), ["total", "", "", fixed(psiB, 4)]], { x: 60, y: 150, w: [70, 110, 110, 180], rh: 38, size: 16 });
      const s = plot({ id: "sc", x: 560, y: 300, w: 330, h: 40, xd: [0, 0.5], yd: [0, 1] });
      const scale: Draw = [
        s.bar("z0", 0, 0.1, 1, { c: "good", fo: 0.3 }),
        s.bar("z1", 0.1, 0.25, 1, { c: "accent", fo: 0.3 }),
        s.bar("z2", 0.25, 0.5, 1, { c: "bad", fo: 0.3 }),
        s.axes({ xt: [0, 0.1, 0.25, 0.5], yt: [], grid: false }),
        text("sc0", s.px(0.05), s.py(0.5), "stable", { size: 13, wt: 600, a: "m", c: "good" }),
        text("sc1", s.px(0.175), s.py(0.5), "moderate", { size: 13, wt: 600, a: "m", c: "accent" }),
        text("sc2", s.px(0.375), s.py(0.5), "major", { size: 13, wt: 600, a: "m", c: "bad" }),
        s.vline("ma", psiA, { c: "good", dash: false, sw: 3, label: `A: ${fixed(psiA, 4)}`, dy: -8, a: "s" }),
        s.vline("mb", psiB, { c: "bad", dash: false, sw: 3, label: `B: ${fixed(psiB, 4)}`, dy: -32 }),
      ];
      return [
        [`The population stability index adds, for every bin, the change in share times the log of the ratio. For feature B, the first bin alone contributes ${fixed(terms[0]!, 2)}.`, t.draw({ hot: { 0: "accent" }, rows: [0, 1, 2, 3, 4] })],
        [`Feature B totals ${fixed(psiB, 4)}; feature A only ${fixed(psiA, 4)}. Common rules of thumb: under 0.1 stable, 0.1 to 0.25 moderate, above 0.25 a major shift. Those are conventions, not significance tests.`, [t.draw({ hot: { 5: psiStatus(psiB) === "major" ? "bad" : "accent" } }), scale]],
      ];
    }),
    scene("From alert to action", () => {
      const g = graph(
        "dr",
        {
          alert: { x: 110, y: 260, label: "drift alert", sub: "feature B, PSI 0.43", icon: "Bell" },
          bug: { x: 330, y: 260, label: "pipeline bug?", sub: "units, nulls, joins" },
          fix: { x: 330, y: 410, label: "fix the pipeline" },
          perf: { x: 570, y: 260, label: "check performance", sub: "as labels arrive" },
          retrain: { x: 810, y: 180, label: "retrain", sub: "behind the same gates" },
          doc: { x: 810, y: 340, label: "accept and document" },
        },
        [["alert", "bug"], ["bug", "fix", "yes"], ["bug", "perf", "no"], ["perf", "retrain", "dropped"], ["perf", "doc", "holding"]],
        { size: 16 },
      );
      return [
        ["A drift alert is a question, not an answer. First rule out the pipeline: a unit change or a burst of nulls looks exactly like drift.", g.draw({ show: ["alert", "bug", "fix"], hot: { bug: "accent" } })],
        ["If the shift is real, check what matters: model performance once labels arrive, and the business metric. That separates data drift, a change in the inputs, from concept drift, a change in what the inputs mean for the label.", g.draw({ show: ["alert", "bug", "fix", "perf"], hot: { perf: "brand" } })],
        ["Then act: retrain and validate behind the same gates, or document an acceptable shift. Watch by segment too, because an average can hide one group's collapse.", g.draw({ hot: { retrain: "good", doc: "muted" } })],
      ];
    }),
  ],
  spot: {
    see: ["A model in production for months", "Inputs whose mix changes", "Labels that arrive late"],
    use: "Distribution metrics such as PSI, plus performance and business monitoring",
    how: ["Freeze training bins per feature", "Compute PSI per feature on a schedule", "Rule out pipeline bugs first", "Act on performance, sliced by segment"],
  },
  check: {
    q: "PSI for a feature jumps to 0.43 overnight. What should you check first?",
    options: ["Retrain the model immediately", "Whether a pipeline change, such as a unit or null bug, caused it", "Lower the alert threshold"],
    answer: 1,
    why: "Pipeline bugs look exactly like drift. Rule them out before retraining on broken data.",
  },
  keep: ["PSI = sum of (a - e) ln(a / e)", "Rule out pipeline bugs first", "Decide on performance, by segment"],
};

/* ---------- Identity and networks ---------- */

type Statement = readonly [effect: "Allow" | "Deny", actions: readonly string[], resources: readonly string[]];
const POLICY: readonly Statement[] = [
  ["Allow", ["s3:GetObject", "s3:ListBucket"], ["arn:aws:s3:::reports", "arn:aws:s3:::reports/*"]],
  ["Allow", ["s3:*"], ["arn:aws:s3:::scratch/*"]],
  ["Deny", ["s3:DeleteObject"], ["arn:aws:s3:::*"]],
  ["Deny", ["s3:*"], ["arn:aws:s3:::reports/salaries/*"]],
];
const REQUESTS: readonly (readonly [string, string])[] = [
  ["s3:GetObject", "arn:aws:s3:::reports/2026/q3.csv"],
  ["s3:GetObject", "arn:aws:s3:::reports/salaries/2026.csv"],
  ["s3:PutObject", "arn:aws:s3:::reports/2026/q3.csv"],
  ["s3:PutObject", "arn:aws:s3:::scratch/tmp.parquet"],
  ["s3:DeleteObject", "arn:aws:s3:::scratch/tmp.parquet"],
  ["ec2:StartInstances", "arn:aws:ec2:us-east-1:111122223333:instance/i-0abc"],
];
const wildcard = (pattern: string, s: string) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`).test(s);
const evaluate = (action: string, resource: string) => {
  let allowedBy: number | null = null;
  for (const [n, [effect, actions, resources]] of POLICY.entries()) {
    const hit = actions.some((a) => wildcard(a.toLowerCase(), action.toLowerCase())) && resources.some((r) => wildcard(r, resource));
    if (hit && effect === "Deny") return { allow: false, why: `explicit deny, statement ${n + 1}` };
    if (hit && allowedBy === null) allowedBy = n + 1;
  }
  return allowedBy ? { allow: true, why: `statement ${allowedBy}` } : { allow: false, why: "nothing allows it" };
};
const shortArn = (arn: string) => arn.replace("arn:aws:s3:::", "").replace(/^arn:aws:ec2:.*instance\//, "EC2 instance ");
const ipToInt = (ip: string) => ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);
const cidrRange = (block: string) => {
  const [ip, prefix] = block.split("/");
  const size = 2 ** (32 - Number(prefix));
  const start = Math.floor(ipToInt(ip!) / size) * size;
  return [start, start + size - 1] as const;
};
const VPC = "10.20.0.0/16";
const [vpcLo, vpcHi] = cidrRange(VPC);
const SUBNET = "10.20.32.0/20";
const [subLo, subHi] = cidrRange(SUBNET);
const IP_IN = "10.20.37.14";
const IP_OUT = "10.20.48.1";
const intToIp = (n: number) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
const overlaps = (block: string) => {
  const [lo, hi] = cidrRange(block);
  return lo <= vpcHi && vpcLo <= hi;
};

const identity: Film = {
  slug: "cloud-networking-iam",
  hook: "A role can read reports. Can it read the salaries file in the same bucket? The answer depends on one rule.",
  map: [
    ["A building pass listing your rooms", "Identity policies", "IdCard"],
    ["A 'nobody enters' sign on one door", "Explicit deny", "ShieldAlert"],
    ["Street addresses grouped by block", "CIDR networks", "Network"],
  ],
  scenes: [
    scene("Explicit deny wins", () => {
      const t = table("pl", ["#", "effect", "actions", "resources"], POLICY.map(([e, a, r], i) => [i + 1, e, a.join(", "), r.map(shortArn).join(", ")]), { x: 150, y: 150, w: [50, 90, 270, 250], rh: 40, size: 16 });
      return [
        ["A policy is a list of statements, each an effect, some actions and some resources. This role may read reports, do anything in scratch, never delete anything, and never touch the salaries folder.", t.draw({ cell: { "0,1": "good", "1,1": "good", "2,1": "bad", "3,1": "bad" } })],
        ["Evaluation ignores order. Any matching explicit deny wins. Otherwise at least one matching allow is needed. With no match at all, the answer is deny.", [t.draw({ cell: { "0,1": "good", "1,1": "good", "2,1": "bad", "3,1": "bad" } }), chips("rule", 480, 400, ["1. any matching deny: denied", "2. else any matching allow: allowed", "3. else: denied by default"], { size: 15, hot: { 0: "bad", 1: "good", 2: "muted" } })]],
      ];
    }),
    scene("Six requests", () => {
      const results = REQUESTS.map(([a, r]) => evaluate(a, r));
      const t = table("rq", ["action", "resource", "decision"], REQUESTS.map(([a, r], i) => [a, shortArn(r), `${results[i]!.allow ? "ALLOW" : "DENY"}: ${results[i]!.why}`]), { x: 90, y: 150, w: [200, 300, 290], rh: 42, size: 15 });
      const tones = Object.fromEntries(results.map((r, i) => [i, (r.allow ? "good" : r.why.startsWith("explicit") ? "bad" : "muted") as Tone]));
      const upto = (n: number) => t.draw({ rows: range(0, n - 1), hot: Object.fromEntries(Object.entries(tones).filter(([k]) => Number(k) < n)) });
      return [
        ["Reading a quarterly report matches statement 1: allowed. The salaries file matches statement 1 as well, but statement 4 explicitly denies it, and deny wins.", upto(2)],
        ["Writing a report matches no statement, so it is denied by default. Writing to scratch matches s3:* in statement 2: allowed.", upto(4)],
        ["Deleting from scratch matches the allow in statement 2 and the deny in statement 3: denied. Starting a virtual machine matches nothing at all. Least privilege means granting only what is needed, to roles with short-lived credentials.", upto(6)],
      ];
    }),
    scene("Addresses in CIDR blocks", () => {
      const X0 = 110;
      const W = 740;
      const span = 2 * (vpcHi - vpcLo + 1);
      const X = (ip: number) => X0 + ((ip - vpcLo) / span) * W;
      const top: Draw = [
        rect("vpc", X(vpcLo), 170, X(vpcHi + 1) - X(vpcLo), 50, { c: "brand", look: "soft", r: 8 }),
        text("vpct", X(vpcLo + 16_384), 187, VPC, { size: 16, wt: 700, a: "m", c: "brand" }),
        text("vpcn", X(vpcLo + 16_384), 206, `${int(vpcHi - vpcLo + 1)} addresses`, { size: 13, wt: 600, a: "m", c: "brand" }),
        rect("next", X(vpcHi + 1), 170, X(vpcHi + 1) - X(vpcLo), 50, { look: "dash", r: 8 }),
        text("nextt", X(vpcHi + 1 + (vpcHi - vpcLo) / 2), 195, "10.21.0.0/16", { size: 15, wt: 600, a: "m", c: "muted" }),
        [vpcLo, vpcLo + 32_768, vpcHi + 1, vpcHi + 65_536].map((v, i) => text(`tk${i}`, X(v), 238, intToIp(v), { size: 13, a: i === 3 ? "e" : "m", c: "muted", mono: true })),
      ];
      const zLo = ipToInt("10.20.24.0");
      const zHi = ipToInt("10.20.56.0");
      const Z = (ip: number) => X0 + ((ip - zLo) / (zHi - zLo)) * W;
      const zoom: Draw = [
        text("zt", X0, 300, "zoomed in: 10.20.24.0 to 10.20.56.0", { size: 14, wt: 600, c: "muted" }),
        rect("zb", X0, 318, W, 44, { look: "line", r: 8 }),
        rect("sub", Z(subLo), 318, Z(subHi + 1) - Z(subLo), 44, { c: "good", look: "soft", r: 8 }),
        text("subt", Z((subLo + subHi) / 2), 340, `${SUBNET}: ${intToIp(subLo)} to ${intToIp(subHi)}`, { size: 14, wt: 700, a: "m", c: "good" }),
        line("ipa", [Z(ipToInt(IP_IN)), 366, Z(ipToInt(IP_IN)), 392], { c: "good", sw: 3 }),
        text("ipat", Z(ipToInt(IP_IN)), 406, `${IP_IN}: inside`, { size: 14, wt: 700, a: "m", c: "good" }),
        line("ipb", [Z(ipToInt(IP_OUT)), 366, Z(ipToInt(IP_OUT)), 392], { c: "bad", sw: 3 }),
        text("ipbt", Z(ipToInt(IP_OUT)) + 8, 406, `${IP_OUT}: outside`, { size: 14, wt: 700, a: "s", c: "bad" }),
      ];
      const half = cidrRange("10.20.128.0/17");
      const peer: Draw = [
        rect("ov", X(half[0]), 164, X(half[1] + 1) - X(half[0]), 62, { c: "bad", look: "dash", r: 10, sw: 3 }),
        text("ovt", X((half[0] + half[1]) / 2), 150, `10.20.128.0/17: ${overlaps("10.20.128.0/17") ? "overlaps" : "clear"}`, { size: 15, wt: 700, a: "m", c: "bad" }),
        text("okt", X(vpcHi + 1 + (vpcHi - vpcLo) / 2), 150, `10.21.0.0/16: ${overlaps("10.21.0.0/16") ? "overlaps" : "no overlap"}`, { size: 15, wt: 700, a: "m", c: "good" }),
      ];
      return [
        [`${VPC} fixes the first 16 of 32 bits, leaving ${int(vpcHi - vpcLo + 1)} addresses. Split into /24 subnets, that is 256 subnets of 256 addresses, 251 usable on AWS, which reserves 5 in each.`, top],
        [`The /20 block ${SUBNET} spans ${intToIp(subLo)} to ${intToIp(subHi)}. ${IP_IN} falls inside; ${IP_OUT} sits just past the end.`, [top, zoom]],
        ["Before peering two networks, check for overlap. 10.20.128.0/17 is the top half of this network, so it overlaps and routing would break. 10.21.0.0/16 starts right after it: no overlap. Keep managed services on private endpoints too.", [top, peer]],
      ];
    }),
  ],
  spot: {
    see: ["Access rules for cloud resources", "A permission that should not exist", "Networks that must be peered or segmented"],
    use: "Least-privilege policies, deny-wins evaluation and non-overlapping CIDR plans",
    how: ["Grant roles, not long-lived keys", "Allow only the actions and resources needed", "Use explicit deny for guardrails", "Plan CIDR blocks that never overlap"],
  },
  check: {
    q: "Statement 1 allows s3:GetObject on reports/*. Statement 4 denies s3:* on reports/salaries/*. Can the role read reports/salaries/2026.csv?",
    options: ["Yes: statement 1 comes first", "No: an explicit deny overrides any allow", "Only with a resource-based policy"],
    answer: 1,
    why: "Statement order does not matter. Any matching explicit deny wins over every allow.",
  },
  keep: ["Explicit deny beats any allow", "No allow means deny", "/16 = 65,536 addresses; never overlap peers"],
};

/* ---------- Infrastructure as code ---------- */

type Res = Record<string, string | number>;
const IAC_STATE: Record<string, Res> = {
  "bucket.raw": { type: "bucket", versioning: "no", public: "no", team: "data" },
  "vm.etl": { type: "vm", size: "large", count: 2, team: "data" },
  "vm.legacy": { type: "vm", size: "small", count: 1, team: "" },
};
const IAC_ACTUAL: Record<string, Res> = { ...IAC_STATE, "vm.etl": { ...IAC_STATE["vm.etl"]!, count: 4 } };
const IAC_DESIRED: Record<string, Res> = {
  "bucket.raw": { type: "bucket", versioning: "yes", public: "no", team: "data" },
  "vm.etl": { type: "vm", size: "medium", count: 3, team: "data" },
  "bucket.exports": { type: "bucket", versioning: "yes", public: "yes", team: "data" },
};
const IAC_PRICES: Record<string, number> = { bucket: 25, small: 30, medium: 60, large: 120 };
const resDiff = (a: Res, b: Res) => Object.entries(b).filter(([k, v]) => a[k] !== v).map(([k, v]) => `${k} ${a[k]} -> ${v}`);
const iacPlan = (() => {
  const lines: { sign: "+" | "~" | "-"; text: string }[] = [];
  for (const name of [...new Set([...Object.keys(IAC_ACTUAL), ...Object.keys(IAC_DESIRED)])].sort()) {
    const was = IAC_ACTUAL[name];
    const want = IAC_DESIRED[name];
    if (!was) lines.push({ sign: "+", text: `+ ${name}` });
    else if (!want) lines.push({ sign: "-", text: `- ${name}` });
    else if (resDiff(was, want).length) lines.push({ sign: "~", text: `~ ${name}: ${resDiff(was, want).join(", ")}` });
  }
  return lines;
})();
const planCount = (sign: string) => iacPlan.filter((l) => l.sign === sign).length;
const monthly = (rs: Record<string, Res>) => Object.values(rs).reduce((n, r) => n + (r.type === "bucket" ? IAC_PRICES.bucket! : Number(r.count) * IAC_PRICES[String(r.size)]!), 0);
const policyProblems = (rs: Record<string, Res>) =>
  Object.entries(rs).flatMap(([name, r]) => [...(r.public === "yes" ? [`${name}: buckets must not be public`] : []), ...(!r.team ? [`${name}: missing team tag`] : [])]);
const drifted = Object.keys(IAC_STATE).flatMap((name) => resDiff(IAC_STATE[name]!, IAC_ACTUAL[name]!).map((d) => `${name} ${d}`));

const iac: Film = {
  slug: "iac-cost",
  hook: "Someone resized a server by hand last Friday. Will your next deploy notice, and will it tell you what it costs?",
  map: [
    ["A shopping list for the block tower", "Declarative code", "FileText"],
    ["A block moved while you were away", "Drift", "Shuffle"],
    ["Checking the list before building", "Plan, policy and cost review", "ClipboardCheck"],
  ],
  scenes: [
    scene("Code, state and reality", () => {
      const describe = (r: Res | undefined) => (!r ? "(none)" : r.type === "bucket" ? `${r.public === "yes" ? "public" : "private"}, versioning ${r.versioning}` : `${r.count} x ${r.size}`);
      const names = ["bucket.raw", "vm.etl", "vm.legacy", "bucket.exports"];
      const t = table("st", ["resource", "code says", "last apply", "cloud now"], names.map((n) => [n, describe(IAC_DESIRED[n]), describe(IAC_STATE[n]), describe(IAC_ACTUAL[n])]), { x: 95, y: 160, w: [170, 230, 180, 190], rh: 44, size: 16 });
      return [
        ["Infrastructure as code keeps three pictures: the code you want, the state file recorded at the last apply, and what actually exists in the cloud.", t.draw({ cols: { 1: "brand" } })],
        [`Refresh first. Someone scaled vm.etl from ${IAC_STATE["vm.etl"]!.count} to ${IAC_ACTUAL["vm.etl"]!.count} machines by hand in the console: drift. The code says ${IAC_DESIRED["vm.etl"]!.count}.`, t.draw({ cols: { 1: "brand" }, hot: { 1: "accent" }, cell: { "1,3": "bad", "1,2": "muted" } })],
      ];
    }),
    scene("Read the plan", () => {
      const lines = [`drift: ${drifted[0]} (changed outside code)`, ...iacPlan.map((l) => l.text), `Plan: ${planCount("+")} to add, ${planCount("~")} to change, ${planCount("-")} to destroy.`];
      const c = code("pl", lines, { y: 150, w: 760, lang: "text", title: "terraform plan, after refresh" });
      const idx = (sign: string) => iacPlan.flatMap((l, i) => (l.sign === sign ? [i + 1] : []));
      const sel = (sign: string, tone: Tone) => Object.fromEntries(idx(sign).map((i) => [i, tone]));
      return [
        [`The plan compares refreshed reality with the code. ${planCount("+")} resource to add: the exports bucket.`, c.draw({ hot: { 0: "accent", ...sel("+", "good") } })],
        [`${planCount("~")} to change in place: turn on versioning for the raw bucket, and resize vm.etl to ${IAC_DESIRED["vm.etl"]!.count} medium machines, which also undoes the manual change.`, c.draw({ hot: { ...sel("+", "good"), ...sel("~", "accent") } })],
        [`${planCount("-")} to destroy: vm.legacy, no longer in the code. Reviewers read destroys and replacements first, especially for anything that holds data.`, c.draw({ hot: { ...sel("+", "good"), ...sel("~", "accent"), ...sel("-", "bad"), [lines.length - 1]: "brand" } })],
      ];
    }),
    scene("Policy and cost, before apply", () => {
      const before = monthly(IAC_ACTUAL);
      const after = monthly(IAC_DESIRED);
      const problems = policyProblems(IAC_DESIRED);
      const fixed2 = { ...IAC_DESIRED, "bucket.exports": { ...IAC_DESIRED["bucket.exports"]!, public: "no" } };
      const checks = (passed: boolean): Draw => [
        text("pct", 80, 150, "policy as code, on the plan", { size: 15, wt: 600, c: "muted" }),
        box("p1", 80, 168, 400, 54, "no public buckets", { sub: passed ? "pass" : `fail: ${problems[0]?.split(":")[0]}`, c: passed ? "good" : "bad", size: 16, subSize: 14 }),
        box("p2", 80, 234, 400, 54, "every resource has a team tag", { sub: "pass", c: "good", size: 16, subSize: 14 }),
        text("pv", 280, 318, passed ? "apply allowed" : "apply blocked", { size: 19, wt: 700, a: "m", c: passed ? "good" : "bad" }),
      ];
      const b = bars("ct", { x: 560, y: 190, w: 330, h: 200, max: 600, labels: ["today", "after this plan"], fmt: (v) => `USD ${int(v)}`, size: 15, title: "monthly cost estimate" });
      return [
        [`Policy as code runs on the plan, before anything changes. Rule one: no public buckets. bucket.exports is public, so the apply is blocked.`, checks(policyProblems(IAC_DESIRED).length === 0)],
        [`Fix the bucket and the check passes. The cost estimate sits beside the diff: USD ${int(before)} a month today, USD ${int(after)} after, mostly from resizing vm.etl and removing vm.legacy.`, [checks(policyProblems(fixed2).length === 0), b.draw([before, after], { hot: { 0: "muted", 1: "good" } })]],
        ["After review, CI applies exactly that plan, with short-lived credentials and a lock on the state file, so two applies cannot race.", [checks(true), b.draw([before, after], { hot: { 0: "muted", 1: "good" } }), chip("ap", 280, 400, "apply: the reviewed plan, state locked", { c: "brand", size: 15 })]],
      ];
    }),
  ],
  spot: {
    see: ["Cloud resources changed by hand", "Infrastructure changes without review", "Surprise bills after a deploy"],
    use: "Declarative IaC with plans, policy as code and cost estimates in review",
    how: ["Refresh, then plan on every pull request", "Run policy checks on the plan", "Show the monthly cost change", "Apply only the reviewed plan, with a state lock"],
  },
  check: {
    q: "The code declares 3 machines, the state file says 2, and the cloud has 4. What will the plan do after refresh?",
    options: ["Add 1 machine", "Remove 1 machine, back to the declared 3", "Nothing: the state file is the truth"],
    answer: 1,
    why: "The plan compares refreshed reality (4) with the code (3), so it scales down by one and fixes the drift.",
  },
  keep: ["Plan = refreshed reality vs code", "Policy and cost checks run on the plan", "Apply exactly what was reviewed"],
};

/* ---------- Managed AI services ---------- */

const API_PER_M = 1;
const GPU_HOUR = 2.5;
const TOKENS_PER_SEC = 2_500;
const UTILIZATION = 0.5;
const MIN_INSTANCES = 2;
const OPS_PER_MONTH = 3_750;
const PER_INSTANCE = Math.floor(TOKENS_PER_SEC * UTILIZATION * 3600 * HOURS);
const apiCost = (tokens: number) => (tokens / 1e6) * API_PER_M;
const selfHost = (tokens: number) => {
  const n = Math.max(MIN_INSTANCES, Math.ceil(tokens / PER_INSTANCE));
  return { n, cost: n * GPU_HOUR * HOURS + OPS_PER_MONTH };
};
const breakEven = (() => {
  let first: number | null = null;
  let lastApi = 0;
  for (const step of range(1, 500)) {
    const tokens = step * 1e8;
    if (selfHost(tokens).cost < apiCost(tokens)) first ??= tokens;
    else lastApi = tokens;
  }
  return { first: first ?? 0, lastApi };
})();
const SMALL_SHARE = 0.7;
const SMALL_PRICE = 0.1;
const blended = SMALL_SHARE * SMALL_PRICE + (1 - SMALL_SHARE) * API_PER_M;

const managedAi: Film = {
  slug: "managed-ai-services",
  hook: "Your app sends a billion tokens a month to a model API. Would running your own GPUs be cheaper?",
  map: [
    ["Taking a taxi", "A hosted model API", "Car"],
    ["Buying a car", "Self-hosting", "Wrench"],
    ["A bike for short trips", "Routing to a small model", "Bike"],
  ],
  scenes: [
    scene("Taxi or car", () => {
      const p = plot({ id: "mc", x: 130, y: 160, w: 700, h: 230, xd: [0, 16], yd: [0, 18_000], xl: "billions of tokens a month", yl: "USD a month" });
      const axes = p.axes({ xt: [0, 4, 8, 12, 16], yt: [[0, "0"], [6000, "6,000"], [12_000, "12,000"], [18_000, "18,000"]] });
      const api = p.series("api", [[0, 0], [16, apiCost(16e9)]], { c: "brand", label: "API: USD 1 per million", dx: -60, dy: -14 });
      const stairs: [number, number][] = [];
      let prev: number | null = null;
      for (const step of range(0, 160)) {
        const t = step / 10;
        const c = selfHost(Math.max(t, 0.001) * 1e9).cost;
        if (prev !== null && c !== prev) stairs.push([t, prev]);
        stairs.push([t, c]);
        prev = c;
      }
      const self = p.series("self", stairs, { c: "accent", label: "self-hosted", dx: -20, dy: -14 });
      const at1 = [p.dot("a1", 1, apiCost(1e9), { c: "brand", r: 7, label: `USD ${int(apiCost(1e9))}`, dx: 12, dy: 18, a: "s" }), p.dot("s1", 1, selfHost(1e9).cost, { c: "accent", r: 7, label: `USD ${int(selfHost(1e9).cost)}`, dx: 12, dy: -12, a: "s" })];
      const marks = [p.vline("be1", breakEven.first / 1e9, { c: "good", label: `${fixed(breakEven.first / 1e9, 1)}B`, dx: -20 }), p.vline("be2", breakEven.lastApi / 1e9, { c: "good", label: `${fixed(breakEven.lastApi / 1e9, 1)}B`, dx: 20 })];
      return [
        [`A hosted API charges per token: nothing when idle, a lot at volume. Here, a hypothetical ${API_PER_M} dollar per million tokens.`, [axes, api]],
        [`Self-hosting has a floor: ${MIN_INSTANCES} GPU instances for availability plus engineering time, USD ${int(selfHost(1).cost)} a month before the first token. At 1 billion tokens, the API costs USD ${int(apiCost(1e9))}.`, [axes, api, self, at1]],
        [`Each instance adds about ${fixed(PER_INSTANCE / 1e9, 2)} billion tokens a month, so cost climbs in steps. Self-hosting first wins at ${fixed(breakEven.first / 1e9, 1)} billion, loses again when a fourth instance is needed, and is always cheaper above ${fixed(breakEven.lastApi / 1e9, 1)} billion. All prices here are hypothetical.`, [axes, api, self, marks]],
      ];
    }),
    scene("Route by difficulty", () => {
      const g = graph(
        "rt",
        {
          req: { x: 110, y: 270, label: "requests" },
          router: { x: 300, y: 270, label: "router", sub: "task, length, tenant" },
          small: { x: 560, y: 180, label: "small model", sub: `${fixed(100 * SMALL_SHARE, 0)}%, USD ${fixed(SMALL_PRICE, 2)} per million` },
          large: { x: 560, y: 360, label: "large model", sub: `${fixed(100 * (1 - SMALL_SHARE), 0)}%, USD ${fixed(API_PER_M, 2)} per million` },
          evalq: { x: 815, y: 270, label: "evaluation", sub: "same quality bar" },
        },
        [["req", "router"], ["router", "small", "easy"], ["router", "large", "hard"], ["small", "evalq"], ["large", "evalq"]],
        { size: 16 },
      );
      return [
        ["A router looks at each request before choosing a model. Easy, high-volume work goes to a small model; hard requests go to a large one.", g.draw({ hide: ["evalq"], flow: ["router>small", "router>large"] })],
        [`Send ${fixed(100 * SMALL_SHARE, 0)} percent to a small model at a hypothetical ${fixed(100 * SMALL_PRICE, 0)} cents per million tokens, and the blended price falls to ${fixed(blended, 2)} dollars per million. Five billion tokens cost USD ${int(5000 * blended)} instead of USD ${int(5000 * API_PER_M)}.`, [g.draw({ hide: ["evalq"], hot: { small: "good" } }), chips("bl", 480, 455, [`blended: USD ${fixed(blended, 2)} per million`, `5B tokens: USD ${int(5000 * blended)}`], { size: 15, hot: { 0: "good", 1: "good" } })]],
        ["Routing only pays if quality holds. Evaluate both paths offline and online, and send traffic back to the large model when the small one misses the bar. Caching repeated prompts saves more.", g.draw({ hot: { evalq: "brand" }, hotEdges: { "small>evalq": "brand", "large>evalq": "brand" } })],
      ];
    }),
    scene("More than price", () => {
      const c = cards(
        "op",
        [
          { t: "Hosted API", s: "No idle cost and the fastest start. Data goes to the provider under its terms.", icon: "Cloud" },
          { t: "Provisioned throughput", s: "Reserved capacity for steady, predictable volume.", icon: "Gauge" },
          { t: "Managed endpoint", s: "Your custom or open-weights model; the cloud runs the servers.", icon: "Server" },
          { t: "Self-hosted", s: "vLLM or TGI on your own GPUs: the most control and the most operations work.", icon: "Cpu" },
        ],
        { y: 150, h: 200, size: 17, subSize: 14 },
      );
      return [
        ["Price is one axis. The options form a ladder from least to most control: hosted API, provisioned throughput, a managed endpoint, or your own servers.", c.draw()],
        ["Also weigh latency and throughput, where data may go, how much you need to customize, and who is on call when it breaks.", [c.draw({ hot: { 0: "brand", 3: "accent" } }), chips("ax", 480, 410, ["latency", "data rules", "customization", "on-call burden"], { size: 15, tone: "brand", hot: [0, 1, 2, 3] })]],
      ];
    }),
  ],
  spot: {
    see: ["A growing model API bill", "Strict data-residency rules", "Many easy requests mixed with a few hard ones"],
    use: "A cost model at expected volume, plus routing and evaluation",
    how: ["Price API cost per token at real volume", "Include the self-hosting floor: instances and people", "Route easy requests to a small model", "Keep evaluating both paths"],
  },
  check: {
    q: "At 1 billion tokens a month, the API costs USD 1,000 and self-hosting USD 7,350. Why is self-hosting so expensive here?",
    options: ["GPUs are priced per token", "Two always-on instances and operations time are a fixed floor", "Open-weights models are slower"],
    answer: 1,
    why: "Self-hosting pays for instances and people even when idle, so it only wins at high, steady volume.",
  },
  keep: ["APIs: pay per token, zero idle cost", "Self-hosting: a fixed floor, then steps", "Route easy work to small models; keep evaluating"],
};

export const cloud: Film[] = [canary, cloudBasics, featureStore, kubernetes, drift, identity, iac, managedAi];
