/** Storyboards: Python and R, complexity, recursion, testing, Git, data frames, vectors and derivatives. */
import { arrow, bars, box, cells, chip, code, dot, fixed, graph, lanes, lerp, line, note, num, plot, range, rect, scene, stack, stat, steps, sweep, table, tank, text, treeLayout, type TreeSpec } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const pythonR: Film = {
  slug: "python-r-idioms",
  hook: "Two kitchens, one recipe. Where does each language keep its tools?",
  map: [
    ["The steps of the recipe", "Split, count, sort, take k", "ListOrdered"],
    ["The drawer called Counter", "Python: a dict of counts", "Braces"],
    ["The drawer called table", "R: tabulated factor levels", "Table"],
  ],
  scenes: [
    scene("Split, count, sort, take three", () => {
      const words = "the cat and the hat and the bat".split(" ");
      const uniq = ["the", "cat", "and", "hat", "bat"];
      const count = (w: string, n = words.length) => words.slice(0, n).filter((v) => v === w).length;
      const sorted = ["the", "and", "bat", "cat", "hat"];
      const token = (i: number, o = 1): Draw => chip(`t${i}`, 128 + i * 100, 140, words[i]!, { size: 18, w: 88, o });
      const tally = (order: string[], n: number, keep = 5): Draw =>
        uniq.map((w) => {
          const pos = order.indexOf(w);
          const c = count(w, n);
          const o = pos < keep ? 1 : 0.25;
          return [text(`w${w}`, 250, 215 + pos * 46, w, { size: 19, wt: 600, a: "e", o }), rect(`b${w}`, 266, 200 + pos * 46, c * 120, 30, { c: pos < keep && keep < 5 ? "good" : "brand", look: "solid", r: 5, o }), text(`c${w}`, 276 + c * 120, 215 + pos * 46, c, { size: 18, wt: 700, o })];
        });
      return [
        ["The task: print the three most frequent words. First, split the sentence into words. Eight of them.", words.map((_, i) => token(i))],
        ["Then count. Walk along the words, and add one to the right bar each time. The appears three times, and appears twice, the others once.", steps(...[1, 2, 4, 6, 8].map((n) => [words.map((_, i) => token(i, i < n ? 0.35 : 1)), tally(uniq, n)]))],
        ["Then sort: highest count first, and alphabetical order for ties. Without that second rule, bat, cat and hat could come out in any order.", [words.map((_, i) => token(i, 0.35)), tally(sorted, 8)]],
        ["Finally keep the first three. Split, count, sort, take k. You will use these four moves in almost every data task.", [words.map((_, i) => token(i, 0.35)), tally(sorted, 8, 3), note("the 3, and 2, bat 1", "good", 486)]],
      ];
    }),
    scene("The same move in two languages", () => {
      const t = table("t", ["move", "Python", "R"], [["split", "s.split()", 'strsplit(s, " ")[[1]]'], ["count", "Counter(words)", "table(words)"], ["sort", "sorted(d, key=...)", "order(-n, names(n))"], ["take k", "items[:3]", "head(items, 3)"], ["filter", 'df[df["x"] > 0]', "df[df$x > 0, ]"]], { x: 120, y: 130, w: [130, 270, 320], rh: 50, size: 18 });
      return [
        ["Now put the two languages next to each other. The move is the same in every row, only the name of the tool changes.", steps(...range(1, 5).map((n) => t.draw({ rows: range(0, n - 1), hot: [n - 1], tone: "accent" })))],
        ["So when you translate, do not translate word by word. Say which move the code makes, then reach for that move in the other language.", [t.draw({ cols: { 1: "brand", 2: "violet" } }), note("Translate the move, not the syntax")]],
      ];
    }),
    scene("Two traps when you switch", () => {
      const xs = ["a", "b", "c", "d"];
      const py = cells("p", xs, { x: 330, y: 170, cell: 72, h: 60, gap: 8, size: 22, index: true });
      const r = cells("r", xs, { x: 330, y: 320, cell: 72, h: 60, gap: 8, size: 22, index: true, base: 1 });
      const names: Draw = [text("pn", 300, 200, "Python", { size: 20, wt: 700, a: "e", c: "brand" }), text("rn", 300, 350, "R", { size: 20, wt: 700, a: "e", c: "violet" })];
      return [
        ["Trap one: Python counts from zero, R counts from one. The second item is x at one in Python, and x at two in R.", [names, py.draw({ hot: { 1: "brand" } }), r.draw({ hot: { 1: "violet" } }), text("pc", 680, 200, "xs[1]  →  b", { size: 19, mono: true }), text("rc", 680, 350, "xs[2]  →  b", { size: 19, mono: true })]],
        ["Trap two: minus one. In Python it means the last item. In R it means everything except the first. Same symbol, completely different result, and no error message.", [names, py.draw({ hot: { 3: "good" } }), r.draw({ hot: { 1: "good", 2: "good", 3: "good" }, dim: [0] }), text("pc", 680, 200, "xs[-1]  →  d", { size: 19, mono: true }), text("rc", 680, 350, "xs[-1]  →  b c d", { size: 19, mono: true }), note("Check index code by hand when you port it", "bad")]],
      ];
    }),
  ],
  spot: {
    see: ["Count things and show the most common ones", "Port a script between Python and R", "Output must be identical on every run"],
    use: "Split, count, sort with a tie-break, take k",
    how: ["counts = Counter(text.split())", "top = sorted(", "    counts.items(),", "    key=lambda kv: (-kv[1], kv[0]),", ")[:k]"],
    code: true,
  },
  check: {
    q: "Counter.most_common(3) returns the, and, cat. Your colleague's R code returns the, and, bat. Who is wrong?",
    options: ["Python has a bug", "Nobody: the tie at count 1 was never decided", "R counts differently"],
    answer: 1,
    why: "Bat, cat and hat all appear once. Without a tie-break, each tool picks its own order. Sort by count, then by word, and both agree.",
  },
  keep: ["Split, count, sort, take k covers most small data tasks", "Always decide what happens with ties", "Index base and negative indexes differ between the two"],
};

const bigO: Film = {
  slug: "big-o-complexity",
  hook: "If your data gets a thousand times bigger, does your code get a thousand times slower?",
  map: [
    ["Reading every page", "Linear search: O(n)", "BookOpen"],
    ["Opening the middle", "Compare with the middle element", "ScanSearch"],
    ["Throwing away half the book", "Halving: O(log n)", "Scissors"],
  ],
  scenes: [
    scene("Throw away half, every time", () => {
      const a = cells("a", range(0, 9), { y: 190, cell: 68, gap: 8, size: 23 });
      const view = (lo: number, hi: number, mid: number, k: number, say: string, tone: Tone = "brand"): Draw => [a.draw({ hot: { ...Object.fromEntries(range(lo, hi).map((i) => [i, "muted"])), [mid]: tone } as Record<number, Tone>, dim: [...range(0, lo - 1), ...range(hi + 1, 9)] }), a.pointer(mid, "middle", tone, { key: "mid" }), stat("n", 480, 350, String(k), k === 1 ? "comparison" : "comparisons", tone), note(say, tone)];
      return [
        ["We look for nine in a sorted list of ten numbers. Open the middle: four. Too small. So everything up to four can be thrown away at once.", steps(view(0, 9, 4, 1, "4 < 9: drop the left half"), view(5, 9, 4, 1, "4 < 9: drop the left half"))],
        ["Look at the middle of what is left: seven. Too small again. Then eight.", steps(view(5, 9, 7, 2, "7 < 9: drop the left half"), view(8, 9, 8, 3, "8 < 9: drop the left half"))],
        ["And there is nine, after four comparisons. Reading from the start would have taken ten.", view(9, 9, 9, 4, "Found after 4 steps instead of 10", "good")],
      ];
    }),
    scene("Small numbers hide the difference", () => {
      const t = table("t", ["n", "linear", "binary"], [[10, 10, 4], [100, 100, 7], [1000, 1000, 10], [10000, 10000, 14]], { x: 80, y: 140, w: [110, 120, 120], rh: 46, size: 19 });
      const p = plot({ x: 540, y: 130, w: 340, h: 270, xd: [0, 100], yd: [0, 100], xl: "n", yl: "steps" });
      const log = (x: number) => (x < 1 ? 0 : Math.log2(x) + 1);
      return [
        ["Now let the list grow. With ten items, nobody cares: ten steps or four.", [t.draw({ rows: [0] }), p.axes({ xt: [0, 50, 100], yt: [0, 50, 100] }), p.fn("lin", (x) => x, { c: "bad", to: 10 }), p.fn("log", log, { c: "good", to: 10 })]],
        ["Multiply the data by a thousand. Linear search takes a thousand times longer. Binary search goes from four steps to fourteen.", steps(...[2, 3, 4].map((n, i) => { const to = [40, 70, 100][i]!; return [t.draw({ rows: range(0, n - 1), hot: [n - 1], tone: "accent" }), p.axes({ xt: [0, 50, 100], yt: [0, 50, 100] }), p.fn("lin", (x) => x, { c: "bad", to, ...(i === 2 ? { label: "O(n)", at: 74, dx: -34 } : {}) }), p.fn("log", log, { c: "good", to, ...(i === 2 ? { label: "O(log n)", at: 78 } : {}) })]; }))],
        ["That is what Big-O describes. Not how many seconds something takes, but how the work grows when the input grows.", [t.draw({ cols: { 1: "bad", 2: "good" } }), p.axes({ xt: [0, 50, 100], yt: [0, 50, 100] }), p.fn("lin", (x) => x, { c: "bad", label: "O(n)", at: 74, dx: -34 }), p.fn("log", log, { c: "good", label: "O(log n)", at: 78 }), note("Big-O is about growth, not about seconds")]],
      ];
    }),
    scene("The ladder of growth", () => {
      const names = ["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)"];
      const vals = ["1", "10", "1,000", "10,000", "1,000,000", "more than atoms in the universe"];
      const eg = ["look up a hash key", "binary search", "one loop", "sort", "loop inside a loop", "try every subset"];
      const width = [0.02, 0.06, 0.24, 0.36, 0.7, 1];
      const tones: Tone[] = ["good", "good", "brand", "brand", "accent", "bad"];
      const row = (i: number): Draw => [
        text(`n${i}`, 170, 140 + i * 52, names[i]!, { size: 19, wt: 700, a: "e", c: tones[i]! }),
        rect(`b${i}`, 186, 122 + i * 52, width[i]! * 420, 36, { c: tones[i]!, look: "soft", r: 6 }),
        text(`v${i}`, 196 + (i > 3 ? 0 : width[i]! * 420), 140 + i * 52, vals[i]!, { size: 16, wt: 600 }),
        text(`e${i}`, 640, 140 + i * 52, eg[i]!, { size: 16, c: "muted" }),
      ];
      return [
        ["These are the steps you will meet most often, with the work for one thousand items. Constant and logarithmic are almost free.", steps(...[1, 2].map((n) => range(0, n - 1).map(row)))],
        ["Linear and n log n are fine for millions of items. A loop inside a loop already means a million steps for a thousand items.", steps(...[3, 4, 5].map((n) => range(0, n - 1).map(row)))],
        ["And anything exponential stops working at around thirty items. In an interview, name your step on this ladder before you write code.", [range(0, 5).map(row), text("cap", 186, 452, "work for n = 1,000 (bars not to scale)", { size: 14, c: "muted" })]],
      ];
    }),
  ],
  spot: {
    see: ["The interviewer asks: what if the input is a million?", "Nested loops over the same data", "The input is sorted, or can be sorted once"],
    use: "Count how often the inner line runs",
    how: ["One loop over n items: O(n)", "A loop inside a loop: O(n²)", "Halving each step: O(log n)", "Drop constants, keep the fastest-growing term"],
  },
  check: {
    q: "You check 20 names against an unsorted list of a million. What is the best plan?",
    options: ["Sort the list, then binary search 20 times", "Put the list in a hash set, then look up 20 names", "Scan the list once for each name"],
    answer: 1,
    why: "Building the set is one pass, O(n), and each lookup is O(1) on average. Sorting costs O(n log n) before you even start.",
  },
  keep: ["Ask how the work grows, not how long it takes", "Halving is powerful: a million items need 20 steps", "State time and space, and which case you mean"],
};

const fibSpec = (n: number, path: string): TreeSpec => ({ id: path, label: `f(${n})`, ...(n > 1 ? { kids: [fibSpec(n - 1, `${path}l`), fibSpec(n - 2, `${path}r`)] } : {}) });
const recursion: Film = {
  slug: "recursion-call-stack",
  hook: "How can a function call itself without going around in circles forever?",
  map: [
    ["Opening the next doll", "Calling with a smaller input", "Box"],
    ["The tiniest doll", "The base case", "Baby"],
    ["Passing the count back out", "Returning up the call stack", "Undo2"],
  ],
  scenes: [
    scene("Calls pile up, then answers come back", () => {
      const s = stack("s", { x: 150, base: 420, w: 260, h: 56, gap: 8, title: "call stack", size: 19 });
      const src = code("c", ["def sum_to(n):", "    if n == 0:", "        return 0", "    return n + sum_to(n - 1)"], { x: 520, y: 150, w: 370, size: 17 });
      const wait = (n: number): [string, string, string] => [`sum_to(${n})`, n === 0 ? "base case" : `waiting for sum_to(${n - 1})`, `k${n}`];
      return [
        ["To add the numbers up to three, the function asks a smaller question first: what is the sum up to two? Until that answer comes, it has to wait on the stack.", [src.draw({ hot: [3] }), s.draw([wait(3)], { hot: [0] })]],
        ["That call asks for the sum up to one, and that one asks for zero. Four calls are now open, and each one remembers where it stopped.", steps([src.draw({ hot: [3] }), s.draw([wait(3), wait(2)], { hot: [1] })], [src.draw({ hot: [3] }), s.draw([wait(3), wait(2), wait(1)], { hot: [2] })], [src.draw({ hot: [3] }), s.draw([wait(3), wait(2), wait(1), wait(0)], { hot: [3] })])],
        ["Zero is the base case. It answers directly, without calling anything. This is what stops the recursion.", [src.draw({ hot: { 1: "good", 2: "good" } }), s.draw([wait(3), wait(2), wait(1), wait(0)], { hot: { 3: "good" } }), chip("r", 600, 340, "returns 0", { c: "good", size: 18 })]],
        ["Now the stack unwinds. One plus zero is one. Two plus one is three. Three plus three is six. The last call to open is the first one to finish.", steps([src.draw({ hot: { 3: "good" } }), s.draw([wait(3), wait(2), wait(1)], { hot: { 2: "good" } }), chip("r", 600, 340, "1 + 0 = 1", { c: "good", size: 18 })], [src.draw({ hot: { 3: "good" } }), s.draw([wait(3), wait(2)], { hot: { 1: "good" } }), chip("r", 600, 340, "2 + 1 = 3", { c: "good", size: 18 })], [src.draw({ hot: { 3: "good" } }), s.draw([wait(3)], { hot: { 0: "good" } }), chip("r", 600, 340, "3 + 3 = 6", { c: "good", size: 18 })])],
      ];
    }),
    scene("When a call splits in two", () => {
      const lay = treeLayout(fibSpec(5, "r"), { x: 60, y: 136, w: 840, dy: 66 });
      const g = graph("f", lay.nodes, lay.edges, { round: true, r: 24, size: 14 });
      const twos = Object.entries(lay.nodes).filter(([, n]) => n.label === "f(2)").map(([k]) => k);
      const threes = Object.entries(lay.nodes).filter(([, n]) => n.label === "f(3)").map(([k]) => k);
      const b = bars("b", { x: 250, y: 150, w: 460, h: 230, max: 190, labels: ["naive recursion", "with a memo"], title: "Calls for fib(10)" });
      return [
        ["Fibonacci calls itself twice. Watch the tree for just five: fifteen calls.", steps(...range(0, 4).map((d) => g.draw({ show: Object.keys(lay.nodes).filter((k) => k.length <= d + 1) })))],
        ["Most of them are repeats. The value for three is worked out twice, the value for two three times. Each larger number makes this almost twice as bad.", [g.draw({ hot: { ...Object.fromEntries(twos.map((k) => [k, "bad"])), ...Object.fromEntries(threes.map((k) => [k, "accent"])) } }), note("Same question, same answer, computed again", "bad", 486)]],
        ["Store each answer the first time, and look it up afterwards. For ten, one hundred seventy-seven calls become nineteen. That small dictionary is called a memo.", [b.draw([177, 19], { hot: { 0: "bad", 1: "good" } }), note("Memo: from exponential to linear", "good")]],
      ];
    }),
    scene("The stack is not endless", () => {
      const s = (n: number, tone: Tone): Draw => [tank("t", 200, 130, 170, 280, n / 1000, { c: tone, label: "call stack" }), line("lim", [180, 132, 390, 132], { c: "bad", dash: true, sw: 2.5 }), text("limt", 402, 132, "limit: about 1,000 frames in Python", { size: 16, c: "bad", wt: 600 }), stat("d", 620, 250, Math.round(n).toLocaleString("en-US"), "open calls", tone)];
      return [
        ["Every open call needs memory. Go too deep, or forget the base case, and the stack fills up until the program stops with a recursion error.", sweep((u) => s(lerp(20, 1000, u), u > 0.85 ? "bad" : "brand"))],
        ["Python and R do not remove this cost for you. If the depth can reach thousands, use a loop, or keep your own stack in a list.", [box("a", 130, 170, 320, 170, "Depth is small and known", { sub: "Trees, divide and conquer: recursion reads best", icon: "ThumbsUp", c: "good" }), box("b", 510, 170, 320, 170, "Depth grows with the data", { sub: "Long lists, big graphs: use a loop or your own stack", icon: "TriangleAlert", c: "bad" })]],
      ];
    }),
  ],
  spot: {
    see: ["The problem contains a smaller copy of itself", "Trees, nested folders, nested JSON", "Split, solve each part, combine"],
    use: "Recursion with a clear base case",
    how: ["def solve(x):", "    if is_small(x):", "        return answer", "    part = solve(smaller(x))", "    return combine(x, part)"],
    code: true,
  },
  check: {
    q: "A recursive function has a base case for n == 0, but someone calls it with n = -1. What happens?",
    options: ["It returns 0", "It never reaches the base case and overflows the stack", "Python converts -1 to 0"],
    answer: 1,
    why: "Each call moves further away from zero. The base case must cover every input that can arrive, for example n <= 0.",
  },
  keep: ["Base case first, then a strictly smaller call", "Space cost is the depth of the stack", "Repeated subproblems? Add a memo"],
};

const bucketOf = (id: string) => [...id].reduce((n, ch, i) => n + ch.charCodeAt(0) * (i + 1), 0) % 100;
const testingSplits: Film = {
  slug: "testing-reproducibility",
  hook: "Why does your model score 91% today and 88% tomorrow, when nothing changed?",
  map: [
    ["Drawing names from a hat", "A random split: new teams each time", "Dices"],
    ["The last digit of a birthday", "A stable key", "Cake"],
    ["Always on the same team", "Bucket = hash(key) mod 100", "UserCheck"],
  ],
  scenes: [
    scene("The hat gives new teams every day", () => {
      const users = range(1, 8).map((i) => `00${i}`);
      const runs: number[][] = [[1, 5], [3, 6], [0, 6]];
      const row = (id: string, y: number, label: string, test: number[]): Draw => [text(`${id}l`, 200, y + 24, label, { size: 17, wt: 600, a: "e" }), users.map((u, i) => box(`${id}${i}`, 220 + i * 82, y, 74, 48, u, { size: 17, mono: true, ...(test.includes(i) ? { c: "accent" as const } : {}) }))];
      const fixedTest = users.flatMap((u, i) => (bucketOf(`user-${u}`) < 20 ? [i] : []));
      return [
        ["Here are eight users. The yellow ones go to the test set, chosen at random. Run it again on Tuesday, and other users are chosen. On Wednesday, others again.", steps(row("m", 130, "Monday", runs[0]!), [row("m", 130, "Monday", runs[0]!), row("t", 210, "Tuesday", runs[1]!)], [row("m", 130, "Monday", runs[0]!), row("t", 210, "Tuesday", runs[1]!), row("w", 290, "Wednesday", runs[2]!)])],
        ["Now your score moves although your model did not. Even worse, a user you trained on yesterday can be a test user today.", [row("m", 130, "Monday", runs[0]!), row("t", 210, "Tuesday", runs[1]!), row("w", 290, "Wednesday", runs[2]!), note("Different test set, different score, no real change", "bad")]],
        ["Decide by the user id instead. The rule looks only at the id, so every run, on every machine, in any row order, gives the same teams.", [row("m", 130, "Monday", fixedTest), row("t", 210, "Tuesday", fixedTest), row("w", 290, "Wednesday", fixedTest), note("Same key, same bucket, same team", "good")]],
      ];
    }),
    scene("From an id to a bucket", () => {
      const l = lanes("l", { t: [0, 100], lanes: [""], x: 90, w: 780, y: 292, lh: 92, labelW: 0 });
      const ids = range(1, 9).map((i) => `user-00${i}`);
      const base = (n: number): Draw => [l.base([0, 20, 40, 60, 80, 100]), l.span("test", 0, 0, 20, "", { c: "accent", h: 40 }), l.span("train", 0, 20, 100, "", { c: "brand", h: 40 }), text("tt", l.px(10), 285, "test", { size: 16, wt: 700, a: "m", c: "accent" }), text("tr", l.px(60), 285, "train", { size: 16, wt: 700, a: "m", c: "brand" }), ids.slice(0, n).map((id) => { const b = bucketOf(id); return [dot(`d${id}`, l.px(b), l.mid(0), 9, b < 20 ? "accent" : "brand"), text(`dt${id}`, l.px(b), l.mid(0) + 32, id.slice(-3), { size: 13, a: "m", mono: true })]; })];
      const calc = (id: string): Draw => [box("k", 100, 140, 170, 54, id, { c: "violet", mono: true, size: 18 }), arrow("a1", 278, 167, 336, 167, { c: "violet" }), box("h", 344, 140, 270, 54, "add up code × position", { size: 17 }), arrow("a2", 622, 167, 680, 167, { c: "violet" }), box("m", 688, 140, 170, 54, `mod 100 = ${bucketOf(id)}`, { c: bucketOf(id) < 20 ? "accent" : "brand", size: 18 })];
      return [
        [`Take user zero zero one. Turn each character into a number, combine them in a fixed way, and keep the last two digits. That gives bucket ${bucketOf("user-001")}, far above twenty, so this user is for training.`, steps(calc("user-001"), [calc("user-001"), base(1)])],
        [`User zero zero eight lands in bucket ${bucketOf("user-008")}, below twenty, so it goes to test. The rule is just a cut on a number line.`, [calc("user-008"), base(8)]],
        ["When new users arrive, they get their own bucket and nobody else moves. That is something a reshuffle can never promise.", [calc("user-009"), base(9), note("New rows never move old ones", "good", 486)]],
      ];
    }),
    scene("Tests keep the promise for you", () => {
      const t = (i: number, label: string, sub: string, state: "wait" | "ok" | "bad"): Draw => box(`t${i}`, 430, 128 + i * 96, 430, 78, label, { sub, icon: state === "bad" ? "CircleX" : state === "ok" ? "CircleCheck" : "Clock", at: "left", a: "s", size: 18, subSize: 15, ...(state === "wait" ? {} : { c: state === "ok" ? ("good" as const) : ("bad" as const) }) });
      const all = (a: ("wait" | "ok" | "bad")[]): Draw => [t(0, "Run it twice", "both runs give equal splits", a[0]!), t(1, "Shuffle the rows", "each id keeps its side", a[1]!), t(2, "Check the share", "test is close to 20% on a big sample", a[2]!)];
      const src = (hash: boolean): Draw => [code("c", hash ? ["def split(id):", "    b = bucket(id)", "    return b < 20"] : ["def split(id):", "    b = random() * 100", "    return b < 20"], { x: 60, y: 170, w: 310, size: 16 }).draw({ hot: { 1: hash ? "good" : "bad" } }), arrow("ar", 378, 220, 422, 220, { c: "muted" })];
      return [
        ["How do you keep this true next year, when somebody else edits the code? Write the promise as tests. Run twice, compare. Shuffle, compare. Check the share.", steps([src(true), all(["wait", "wait", "wait"])], [src(true), all(["ok", "wait", "wait"])], [src(true), all(["ok", "ok", "wait"])], [src(true), all(["ok", "ok", "ok"])])],
        ["Later, someone swaps the rule for a random number. The code still runs, but two tests turn red before it reaches anybody.", [src(false), all(["bad", "bad", "ok"]), note("A test is a promise that checks itself", "good", 452)]],
      ];
    }),
  ],
  spot: {
    see: ["Results change between runs without a reason", "The same user appears on both sides of a split", "New data arrives and the split must stay put"],
    use: "A pure function of a stable key",
    how: ["def side(key, test_pct=20):", "    b = stable_hash(key) % 100", "    if b < test_pct:", "        return 'test'", "    return 'train'"],
    code: true,
  },
  check: {
    q: "You set a random seed before splitting. Then 100 new rows are added. Is the old split still the same?",
    options: ["Yes, the seed fixes it", "No, the draws shift when the row count or order changes", "Only in R"],
    answer: 1,
    why: "A seed repeats the same draws for the same rows in the same order. Add rows and people change sides. A hash of the id does not care.",
  },
  keep: ["Same input, same output, every time", "Split by a stable key, never by row position", "Never use Python's built-in hash() for this: it is salted"],
};

const git: Film = {
  slug: "git-collaboration",
  hook: "Two people edit the same project at the same time. How does nobody lose their work?",
  map: [
    ["A photo of each finished step", "A commit: one snapshot", "Camera"],
    ["The sticky note on a photo", "A branch: a movable name", "StickyNote"],
    ["Comparing both sets of photos", "Merge or rebase", "GitMerge"],
  ],
  scenes: [
    scene("Four places your work can be", () => {
      const cols = ["Working tree", "Staging area", "Local history", "Remote"];
      const subs = ["what you see and edit", "what goes in the next photo", "your saved snapshots", "what the team can see"];
      const x = (c: number) => 56 + c * 218;
      const frame: Draw = cols.map((c, i) => [rect(`f${i}`, x(i), 150, 194, 230, { look: "ghost", r: 14 }), text(`t${i}`, x(i) + 97, 126, c, { size: 17, wt: 700, a: "m" }), text(`u${i}`, x(i) + 97, 400, subs[i]!, { size: 14, a: "m", c: "muted", w: 190 })]);
      const file = (id: string, col: number, row: number, label: string, c?: Tone): Draw => box(id, x(col) + 14, 168 + row * 66, 166, 52, label, { icon: "FileText", at: "left", size: 15, ...(c ? { c } : {}) });
      const cmd = (k: number, label: string): Draw => chip("cmd", (x(k) + 194 + x(k + 1)) / 2, 330, label, { c: "brand", mono: true, size: 14 });
      return [
        ["You changed two files. Right now, the changes exist only in your working folder.", [frame, file("a", 0, 0, "fix.py", "accent"), file("b", 0, 1, "notes.md", "accent")]],
        ["Git add puts a change on the stage. You can choose: only the fix goes into this snapshot, the notes can wait.", [frame, file("a", 1, 0, "fix.py", "brand"), file("b", 0, 1, "notes.md", "accent"), cmd(0, "git add")]],
        ["Git commit takes the photo and stores it in your history, with a message. It is still only on your machine.", [frame, file("a", 2, 0, "commit C", "good"), file("b", 0, 1, "notes.md", "accent"), cmd(1, "git commit")]],
        ["Git push sends it to the team. Now others can see it, review it, and build on it.", [frame, file("a", 2, 0, "commit C", "good"), file("a2", 3, 0, "commit C", "good"), file("b", 0, 1, "notes.md", "accent"), cmd(2, "git push")]],
      ];
    }),
    scene("A branch is only a label", () => {
      const g = graph("g", { A: { x: 170, y: 280 }, B: { x: 340, y: 280 }, C: { x: 520, y: 200 }, D: { x: 520, y: 360 } }, [["B", "A"], ["C", "B"], ["D", "B"]], { round: true, r: 32, size: 21 });
      const label = (id: string, name: string, node: "A" | "B" | "C" | "D", c: Tone, up = true): Draw => chip(id, g.nodes[node]!.x + (node === "C" || node === "D" ? 110 : 0), g.nodes[node]!.y + (node === "C" || node === "D" ? 0 : up ? -58 : 58), name, { c, icon: "Tag", size: 16 });
      return [
        ["Commits point back to their parents. A branch is just a sticky note on one of them. Here, main sits on B.", [g.draw({ hide: ["C", "D"] }), label("m", "main", "B", "brand")]],
        ["You start a feature branch and commit D. The feature label moves with you, and main stays where it was.", steps([g.draw({ hide: ["C", "D"] }), label("m", "main", "B", "brand"), label("f", "feature", "B", "accent", false)], [g.draw({ hide: ["C"], hot: { D: "accent" } }), label("m", "main", "B", "brand"), label("f", "feature", "D", "accent")])],
        ["If main has not moved, Git can simply slide its label forward to D. That is a fast-forward: no new commit needed.", [g.draw({ hide: ["C"], hot: { D: "good" } }), label("m", "main", "D", "brand"), chip("f", 630, 410, "feature", { c: "accent", icon: "Tag", size: 16 }), note("Fast-forward: the label just slides", "good")]],
        ["But if a teammate added C to main in the meantime, the two histories have split. Now both sides contain work that the other one is missing.", [g.draw({ hot: { C: "brand", D: "accent" } }), label("m", "main", "C", "brand"), label("f", "feature", "D", "accent"), note("Diverged: a slide is not possible any more", "bad")]],
      ];
    }),
    scene("Join the two lines of work", () => {
      const m = graph("m", { A: { x: 150, y: 210 }, B: { x: 290, y: 210 }, C: { x: 430, y: 150 }, D: { x: 430, y: 270 }, M: { x: 590, y: 210 } }, [["B", "A"], ["C", "B"], ["D", "B"], ["M", "C"], ["M", "D"]], { round: true, r: 27, size: 18 });
      const r = graph("r", { A: { x: 150, y: 250 }, B: { x: 290, y: 250 }, C: { x: 430, y: 250 }, D: { x: 570, y: 250, label: "D'" }, X: { x: 430, y: 370, label: "D" } }, [["B", "A"], ["C", "B"], ["D", "C"], ["X", "B"]], { round: true, r: 27, size: 18 });
      return [
        ["A merge creates one new commit with two parents. Both histories stay exactly as they happened. Safe, and the right choice for shared branches.", [m.draw({ hot: { M: "good" }, hotEdges: { "M>C": "good", "M>D": "good" } }), text("mt", 660, 190, "merge", { size: 24, wt: 700, c: "good" }), text("ms", 660, 226, "keeps both histories", { size: 17, c: "muted" })]],
        ["A rebase copies your commit on top of the latest main. The line is straight, but the copy is a new commit. So only rebase work that nobody else has yet.", [r.draw({ hot: { D: "accent" }, dim: ["X"], dimEdges: ["X>B"], hotEdges: { "D>C": "accent" } }), text("rt", 660, 230, "rebase", { size: 24, wt: 700, c: "accent" }), text("rs", 660, 266, "rewrites your commit", { size: 17, c: "muted" }), note("Shared branch: merge. Private branch: rebase is fine.", "good", 452)]],
      ];
    }),
  ],
  spot: {
    see: ["Main moved while you were working", "A change must be reviewed before it lands", "A bad commit is already public"],
    use: "Small branches, reviewed merges, reverts",
    how: ["Commit one idea at a time, check the staged diff", "Fetch first, then compare both histories", "Shared history: merge. Private commits: rebase is fine", "Undo in public with git revert, not by rewriting"],
  },
  check: {
    q: "You pushed a broken commit and teammates already pulled it. What is the safe fix?",
    options: ["git reset --hard, then force push", "git revert, which adds a commit that undoes it", "Delete the branch"],
    answer: 1,
    why: "Rewriting public history leaves everyone with a different past. A revert is a normal new commit that all can pull.",
  },
  keep: ["A commit is a snapshot, a branch is a label", "Nothing is shared until you push", "Never rewrite history that others already have"],
};

const orders: (string | number)[][] = [["ana", 30, "paid"], ["ben", 12.5, "paid"], ["ana", 20, "refunded"], ["cara", 55, "paid"], ["ben", 7.5, "paid"], ["ana", 10, "paid"]];
const dataframes: Film = {
  slug: "dataframe-wrangling",
  hook: "Six receipts, four customers, one question: who spent the most, and who bought nothing?",
  map: [
    ["Throwing out refunded receipts", "Filter rows", "Funnel"],
    ["One stack per person, added up", "Group and aggregate", "Layers"],
    ["Looking up the town", "Left join another table", "BookOpen"],
  ],
  scenes: [
    scene("Filter, then group", () => {
      const t = table("o", ["customer", "amount", "status"], orders, { x: 60, y: 130, w: [120, 100, 120], rh: 42, size: 17 });
      const g = table("g", ["customer", "orders", "revenue"], [["ana", 2, 40], ["ben", 2, 20], ["cara", 1, 55]], { x: 520, y: 172, w: [130, 100, 130], rh: 46, size: 18 });
      const tone: Record<number, Tone> = { 0: "brand", 5: "brand", 1: "accent", 4: "accent", 3: "violet" };
      return [
        ["Six orders. One of them was refunded, so it must not count. A filter keeps only the paid rows.", steps(t.draw(), t.draw({ hot: { 2: "bad" } }), t.draw({ rows: [0, 1, 3, 4, 5] }))],
        ["Now group by customer. Rows with the same name move together, like stacks of receipts.", t.draw({ rows: [0, 5, 1, 4, 3], hot: tone })],
        ["Then each stack becomes one row. Ana has two orders worth forty, Ben two worth twenty, Cara one worth fifty-five.", steps(...range(1, 3).map((n) => [t.draw({ rows: [0, 5, 1, 4, 3], hot: tone }), arrow("a", 416, 250, 508, 250, { c: "good", sw: 3 }), g.draw({ rows: range(0, n - 1), hot: { 0: "brand", 1: "accent", 2: "violet" } })]))],
      ];
    }),
    scene("The join decides who disappears", () => {
      const c = table("c", ["customer", "region"], [["ana", "EU"], ["ben", "US"], ["cara", "EU"], ["dev", "APAC"]], { x: 60, y: 140, w: [120, 90], rh: 44, size: 17, title: "customers" });
      const g = table("g", ["customer", "revenue"], [["ana", 40], ["ben", 20], ["cara", 55]], { x: 330, y: 140, w: [120, 100], rh: 44, size: 17, title: "per customer" });
      const j = table("j", ["customer", "region", "revenue"], [["ana", "EU", 40], ["ben", "US", 20], ["cara", "EU", 55], ["dev", "APAC", null]], { x: 600, y: 140, w: [110, 90, 100], rh: 44, size: 17, title: "joined" });
      return [
        ["We also need the region, which lives in another table. Dev is a customer, but has no orders.", [c.draw({ hot: { 3: "accent" } }), g.draw()]],
        ["An inner join keeps only names that appear on both sides. Dev silently vanishes, and nobody will ask why.", [c.draw({ dim: [3] }), g.draw(), j.draw({ rows: [0, 1, 2] }), note("Inner join: dev is gone without a warning", "bad")]],
        ["A left join keeps every customer. Dev has no match, so revenue is missing. Here, missing really means zero orders, so we fill it with zero on purpose.", steps([c.draw({ hot: { 3: "good" } }), g.draw(), j.draw({ hot: { 3: "good" } })], [c.draw({ hot: { 3: "good" } }), g.draw(), j.draw({ hot: { 3: "good" }, vals: { "3,2": 0 } }), note("Left join, then fill the gap deliberately", "good")])],
        ["Last step: sort by revenue. Cara, Ana, Ben, Dev. The question is answered, and all four customers are in the answer.", [c.draw(), g.draw(), j.draw({ rows: [2, 0, 1, 3], vals: { "3,2": 0 }, hot: { 2: "good" } }), note("Filter → group → join → sort", "good")]],
      ];
    }),
    scene("When a join doubles your money", () => {
      const l = table("l", ["customer", "revenue"], [["ana", 40], ["ben", 20]], { x: 70, y: 160, w: [120, 110], rh: 46, size: 18, title: "left: 60 in total" });
      const r = table("r", ["customer", "city"], [["ana", "Rome"], ["ana", "Milan"], ["ben", "Austin"]], { x: 370, y: 160, w: [120, 110], rh: 46, size: 18, title: "right: ana twice" });
      const o = table("x", ["customer", "revenue", "city"], [["ana", 40, "Rome"], ["ana", 40, "Milan"], ["ben", 20, "Austin"]], { x: 670, y: 160, w: [80, 80, 90], rh: 46, size: 16, title: "result: 100 in total" });
      return [
        ["One more trap. The right table has two rows for Ana, one per city. The join matches both of them.", [l.draw({ hot: { 0: "accent" } }), r.draw({ hot: { 0: "accent", 1: "accent" } })]],
        ["So Ana's forty appears twice, and the total jumps from sixty to one hundred. Check that keys are unique before you join, and compare row counts after.", [l.draw({ hot: { 0: "accent" } }), r.draw({ hot: { 0: "accent", 1: "accent" } }), o.draw({ hot: { 0: "bad", 1: "bad" } }), note("merge(..., validate='many_to_one') catches this", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["'Per customer', 'per day', 'by region'", "Two tables that share a key", "A total that suddenly looks too big or too small"],
    use: "Filter, group, join, sort",
    how: ["paid = df[df.status == 'paid']", "g = paid.groupby('customer')", "out = people.merge(g.sum(),", "    on='customer', how='left')", "out = out.fillna({'revenue': 0})"],
    code: true,
  },
  check: {
    q: "After joining orders to customers, you have more rows than orders. What is the most likely reason?",
    options: ["Some customers have no orders", "The customer key is duplicated on the right side", "Left joins always add rows"],
    answer: 1,
    why: "Each order matches every row with its key. Two rows for one customer means every order of that customer appears twice.",
  },
  keep: ["Filter first, so wrong rows never reach the sums", "Left join keeps everybody, inner join drops silently", "Count rows before and after every join"],
};

const linearAlgebra: Film = {
  slug: "linear-algebra-geometry",
  hook: "What do two arrows on paper have to do with search engines and neural networks?",
  map: [
    ["Three right, four up", "The vector [3, 4]", "ArrowRight"],
    ["A machine that stretches paper", "A matrix", "Cog"],
    ["Swapping the two machines", "AB is not BA", "Shuffle"],
  ],
  scenes: [
    scene("How similar are two arrows?", () => {
      const p = plot({ x: 90, y: 118, w: 340, h: 340, xd: [-6, 6], yd: [-6, 6] });
      const o: [number, number] = [p.px(0), p.py(0)];
      const base = Math.atan2(4, 3);
      const view = (deg: number, exact = false): Draw => {
        const a = base - (deg * Math.PI) / 180;
        const [vx, vy] = exact ? [4, 3] : [5 * Math.cos(a), 5 * Math.sin(a)];
        const cos = (3 * vx + 4 * vy) / 25;
        const tone: Tone = cos > 0.3 ? "good" : cos < -0.3 ? "bad" : "accent";
        return [
          line("ax", [p.x, o[1], p.right, o[1]], { c: "hair" }),
          line("ay", [o[0], p.y, o[0], p.bottom], { c: "hair" }),
          arrow("x", o[0], o[1], p.px(3), p.py(4), { c: "brand", sw: 4 }),
          text("xl", p.px(3) + 8, p.py(4) - 14, "x", { size: 20, wt: 700, c: "brand" }),
          arrow("y", o[0], o[1], p.px(vx), p.py(vy), { c: tone, sw: 4 }),
          text("yl", p.px(vx * 1.13), p.py(vy * 1.13), "y", { size: 20, wt: 700, a: "m", c: tone }),
          text("ct", 700, 170, "cosine similarity", { size: 17, a: "m", c: "muted" }),
          text("cv", 700, 220, fixed(cos), { size: 54, wt: 700, a: "m", c: tone }),
          line("scale", [540, 300, 860, 300], { c: "line", sw: 3 }),
          text("s1", 540, 326, "-1", { size: 15, a: "m", c: "muted" }), text("s2", 700, 326, "0", { size: 15, a: "m", c: "muted" }), text("s3", 860, 326, "1", { size: 15, a: "m", c: "muted" }),
          dot("sd", 700 + 160 * cos, 300, 10, tone),
          text("s4", 540, 350, "opposite", { size: 14, a: "m", c: "muted" }), text("s5", 700, 350, "unrelated", { size: 14, a: "m", c: "muted" }), text("s6", 860, 350, "same way", { size: 14, a: "m", c: "muted" }),
        ];
      };
      const deg0 = (Math.acos(24 / 25) * 180) / Math.PI;
      return [
        ["This arrow goes three right and four up. The second one goes four right and three up. They point almost the same way.", view(deg0, true)],
        ["Multiply matching numbers and add: three times four plus four times three is twenty-four. That is the dot product. Divide by both lengths, five and five, and you get zero point nine six.", [view(deg0, true), text("f1", 700, 400, "3·4 + 4·3 = 24", { size: 21, wt: 600, a: "m" }), text("f2", 700, 434, "24 / (5 · 5) = 0.96", { size: 21, wt: 600, a: "m", c: "good" })]],
        ["Turn the second arrow away and watch the number fall. At a right angle it is zero: nothing in common. Pointing backwards, it is minus one.", sweep((u) => view(lerp(deg0, 180, u)))],
        ["This is how search engines compare texts. Each text becomes a long arrow, and similar meanings point in similar directions.", [view(38), note("Cosine compares direction and ignores length", "good", 492)]],
      ];
    }),
    scene("A matrix moves the whole paper", () => {
      const p = plot({ x: 160, y: 116, w: 640, h: 320, xd: [-9, 7], yd: [-1, 7] });
      type M = [number, number, number, number];
      const apply = (m: M, [x, y]: readonly [number, number]): [number, number] => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];
      const A = (u: number): M => [1 + u, 0, 0, 1 - u / 2];
      const R = (u: number): M => { const t = (u * Math.PI) / 2; return [Math.cos(t), -Math.sin(t), Math.sin(t), Math.cos(t)]; };
      const mul = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
      const grid: Draw = [range(-9, 7).map((x) => line(`gx${x}`, [p.px(x), p.y, p.px(x), p.bottom], { c: "hair", sw: 1 })), range(-1, 7).map((y) => line(`gy${y}`, [p.x, p.py(y), p.right, p.py(y)], { c: "hair", sw: 1 })), line("ax", [p.x, p.py(0), p.right, p.py(0)], { c: "line" }), line("ay", [p.px(0), p.y, p.px(0), p.bottom], { c: "line" })];
      const view = (m: M, c: Tone, label: string): Draw => {
        const sq = ([[0, 0], [2, 0], [2, 2], [0, 2]] as const).flatMap((q) => { const [x, y] = apply(m, q); return [p.px(x), p.py(y)]; });
        const [vx, vy] = apply(m, [3, 4]);
        return [grid, { k: "line", id: "sq", pts: sq, stroke: c, sw: 2, closed: true, fill: c, fo: 0.18 }, arrow("v", p.px(0), p.py(0), p.px(vx), p.py(vy), { c, sw: 4 }), chip("lab", p.px(vx), p.py(vy) - 20, `[${num(vx, 1)}, ${num(vy, 1)}]`, { c, size: 15 }), text("st", 160, 462, label, { size: 18, wt: 600, c })];
      };
      const I: M = [1, 0, 0, 1];
      return [
        ["A matrix is a machine that moves every point of the paper at once. We follow one arrow, three four, and one little square.", view(I, "brand", "before: x = [3, 4]")],
        ["Machine A doubles every horizontal step and halves every vertical one. The arrow lands on six two.", sweep((u) => view(A(u), "brand", "A stretches: x becomes [6, 2]"))],
        ["Machine B turns the paper by ninety degrees. Now the arrow points to minus two, six.", sweep((u) => view(mul(R(u), A(1)), "accent", "then B turns: [-2, 6]"))],
        ["Start again, but turn first and stretch second. The arrow ends at minus eight, one point five. A different place! The order of the machines matters.", sweep((u) => (u < 0.45 ? view(R(u / 0.45), "violet", "other order: B turns first") : view(mul(A((u - 0.45) / 0.55), R(1)), "violet", "then A stretches: [-8, 1.5]")), 36)],
      ];
    }),
    scene("Check the shapes before the numbers", () => {
      const block = (id: string, x: number, y: number, w: number, h: number, label: string, sub: string, c: Tone): Draw => [rect(id, x, y, w, h, { c, r: 8 }), text(`${id}t`, x + w / 2, y + h / 2, label, { size: 24, wt: 700, a: "m" }), text(`${id}s`, x + w / 2, y + h + 20, sub, { size: 17, wt: 600, a: "m", c, mono: true })];
      return [
        ["A matrix with two rows and three columns takes three numbers in and gives two numbers out. The inner sizes must match, the outer sizes remain.", [block("A", 170, 180, 200, 140, "A", "2 × 3", "brand"), text("d", 400, 250, "·", { size: 40, a: "m" }), block("x", 440, 145, 70, 210, "x", "3 × 1", "accent"), text("e", 560, 250, "=", { size: 34, a: "m" }), block("y", 610, 180, 70, 140, "y", "2 × 1", "good"), note("(2 × 3) · (3 × 1) → (2 × 1)", "good")]],
        ["Most bugs in numerical code are shape bugs. Write the shapes next to every line, and you will find them before running anything.", [box("b1", 90, 170, 370, 170, "ValueError: shapes (32, 768) and (32, 768)", { sub: "The second one needs a transpose: (768, 32)", icon: "CircleX", c: "bad", size: 17 }), box("b2", 500, 170, 370, 170, "(32, 768) · (768, 32) → (32, 32)", { sub: "Every text compared with every other text", icon: "CircleCheck", c: "good", size: 17 })]],
      ];
    }),
  ],
  spot: {
    see: ["Compare texts, users or images by similarity", "A model multiplies inputs by weights", "An error message mentions shapes"],
    use: "Think in vectors, and write the shapes down",
    how: ["Similar direction: cosine similarity", "Size matters too: dot product", "Many comparisons at once: a matrix product", "Inner dimensions match, outer dimensions remain"],
  },
  check: {
    q: "You make a document twice as long by repeating it. Its word-count vector doubles. What happens to the cosine similarity with a query?",
    options: ["It doubles", "It stays the same", "It is cut in half"],
    answer: 1,
    why: "The arrow gets longer but keeps its direction, and cosine divides the length out. A raw dot product would have doubled.",
  },
  keep: ["Dot product: matching numbers multiplied, then added", "Cosine compares direction, dot product also sees length", "Matrix order matters: stretch then turn is not turn then stretch"],
};

const derivatives: Film = {
  slug: "derivatives-chain-rule",
  hook: "Turn a knob a tiny bit. How much does the cart at the other end move?",
  map: [
    ["Turning the knob a tiny bit", "A small change in w", "SlidersHorizontal"],
    ["The belt moves the cart", "Local derivatives in a chain", "Link"],
    ["Following both links", "Multiply along the chain", "X"],
  ],
  scenes: [
    scene("A derivative is a slope up close", () => {
      const f = (x: number) => x * x;
      const p = plot({ x: 110, y: 124, w: 520, h: 310, xd: [0, 3], yd: [0, 9], xl: "x", yl: "f(x) = x²" });
      const view = (h: number): Draw => {
        const m = (f(1 + h) - f(1)) / h;
        const y = (x: number) => 1 + m * (x - 1);
        const x2 = Math.min(3, 1 + (9 - 1) / m);
        return [p.axes({ xt: [0, 1, 2, 3], yt: [0, 3, 6, 9] }), p.fn("f", f, { c: "ink", sw: 3 }), p.series("sec", [[Math.max(0, 1 - 1 / m), y(Math.max(0, 1 - 1 / m))], [x2, y(x2)]], { c: "accent", sw: 3 }), p.dot("a", 1, 1, { c: "brand", r: 8 }), h > 0.02 ? p.dot("b", 1 + h, f(1 + h), { c: "accent", r: 8 }) : null, stat("m", 780, 200, fixed(m), "slope of the line", "accent", 46), stat("h", 780, 330, fixed(h), "distance h between the points", "muted", 30)];
      };
      return [
        ["Here is a curve. Take two points on it and draw a line through them. Its slope tells you how fast the curve rises between them.", view(1.6)],
        ["Now move the second point closer and closer. The line settles down, and its slope approaches exactly two. That limit is the derivative at this point.", sweep((u) => view(lerp(1.6, 0.01, 1 - (1 - u) ** 2)))],
        ["So a derivative answers one question: if I nudge the input a little, how many times larger is the change in the output? Here, twice.", [view(0.01), note("Nudge x by 0.01 and f moves by about 0.02", "brand", 500)]],
      ];
    }),
    scene("Follow the change through the chain", () => {
      const g = graph("c", { w: { x: 130, y: 190, label: "w = 1", w: 130, h: 62 }, p: { x: 480, y: 190, label: "p = 2w = 2", w: 170, h: 62 }, L: { x: 820, y: 190, label: "L = (p - 6)² = 16", w: 180, h: 62 } }, [["w", "p"], ["p", "L"]], { size: 18 });
      return [
        ["A tiny model. The weight w is one, the input is two, so the prediction is two. The target is six, so the squared error is sixteen.", steps(g.draw({ show: ["w"], hot: ["w"] }), g.draw({ show: ["w", "p"], hot: ["p"] }), g.draw({ hot: { L: "bad" } }))],
        ["How does the error react to the weight? Do not try to see it in one jump. Take one link at a time. If w moves by one, p moves by two.", [g.draw({ hotEdges: { "w>p": "accent" }, flow: ["w>p"], flowTone: "accent" }), chip("d1", 305, 270, "dp/dw = 2", { c: "accent", size: 18 })]],
        ["If p moves by one, the error moves by two times p minus six, which is minus eight.", [g.draw({ hotEdges: { "w>p": "accent", "p>L": "violet" }, flow: ["p>L"], flowTone: "violet" }), chip("d1", 305, 270, "dp/dw = 2", { c: "accent", size: 18 }), chip("d2", 650, 270, "dL/dp = 2(p - 6) = -8", { c: "violet", size: 18 })]],
        ["Now multiply the links. Two times minus eight is minus sixteen. This is the chain rule, and doing it backwards through millions of links is how neural networks learn.", [g.draw({ hotEdges: { "w>p": "accent", "p>L": "violet" } }), chip("d1", 305, 270, "dp/dw = 2", { c: "accent", size: 18 }), chip("d2", 650, 270, "dL/dp = 2(p - 6) = -8", { c: "violet", size: 18 }), text("r", 480, 370, "dL/dw = 2 · (-8) = -16", { size: 30, wt: 700, a: "m", c: "brand" }), note("Chain rule: multiply the local slopes")]],
      ];
    }),
    scene("Step against the slope", () => {
      const L = (w: number) => (2 * w - 6) ** 2;
      const p = plot({ x: 110, y: 124, w: 740, h: 300, xd: [-1.5, 7], yd: [0, 70], xl: "weight w", yl: "loss" });
      const walk = (lr: number, n: number) => { const out = [1]; for (let i = 0; i < n; i++) { const w = out[out.length - 1]!; out.push(w - lr * (8 * w - 24)); } return out; };
      const view = (ws: number[], c: Tone): Draw => [p.axes({ xt: [0, 1, 3, 5, 7], yt: [0, 16, 32, 64] }), p.fn("L", L, { c: "ink", sw: 2.5 }), p.series("path", ws.map((w) => [w, L(w)] as const), { c, sw: 2, dash: true }), ws.map((w, i) => p.dot(`p${i}`, w, L(w), { c, r: i === ws.length - 1 ? 10 : 6, o: i === ws.length - 1 ? 1 : 0.5 }))];
      const good = walk(0.1, 3);
      const bad = walk(0.3, 2);
      return [
        ["The slope is minus sixteen, so increasing w lowers the loss. Take a step against the slope: one plus zero point one times sixteen is two point six. The loss drops from sixteen to zero point six four.", steps(view(good.slice(0, 1), "good"), [view(good.slice(0, 2), "good"), note("w: 1 → 2.6   loss: 16 → 0.64", "good", 488)])],
        ["Repeat, and the steps get smaller by themselves, because the slope gets flatter near the bottom.", steps(view(good.slice(0, 3), "good"), view(good, "good"))],
        ["But with a learning rate three times larger, each step jumps over the valley and lands higher on the other side. The direction was right, the step was too big.", steps(view(bad.slice(0, 1), "bad"), view(bad.slice(0, 2), "bad"), [view(bad, "bad"), note("Learning rate 0.3: the loss grows", "bad", 488)])],
      ];
    }),
  ],
  spot: {
    see: ["'What happens to the output if I change this a bit?'", "A loss that must get smaller", "A formula built from several steps"],
    use: "Local slopes, multiplied along the path",
    how: ["Break the formula into small links", "Write the derivative of each link", "Multiply along a path, add over several paths", "Check with (f(w+h) - f(w-h)) / 2h"],
  },
  check: {
    q: "The gradient of the loss at the current weight is +5. Which way should the weight move?",
    options: ["Up", "Down", "It should stay"],
    answer: 1,
    why: "A positive slope means that a larger weight gives a larger loss. We step against the gradient, so the weight goes down.",
  },
  keep: ["A derivative is the slope when you zoom in", "Chain rule: multiply along the links", "The gradient gives the direction, the learning rate the step"],
};

export const foundations: Film[] = [pythonR, bigO, recursion, testingSplits, git, dataframes, linearAlgebra, derivatives];
