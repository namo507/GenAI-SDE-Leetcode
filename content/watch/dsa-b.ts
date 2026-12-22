/** Storyboards: stacks, trees, graphs, dynamic programming, search and shortest paths. */
import { box, cells, chip, chips, graph, line, matrix, note, plot, range, rect, scene, stack, steps, text, treeLayout, type TreeSpec } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const stacksHeaps: Film = {
  slug: "stacks-queues-heaps",
  hook: "Three boxes hold the same items. Which one do you get back first?",
  map: [
    ["A pile of plates", "A stack: last in, first out", "Layers"],
    ["The smallest player on top", "The root of a min-heap", "Trophy"],
    ["The weakest is pushed out", "Replace the root in O(log k)", "ArrowUpDown"],
  ],
  scenes: [
    scene("Same items in, different item out", () => {
      const tones: Record<string, Tone> = { "7": "brand", "2": "accent", "5": "violet" };
      const inOrder = ["7", "2", "5"];
      const item = (group: string, v: string, x: number, y: number, o = 1): Draw => box(`${group}${v}`, x, y, 84, 46, v, { c: tones[v]!, size: 21, o });
      const frame = (n: number, out: boolean): Draw => [
        ["Stack", "Queue", "Min-heap"].map((t, i) => [rect(`f${i}`, 70 + i * 290, 150, 240, 220, { r: 14, look: "ghost" }), text(`name${i}`, 190 + i * 290, 128, t, { size: 19, wt: 700, a: "m" })]),
        inOrder.slice(0, n).map((v, i) => [
          item("s", v, 148, out && v === "5" ? 400 : 306 - i * 54),
          item("q", v, 438, out && v === "7" ? 400 : 306 - (n - 1 - i) * 54),
          item("h", v, v === "2" ? (out ? 730 : 728) : v === "7" ? 664 : 792, v === "2" ? (out ? 400 : 186) : 270),
        ]),
        out ? [chip("os", 190, 470, "newest first", { c: "violet" }), chip("oq", 480, 470, "oldest first", { c: "brand" }), chip("oh", 770, 470, "smallest first", { c: "accent" })] : null,
      ];
      return [
        ["Put seven, then two, then five into three containers. The stack piles them up. The queue lines them up. The heap keeps the smallest one at the top.", steps(frame(1, false), frame(2, false), frame(3, false))],
        ["Now take one out of each. The stack returns five, the newest. The queue returns seven, the oldest. The heap returns two, the smallest. The rule for leaving is the whole difference.", frame(3, true)],
      ];
    }),
    scene("A stack matches brackets", () => {
      const run = (id: string, s: string, k: number, items: string[], say: string, tone: Tone): Draw => {
        const c = cells(id, [...s], { x: 110, y: 200, cell: 66, gap: 8, size: 28, mono: true });
        return [c.draw({ hot: { [k]: tone }, dim: range(0, k - 1) }), c.pointer(k, "read", tone), stack(`${id}k`, { x: 690, base: 390, w: 130, h: 48, title: "open brackets", size: 24 }).draw(items, { hot: items.length ? [items.length - 1] : [] }), note(say, tone)];
      };
      return [
        ["Read the string from left to right. An opening bracket goes on the stack. It is a promise that something must close later.", steps(run("a", "([]{})", 0, ["("], "Open: push it", "brand"), run("a", "([]{})", 1, ["(", "["], "Open: push it", "brand"))],
        ["A closing bracket must match the most recent open one, and that is exactly the item on top. Square matches square, so pop it. The same happens with the curly pair.", steps(run("a", "([]{})", 2, ["("], "Close: top matches, pop it", "good"), run("a", "([]{})", 3, ["(", "{"], "Open: push it", "brand"), run("a", "([]{})", 4, ["("], "Close: top matches, pop it", "good"))],
        ["The last bracket closes the first one. The stack is empty at the end, so the string is balanced.", run("a", "([]{})", 5, [], "Empty at the end: balanced", "good")],
        ["Now this one. A round bracket wants to close, but a square one is on top. The order is wrong, so we can stop right here.", run("b", "([)]", 2, ["(", "["], "Top is [ but we read ): not balanced", "bad")],
      ];
    }),
    scene("Keep the top 3 with a tiny heap", () => {
      const xs = [5, 1, 9, 3, 7, 9, 2];
      const a = cells("n", xs, { y: 128, cell: 62, gap: 8, size: 22 });
      const spot = [[480, 262], [390, 360], [570, 360]] as const;
      const heap = (keys: [string, number][], hot?: Tone): Draw => [
        line("e1", [462, 284, 408, 338], { c: "line" }),
        line("e2", [498, 284, 552, 338], { c: "line" }),
        keys.map(([k], i) => ({ ...{ k: "circle" as const, id: `h${k}`, x: spot[i]![0], y: spot[i]![1], r: 30, fill: i === 0 ? ("accent~" as const) : ("surface" as const), stroke: i === 0 ? (hot ?? ("accent" as const)) : ("line" as const), sw: i === 0 ? 3 : 1.5 }, ...{} })).map((m, i) => [m, text(`ht${keys[i]![0]}`, spot[i]![0], spot[i]![1], keys[i]![1], { size: 22, wt: 700, a: "m" })]),
        text("rt", 600, 262, "root = weakest of the three", { size: 16, c: "accent", wt: 600 }),
      ];
      const at = (i: number, tone: Tone): Draw => a.draw({ hot: { [i]: tone }, dim: range(0, i - 1) });
      return [
        ["You want the three largest numbers from a long stream. Keep only three, in a min-heap. The root is the weakest of your current best three.", [at(2, "brand"), heap([["1", 1], ["5", 5], ["9", 9]])]],
        ["Three arrives. It beats the root, one, so it takes that place. Then it sinks if a child is smaller. Here nothing is, so it stays.", [at(3, "good"), heap([["3", 3], ["5", 5], ["9", 9]]), note("3 > 1: replace the root", "good")]],
        ["Seven beats three, and the smaller child, five, moves up. Then the second nine beats five, and seven becomes the root.", steps([at(4, "good"), heap([["5", 5], ["7", 7], ["9", 9]]), note("7 > 3: replace, then sift down", "good")], [at(5, "good"), heap([["7", 7], ["9b", 9], ["9", 9]]), note("9 > 5: replace, then sift down", "good")])],
        ["Two arrives. It does not even beat the weakest, so we ignore it after a single comparison. The three largest are nine, nine and seven, and we only ever stored three numbers.", [at(6, "bad"), heap([["7", 7], ["9b", 9], ["9", 9]]), note("n items, heap of k: O(n log k) time, O(k) memory", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Matching or undoing the most recent thing", "Handling work strictly in arrival order", "The k largest, k smallest, or always the next smallest"],
    use: "Stack, queue or heap",
    how: ["Most recent first: a stack (list append and pop)", "Oldest first: a queue (collections.deque)", "Smallest first: a heap (heapq)", "Top k largest: a min-heap that never exceeds k items"],
  },
  check: {
    q: "You want the k largest values of a stream. Why a min-heap and not a max-heap?",
    options: ["Min-heaps are faster to build", "The root is the weakest kept value, so one comparison decides", "Max-heaps cannot hold duplicates"],
    answer: 1,
    why: "A newcomer only has to beat the smallest of the kept k. A min-heap keeps exactly that one at the root.",
  },
  keep: ["Stack for nesting, queue for order, heap for priority", "Top k largest needs a min-heap of size k", "Peek is O(1), push and pop are O(log n)"],
};

const bstTree: TreeSpec = { id: "50", kids: [{ id: "30", kids: [{ id: "20" }, { id: "40" }] }, { id: "70", kids: [{ id: "60" }, { id: "80" }] }] };
const trees: Film = {
  slug: "trees-bst-tries",
  hook: "Seven numbers, but only three questions to find any of them. What shape makes that work?",
  map: [
    ["Is it higher or lower?", "Compare, then go left or right", "ArrowUpDown"],
    ["Half of what is left disappears", "A whole subtree is skipped", "Scissors"],
    ["Following one letter at a time", "Walking down a trie", "Footprints"],
  ],
  scenes: [
    scene("Search follows one path", () => {
      const lay = treeLayout(bstTree, { x: 130, y: 150, w: 700, dy: 104 });
      const g = graph("t", lay.nodes, lay.edges, { round: true, r: 29, size: 19, directed: false });
      return [
        ["This is a binary search tree. For every node, everything on its left is smaller, and everything on its right is larger.", steps(g.draw(), g.draw({ hot: { "50": "brand", "20": "accent", "30": "accent", "40": "accent", "60": "good", "70": "good", "80": "good" } }))],
        ["Let us find sixty. Start at fifty. Sixty is larger, so it can only be on the right. The entire left side is gone, without looking at it.", [g.draw({ hot: ["50"], dim: ["30", "20", "40"], dimEdges: ["50>30", "30>20", "30>40"], hotEdges: ["50>70"] }), note("60 > 50: go right, skip three nodes")]],
        ["At seventy, sixty is smaller, so go left. And there it is, after three comparisons. The cost is the height of the tree, not the number of nodes.", [g.draw({ hot: { "50": "brand", "70": "brand", "60": "good" }, dim: ["30", "20", "40", "80"], dimEdges: ["50>30", "30>20", "30>40", "70>80"], hotEdges: ["50>70", "70>60"] }), note("3 comparisons = 3 levels", "good")]],
      ];
    }),
    scene("The shape decides the speed", () => {
      const balanced = treeLayout(bstTree, { x: 60, y: 150, w: 420, dy: 92 });
      const keys = ["20", "30", "40", "50", "60", "70", "80"];
      const chainNodes = Object.fromEntries(keys.map((k, i) => [k, { x: 560 + i * 50, y: 128 + i * 46 }]));
      const good = graph("b", balanced.nodes, balanced.edges, { round: true, r: 24, size: 16, directed: false });
      const bad = graph("c", chainNodes, keys.slice(0, -1).map((k, i) => [k, keys[i + 1]!] as [string, string]), { round: true, r: 20, size: 14, directed: false });
      return [
        ["Insert the numbers in a mixed order and the tree stays bushy: seven nodes in three levels. A million nodes would need only about twenty.", [good.draw({ hot: keys }), text("gt", 270, 420, "balanced: height about log₂ n", { size: 17, wt: 600, a: "m", c: "brand" })]],
        ["Insert the same numbers in sorted order and every one goes to the right. The tree becomes a chain, and search is as slow as a plain list. That is why databases and libraries use trees that rebalance themselves.", [good.draw({ hot: keys }), text("gt", 270, 420, "balanced: height about log₂ n", { size: 17, wt: 600, a: "m", c: "brand" }), bad.draw({ hot: Object.fromEntries(keys.map((k) => [k, "bad"])) }), text("bt", 650, 420, "sorted inserts: height n", { size: 17, wt: 600, a: "m", c: "bad" }), note("Same data, different height", "accent")]],
      ];
    }),
    scene("Reading a tree in order", () => {
      const lay = treeLayout(bstTree, { x: 170, y: 140, w: 620, dy: 82 });
      const g = graph("o", lay.nodes, lay.edges, { round: true, r: 25, size: 17, directed: false });
      const inOrder = ["20", "30", "40", "50", "60", "70", "80"];
      const level = ["50", "30", "70", "20", "40", "60", "80"];
      const view = (seq: string[], n: number, name: string, c: Tone): Draw => [g.draw({ hot: Object.fromEntries(seq.slice(0, n).map((k) => [k, c])) }), text("nm", 110, 420, name, { size: 16, wt: 700, c }), chips("sq", 560, 420, seq, { show: n, size: 16, tone: c })];
      return [
        ["Visit the left side, then the node, then the right side. This in-order walk gives the numbers in sorted order, for free.", steps(...range(1, 7).map((n) => view(inOrder, n, "in-order: left, node, right", "brand")))],
        ["Or go level by level with a queue. That is how you print a tree by depth, and it is the same idea as breadth-first search.", steps(...[1, 3, 7].map((n) => view(level, n, "level order: uses a queue", "accent")))],
      ];
    }),
    scene("A trie shares the beginning of words", () => {
      const spec: TreeSpec = { id: "root", label: "·", kids: [{ id: "c", kids: [{ id: "ca", label: "a", kids: [{ id: "car", label: "r", kids: [{ id: "cart", label: "t" }] }, { id: "cat", label: "t" }] }] }, { id: "d", kids: [{ id: "do", label: "o", kids: [{ id: "dog", label: "g" }] }] }] };
      const lay = treeLayout(spec, { x: 150, y: 128, w: 660, dy: 80 });
      const g = graph("r", lay.nodes, lay.edges, { round: true, r: 21, size: 17, directed: false });
      const all = Object.keys(lay.nodes);
      const words = (o: (w: string) => number): Draw => ["car", "cart", "cat", "do", "dog"].map((w) => text(`w-${w}`, lay.nodes[w]!.x + 30, lay.nodes[w]!.y, w, { size: 16, wt: 700, c: "good", o: o(w) }));
      return [
        ["For words, use a trie. Each step down adds one letter, and words with the same beginning share the same path. Car, cart and cat all start with the same two nodes.", [g.draw({ done: ["car", "cart", "cat", "do", "dog"] }), words(() => 1)]],
        ["To complete the prefix c a, walk two steps, then collect everything below: car, cart, cat. The cost depends on the letters you type, not on how many words are stored.", [g.draw({ hot: { c: "brand", ca: "brand", car: "good", cart: "good", cat: "good" }, dim: all.filter((k) => k.startsWith("d")), dimEdges: ["root>d", "d>do", "do>dog"], hotEdges: ["root>c", "c>ca"] }), words((w) => (w.startsWith("c") ? 1 : 0.28)), note("Prefix lookup: O(length of the prefix)", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Sorted data that also changes: insert, delete, range", "Nested or hierarchical data: menus, files, org charts", "Autocomplete or many words with common beginnings"],
    use: "Match the tree to the question",
    how: ["Search and ranges: a balanced search tree, O(log n)", "Exact match only: a hash map is simpler", "Prefix search: a trie, O(length of the word)", "Level by level: a queue. Whole subtrees: recursion"],
  },
  check: {
    q: "You insert 1, 2, 3, ... 1000 in that order into a plain binary search tree. How many steps to find 1000?",
    options: ["About 10", "About 500", "1000"],
    answer: 2,
    why: "Every new key goes to the right, so the tree is a chain of height 1000. A self-balancing tree would need about 10 steps.",
  },
  keep: ["Search cost is the height, so keep the tree balanced", "An in-order walk of a search tree is sorted", "A trie pays per letter, not per stored word"],
};

const mazeRows = ["S..#....", ".#.#.##.", ".#...#..", "...#...E"];
function mazeDistances(): (number | null)[][] {
  const dist: (number | null)[][] = mazeRows.map((r) => [...r].map(() => null));
  const queue: [number, number][] = [[0, 0]];
  dist[0]![0] = 0;
  while (queue.length) {
    const [r, c] = queue.shift()!;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const cell = mazeRows[r + dr]?.[c + dc];
      if (!cell || cell === "#" || dist[r + dr]![c + dc] !== null) continue;
      dist[r + dr]![c + dc] = dist[r]![c]! + 1;
      queue.push([r + dr, c + dc]);
    }
  }
  return dist;
}
const graphs: Film = {
  slug: "graph-traversal",
  hook: "Drop a pebble at the start of a maze. When does the ripple reach the exit?",
  map: [
    ["The pebble hits the water", "The source node", "Droplet"],
    ["The ripple grows by one step", "One BFS level in the queue", "Waves"],
    ["The first touch of the exit", "The shortest path length", "Flag"],
  ],
  scenes: [
    scene("The ripple finds the shortest way", () => {
      const dist = mazeDistances();
      const goal = dist[3]![7]!;
      const m = matrix("mz", dist, { y: 134, cw: 70, ch: 64, gap: 6, size: 20 });
      const view = (d: number): Draw => [
        m.draw({ vals: dist.map((row) => row.map((v) => (v !== null && v <= d ? v : null))), heat: (v) => 0.12 + 0.5 * (v / goal), hot: { "0,0": "accent", "3,7": "good", ...Object.fromEntries(dist.flatMap((row, r) => row.flatMap((v, c) => (v === d ? [[`${r},${c}`, "brand" as Tone]] : [])))) } }),
        mazeRows.map((row, r) => [...row].map((ch, c) => (ch === "#" ? rect(`w${r}${c}`, m.left(c), m.top(r), 70, 64, { c: "ink", look: "solid", r: 6, fo: 0.75 }) : null))),
        text("s", m.cx(0), m.top(0) - 14, "start", { size: 15, wt: 700, a: "m", c: "accent" }),
        text("e", m.cx(7), m.bottom + 16, "exit", { size: 15, wt: 700, a: "m", c: "good" }),
      ];
      return [
        ["Here is a maze. Dark cells are walls. Breadth-first search starts at zero and first visits every cell one step away.", steps(view(0), view(1))],
        ["Then every cell two steps away, then three, and so on. Nothing at distance five is touched before everything at distance four is done.", steps(...range(2, 6).map(view))],
        [`The ripple keeps growing until it touches the exit, at step ${goal}. Because it grows evenly, the first arrival is guaranteed to be the shortest one.`, steps(...range(7, goal).map(view), [view(goal), note(`Shortest path: ${goal} steps, each cell visited once`, "good")])],
      ];
    }),
    scene("Queue goes wide, stack goes deep", () => {
      const lay = treeLayout({ id: "A", kids: [{ id: "B", kids: [{ id: "D" }, { id: "E" }] }, { id: "C", kids: [{ id: "F" }, { id: "G" }] }] }, { x: 150, y: 140, w: 660, dy: 86 });
      const g = graph("q", lay.nodes, lay.edges, { round: true, r: 27, size: 18 });
      const bfs = [..."ABCDEFG"];
      const dfs = [..."ABDECFG"];
      const view = (seq: string[], n: number, name: string, c: Tone): Draw => [g.draw({ hot: Object.fromEntries(seq.slice(0, n).map((k) => [k, c])) }), text("nm", 100, 420, name, { size: 17, wt: 700, c }), chips("sq", 590, 420, seq, { show: n, size: 16, tone: c })];
      return [
        ["The visiting order depends on one thing only: where you keep the waiting nodes. A queue serves the oldest first, so the search spreads out level by level.", steps(...range(1, 7).map((n) => view(bfs, n, "queue → breadth first", "brand")))],
        ["Swap the queue for a stack, or use recursion, and the search dives to the bottom before it turns back. Use it to explore whole regions, find cycles, or try all paths.", steps(...range(1, 7).map((n) => view(dfs, n, "stack → depth first", "violet")))],
      ];
    }),
    scene("Dependencies: who can go first?", () => {
      const g = graph("k", { setup: { x: 110, y: 230, w: 122 }, install: { x: 290, y: 230, w: 122 }, build: { x: 470, y: 150, w: 122 }, lint: { x: 470, y: 320, w: 122 }, test: { x: 650, y: 150, w: 122 }, deploy: { x: 830, y: 230, w: 122 } }, [["setup", "install"], ["install", "build"], ["install", "lint"], ["build", "test"], ["test", "deploy"], ["lint", "deploy"]], { size: 17, h: 58 });
      const order = ["setup", "install", "build", "lint", "test", "deploy"];
      const preds: Record<string, string[]> = { setup: [], install: ["setup"], build: ["install"], lint: ["install"], test: ["build"], deploy: ["test", "lint"] };
      const view = (n: number): Draw => {
        const done = order.slice(0, n);
        const wait = (k: string) => preds[k]!.filter((p) => !done.includes(p)).length;
        const ready = order.filter((k) => !done.includes(k) && wait(k) === 0);
        return [g.draw({ done, hot: ready, sub: Object.fromEntries(order.map((k) => [k, done.includes(k) ? "done" : `waits for ${wait(k)}`])) }), text("ol", 100, 420, "order", { size: 15, wt: 700, c: "muted" }), chips("od", 540, 420, order, { show: n, size: 16, tone: "good" })];
      };
      return [
        ["Now a build pipeline. An arrow means: this must finish first. Count how many things each task is waiting for. Only setup waits for nothing, so it can run.", view(0)],
        ["Finish setup, and install drops to zero. Finish install, and build and lint are both ready. We take them one after the other.", steps(view(1), view(2), view(3))],
        ["Deploy waits for two tasks, so it comes last. If we ever run out of ready tasks while some are left, the graph has a cycle, and no valid order exists.", steps(view(4), view(5), [view(6), note("Remove what waits for nothing, repeat", "good")])],
      ];
    }),
  ],
  spot: {
    see: ["Fewest steps, moves or hops between two states", "Connected regions, islands, friends of friends", "Tasks with prerequisites, build order, course plans"],
    use: "Treat it as a graph and traverse it",
    how: ["Fewest unweighted steps: BFS with a queue", "Explore a whole region or detect cycles: DFS", "Order with prerequisites: topological sort", "Mark nodes as visited when you add them, not later"],
  },
  check: {
    q: "Moves between cells now cost different amounts of time. Is plain BFS still right for the fastest route?",
    options: ["Yes, BFS always finds the best path", "No, use Dijkstra, because fewer steps may cost more", "Only if you use a stack"],
    answer: 1,
    why: "BFS counts steps. With unequal costs, a longer path can be cheaper, so you must expand by total cost instead.",
  },
  keep: ["BFS with a queue gives shortest unweighted paths", "DFS with a stack or recursion explores whole regions", "Topological sort: repeatedly take what waits for nothing"],
};

function coinTable(coins: number[], amount: number) {
  const best: number[] = [0];
  const from: number[] = [0];
  for (let a = 1; a <= amount; a++) {
    best[a] = Infinity;
    from[a] = 0;
    for (const c of coins) if (c <= a && best[a - c]! + 1 < best[a]!) { best[a] = best[a - c]! + 1; from[a] = c; }
  }
  return { best, from };
}
const dynamicProgramming: Film = {
  slug: "dynamic-programming",
  hook: "What if you wrote down every small answer, so you never had to work it out twice?",
  map: [
    ["The note on step 0", "The base case", "StickyNote"],
    ["Reading a few notes below", "The recurrence", "Undo2"],
    ["Never redoing work", "Overlapping subproblems", "RefreshCw"],
  ],
  scenes: [
    scene("The same question, again and again", () => {
      const spec: TreeSpec = { id: "5", kids: [{ id: "4", kids: [{ id: "3a", label: "3", kids: [{ id: "2a", label: "2" }, { id: "1a", label: "1" }] }, { id: "2b", label: "2", kids: [{ id: "1b", label: "1" }, { id: "0a", label: "0" }] }] }, { id: "3b", label: "3", kids: [{ id: "2c", label: "2" }, { id: "1c", label: "1" }] }] };
      const lay = treeLayout(spec, { x: 110, y: 140, w: 740, dy: 84 });
      const g = graph("f", lay.nodes, lay.edges, { round: true, r: 25, size: 18 });
      return [
        ["We want the fewest coins that make five, using coins one and two. The last coin was a one or a two, so the answer depends on four and on three. And those depend on smaller amounts.", steps(g.draw({ show: ["5"] }), g.draw({ show: ["5", "4", "3b"] }), g.draw())],
        ["Look closely. The amount three is solved twice, two is solved three times, and it gets much worse as the amount grows. The tree explodes, but the number of different questions is tiny.", [g.draw({ hot: { "3a": "accent", "3b": "accent", "2a": "bad", "2b": "bad", "2c": "bad" } }), note("Only 6 different questions: amounts 0 to 5", "accent")]],
      ];
    }),
    scene("Fill the table once", () => {
      const coins = [1, 2, 5];
      const { best } = coinTable(coins, 11);
      const t = cells("b", best, { y: 230, cell: 62, gap: 7, size: 22, index: true, title: "best[a] = fewest coins for amount a, coins 1, 2, 5" });
      const view = (a: number): Draw => {
        const opts = coins.filter((c) => c <= a);
        const win = opts.reduce((w, c) => (best[a - c]! < best[a - w]! ? c : w), opts[0] ?? 1);
        return [
          t.draw({ show: a + 1, hot: a === 0 ? { 0: "accent" } : { [a]: "brand", ...Object.fromEntries(opts.map((c) => [a - c, c === win ? "good" : "muted"])) } as Record<number, Tone> }),
          opts.map((c, i) => [
            line(`arc${c}`, [t.x(a) - 4 + i * 4, t.bottom + 24, t.x(a) - 4 + i * 4, t.bottom + 44 + i * 26, t.x(a - c), t.bottom + 44 + i * 26, t.x(a - c), t.bottom + 26], { c: c === win ? "good" : "line", sw: c === win ? 3 : 2, arrow: true }),
          ]),
          a === 0 ? null : note(`best[${a}] = ${opts.length > 1 ? "min of " : ""}${opts.map((c) => `best[${a - c}] + 1`).join(", ")} = ${best[a]}`, "good", 486),
        ];
      };
      return [
        ["So write the answers down, from small to large. Zero cents needs zero coins. That is the base case.", view(0)],
        ["Three can come from two with a one-coin, or from one with a two-coin. Both cells are already filled, so we just read them, take the smaller, and add one.", steps(view(1), view(2), view(3))],
        ["At five, the five-coin reads cell zero and wins with a single coin. At ten, it reads cell five.", steps(view(5), view(10))],
        ["At eleven, the best is ten plus a one-coin: three coins in total. Every cell was computed once, from at most three earlier cells.", view(11)],
      ];
    }),
    scene("Why not just take the biggest coin?", () => {
      const coin = (id: string, v: number, x: number, y: number, c: Tone): Draw => [{ k: "circle", id, x, y, r: 36, fill: `${c}~`, stroke: c, sw: 2.5 }, text(`${id}t`, x, y, v, { size: 24, wt: 700, a: "m" })];
      return [
        ["Greedy sounds easier: always take the biggest coin that fits. With coins one, three and four, make six. Greedy takes four, then one, then one. Three coins.", [text("g", 130, 180, "greedy", { size: 20, wt: 700, c: "bad" }), coin("g1", 4, 330, 180, "bad"), coin("g2", 1, 430, 180, "bad"), coin("g3", 1, 530, 180, "bad"), text("gs", 640, 180, "= 6 with 3 coins", { size: 19, wt: 600 })]],
        ["The table finds three plus three. Two coins. The best first step was not the biggest one, and only checking every option reveals that.", [text("g", 130, 180, "greedy", { size: 20, wt: 700, c: "bad" }), coin("g1", 4, 330, 180, "bad"), coin("g2", 1, 430, 180, "bad"), coin("g3", 1, 530, 180, "bad"), text("gs", 640, 180, "= 6 with 3 coins", { size: 19, wt: 600 }), text("d", 130, 330, "table", { size: 20, wt: 700, c: "good" }), coin("d1", 3, 330, 330, "good"), coin("d2", 3, 430, 330, "good"), text("ds", 640, 330, "= 6 with 2 coins", { size: 19, wt: 600 }), note("Greedy commits early. DP compares all last steps.", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Count the ways, or find the min or max over choices", "The answer for n is built from answers for smaller n", "A brute-force recursion repeats the same arguments"],
    use: "Dynamic programming",
    how: ["Name the state: what does best[a] mean?", "Write the recurrence: the last choice made", "Set the base case, then fill in dependency order", "Store the choices to rebuild the solution"],
  },
  check: {
    q: "To count combinations (1+2 and 2+1 are the same), which loop goes on the outside?",
    options: ["The amounts", "The coins", "It makes no difference"],
    answer: 1,
    why: "With coins outside, each coin type is added in a fixed order, so each combination is counted once. Amounts outside would count orderings.",
  },
  keep: ["Overlapping subproblems plus optimal substructure means DP", "State, recurrence, base case, order: say these four", "Test greedy with a counterexample before trusting it"],
};

const weights = range(1, 10);
function loadDays(cap: number): number[][] {
  const days: number[][] = [[]];
  let sum = 0;
  for (const w of weights) {
    if (sum + w > cap) { days.push([]); sum = 0; }
    days[days.length - 1]!.push(w);
    sum += w;
  }
  return days;
}
const searchBacktrack: Film = {
  slug: "binary-search-backtracking",
  hook: "Can you find the right truck size without testing every size?",
  map: [
    ["Trying a medium truck", "Test the middle of the range", "Truck"],
    ["Too small, go bigger", "Move lo or hi, halve the range", "ArrowLeftRight"],
    ["Taking a piece off again", "Backtracking: undo and try next", "Undo2"],
  ],
  scenes: [
    scene("Search the answer, not the list", () => {
      const days = (c: number) => loadDays(c).length;
      const p = plot({ x: 120, y: 130, w: 720, h: 260, xd: [10, 55], yd: [0, 8], xl: "ship capacity", yl: "days needed" });
      const curve = range(10, 55).flatMap((c) => [[c, days(c)] as const, [c + 0.999, days(c)] as const]).filter(([c]) => c <= 55);
      const view = (lo: number, hi: number, mid: number | null, say: string, tone: Tone = "brand"): Draw => [
        rect("rng", p.px(lo), p.y, Math.max(6, p.px(hi) - p.px(lo)), p.h, { c: "brand", look: "soft", r: 4, stroke: "none", sw: 0 }),
        p.axes({ xt: [10, 15, 20, 30, 40, 50, 55], yt: [0, 2, 4, 6, 8] }),
        p.series("d", curve, { c: "ink", sw: 2.5 }),
        p.hline("lim", 5, { label: "limit: 5 days", c: "accent" }),
        mid === null ? null : [p.vline("mid", mid, { c: tone, dash: false, sw: 3 }), p.dot("md", mid, days(mid), { c: tone, r: 8 })],
        note(say, tone),
      ];
      return [
        ["We must ship ten boxes in five days, and we want the smallest ship. This curve shows the days needed for each capacity. It only goes down. Bigger ships never need more days.", [p.axes({ xt: [10, 15, 20, 30, 40, 50, 55], yt: [0, 2, 4, 6, 8] }), p.series("d", curve, { c: "ink", sw: 2.5 }), p.hline("lim", 5, { label: "limit: 5 days", c: "accent" })]],
        ["That means we can halve. Test the middle, thirty-two: two days, more than fast enough. So the answer is thirty-two or smaller, and the right half is gone.", steps(view(10, 55, 32, "capacity 32 needs 2 days: go smaller", "good"), view(10, 32, 32, "capacity 32 needs 2 days: go smaller", "good"))],
        ["Twenty-one works, fifteen works with exactly five days. Then twelve fails with six days, so we move the lower end up.", steps(view(10, 21, 21, "capacity 21 needs 3 days: go smaller", "good"), view(10, 15, 15, "capacity 15 needs 5 days: go smaller", "good"), view(13, 15, 12, "capacity 12 needs 6 days: go bigger", "bad"))],
        ["Fourteen fails too. Only fifteen is left. Five tests instead of forty-six.", steps(view(15, 15, 14, "capacity 14 needs 6 days: go bigger", "bad"), view(15, 15, 15, "Smallest capacity that works: 15", "good"))],
      ];
    }),
    scene("The yes or no check inside", () => {
      const u = 40;
      const tones: Tone[] = ["brand", "accent", "good", "violet", "sky", "bad"];
      const view = (cap: number, showDays: number): Draw => {
        const d = loadDays(cap);
        return [
          d.slice(0, showDays).map((load, i) => {
            let x = 200;
            return [text(`dl${i}`, 180, 146 + i * 50, `day ${i + 1}`, { size: 16, wt: 600, a: "e", c: i >= 5 ? "bad" : "muted" }), load.map((w) => { const el = box(`w${w}`, x, 126 + i * 50, w * u - 4, 40, String(w), { c: tones[i]!, size: 17 }); x += w * u; return el; })];
          }),
          line("cap", [200 + cap * u, 116, 200 + cap * u, 126 + Math.max(5, d.length) * 50], { c: "ink", dash: true, sw: 2 }),
          text("capt", 200 + cap * u + 10, 118, `capacity ${cap}`, { size: 15, wt: 600 }),
        ];
      };
      return [
        ["Each test is a simple greedy simulation. Load boxes in order until the next one would not fit, then start a new day. With capacity fifteen, day one takes boxes one to five.", steps(view(15, 1), view(15, 2))],
        ["Day two takes six and seven, and then eight, nine and ten each travel alone. Five days, so fifteen is enough.", steps(view(15, 3), view(15, 4), [view(15, 5), note("5 days: capacity 15 works", "good")])],
        ["With fourteen, box five no longer fits on day one. Everything shifts, and we end up with a sixth day.", [view(14, 6), note("6 days: capacity 14 is too small", "bad")]],
      ];
    }),
    scene("Backtracking: choose, explore, undo", () => {
      const spec: TreeSpec = { id: "r", label: "7", kids: [{ id: "2", label: "5", kids: [{ id: "22", label: "3", kids: [{ id: "222", label: "1" }, { id: "223", label: "0" }] }, { id: "23", label: "2" }] }, { id: "3", label: "4", kids: [{ id: "33", label: "1" }] }, { id: "6", label: "1" }, { id: "7", label: "0" }] };
      const lay = treeLayout(spec, { x: 90, y: 136, w: 780, dy: 92 });
      const pick: Record<string, string> = { "2": "+2", "22": "+2", "222": "+2", "223": "+3", "23": "+3", "3": "+3", "33": "+3", "6": "+6", "7": "+7" };
      const g = graph("bt", lay.nodes, lay.edges.map(([a, b]) => [a, b, pick[b]] as [string, string, string]), { round: true, r: 25, size: 19 });
      const seq = ["r", "2", "22", "222", "223", "23", "3", "33", "6", "7"];
      const bad = ["222", "23", "33", "6"];
      const ok = ["223", "7"];
      const view = (n: number): Draw => {
        const seen = seq.slice(0, n);
        return g.draw({ show: seen, hot: Object.fromEntries(seen.map((k) => [k, ok.includes(k) ? "good" : bad.includes(k) ? "bad" : k === seen[n - 1] ? "brand" : "muted"])) as Record<string, Tone> });
      };
      return [
        ["Second pattern. List every way to add up to seven with two, three, six and seven. Each circle shows what is still missing. Choose a two, then another two, then a third. One is missing, and nothing is that small.", steps(view(1), view(2), view(3), view(4))],
        ["Dead end. So undo the last choice and try the next number, three. Now zero is missing: two, two, three is a solution.", view(5)],
        ["Keep undoing and trying. We never go back to smaller numbers, so no combination appears twice, and we stop a branch as soon as a number is too big. The second solution is a single seven.", steps(view(6), view(8), view(9), [view(10), note("Solutions: 2 + 2 + 3 and 7", "good", 490)])],
      ];
    }),
  ],
  spot: {
    see: ["Smallest or largest value that still works", "Bigger is always at least as good: a yes/no switch point", "List all combinations, subsets or arrangements"],
    use: "Binary search on the answer, or backtracking",
    how: ["lo, hi = smallest, largest", "while lo < hi:", "    mid = (lo + hi) // 2", "    if works(mid): hi = mid", "    else: lo = mid + 1", "return lo"],
    code: true,
  },
  check: {
    q: "When is it safe to binary search over candidate answers?",
    options: ["When the input list is sorted", "When 'works' flips from no to yes once and stays yes", "When there are fewer than 1,000 candidates"],
    answer: 1,
    why: "Halving only works if everything above a working answer also works. The input order does not matter, the monotonic check does.",
  },
  keep: ["Monotonic yes/no question: binary search the answer", "Backtracking = choose, explore, undo, and prune early", "Test the greedy check on its own before the search"],
};

const shortestPaths: Film = {
  slug: "shortest-paths-union-find",
  hook: "Water spreads through pipes of different lengths. Which junction gets wet next?",
  map: [
    ["The nearest dry junction gets wet", "Pop the closest node from the heap", "Droplet"],
    ["Its time can never improve", "The node is final", "Lock"],
    ["Following hands to the leader", "find(): walk to the root", "Users"],
  ],
  scenes: [
    scene("Dijkstra: settle the closest node", () => {
      const g = graph("d", { A: { x: 110, y: 270 }, B: { x: 330, y: 160 }, C: { x: 330, y: 380 }, D: { x: 560, y: 160 }, E: { x: 560, y: 380 }, F: { x: 810, y: 270 } }, [["A", "B", "4"], ["A", "C", "2"], ["C", "B", "1"], ["B", "D", "5"], ["C", "D", "8"], ["C", "E", "10"], ["D", "E", "2"], ["D", "F", "6"], ["E", "F", "3"]], { round: true, r: 32, size: 20 });
      const view = (dist: string[], done: string[], cur: string | null, relax: string[], say: string, tone: Tone = "brand"): Draw => [
        g.draw({ label: Object.fromEntries([..."ABCDEF"].map((k, i) => [k, `${k}  ${dist[i]}`])), done, ...(cur ? { hot: [cur] } : {}), hotEdges: relax.map((e) => e), size: 18 } as Parameters<typeof g.draw>[0]),
        note(say, tone, 486),
      ];
      return [
        ["Numbers on the arrows are costs. We know A costs zero, and everything else is unknown. From A we can reach C for two and B for four.", steps(view(["0", "∞", "∞", "∞", "∞", "∞"], [], "A", [], "Start: only A is known"), view(["0", "4", "2", "∞", "∞", "∞"], [], "A", ["A>B", "A>C"], "Write down the first offers"))],
        ["The closest open node is C, at two. That value is final, because any detour would start with something larger. From C, B only costs three. That beats four, so we lower it.", view(["0", "3", "2", "10", "12", "∞"], ["A"], "C", ["C>B", "C>D", "C>E"], "C is final at 2, and B improves from 4 to 3")],
        ["B is next, at three. Through B, D drops from ten to eight. Then D offers E ten, and F fourteen.", steps(view(["0", "3", "2", "8", "12", "∞"], ["A", "C"], "B", ["B>D"], "B is final at 3, and D improves to 8"), view(["0", "3", "2", "8", "10", "14"], ["A", "C", "B"], "D", ["D>E", "D>F"], "D is final at 8, and E improves to 10"))],
        ["E is final at ten and improves F to thirteen. Now follow the best offers backwards, and you have the route: A, C, B, D, E, F.", [g.draw({ label: { A: "A  0", B: "B  3", C: "C  2", D: "D  8", E: "E  10", F: "F  13" }, done: [..."ABCDEF"], hotEdges: { "A>C": "good", "C>B": "good", "B>D": "good", "D>E": "good", "E>F": "good" } }), note("Cheapest route to F costs 13", "good", 486)]],
      ];
    }),
    scene("The one thing that breaks it", () => {
      const g = graph("n", { A: { x: 230, y: 260 }, B: { x: 640, y: 170 }, C: { x: 640, y: 370 } }, [["A", "B", "2"], ["A", "C", "5"], ["C", "B", "-4"]], { round: true, r: 38, size: 21 });
      return [
        ["Dijkstra trusts that costs never go down along the way. Give it a negative edge and that trust is broken. It settles B at two, and calls it final.", [g.draw({ label: { A: "A  0", B: "B  2", C: "C  5" }, done: ["A"], hot: ["B"], hotEdges: ["A>B"] }), note("B looks final at 2")]],
        ["But the route through C costs five minus four, which is one. Too late, B was already closed. With negative edges, use Bellman-Ford instead.", [g.draw({ label: { A: "A  0", B: "B  1?", C: "C  5" }, done: ["A"], hot: { B: "bad", C: "accent" }, hotEdges: { "A>C": "bad", "C>B": "bad" } }), note("Negative edge: Dijkstra gives a wrong answer", "bad")]],
      ];
    }),
    scene("Union-find: who is your leader?", () => {
      const spots = (m: Record<string, [number, number]>) => Object.fromEntries(Object.entries(m).map(([k, [x, y]]) => [k, { x, y }]));
      const flat: Record<string, [number, number]> = { "0": [150, 260], "1": [280, 260], "2": [410, 260], "3": [540, 260], "4": [670, 260], "5": [800, 260] };
      const draw = (pos: Record<string, [number, number]>, edges: [string, string][], hot: Partial<Record<string, Tone>>, comps: number, say: string, tone: Tone = "brand"): Draw => [graph("u", spots(pos), edges, { round: true, r: 30, size: 20 }).draw({ hot }), chip("cmp", 480, 412, `groups: ${comps}`, { size: 17, c: tone }), note(say, tone)];
      const p1: Record<string, [number, number]> = { ...flat, "0": [215, 190], "1": [215, 310] };
      const p2: Record<string, [number, number]> = { ...flat, "0": [280, 190], "1": [190, 310], "2": [370, 310] };
      const p3: Record<string, [number, number]> = { ...p2, "3": [605, 190], "4": [605, 310] };
      return [
        ["A different question: which items are connected? At the start, everybody is alone and is their own leader. Six groups.", draw(flat, [], {}, 6, "Everyone leads their own group")],
        ["Connect zero and one: one now points to zero. Connect one and two: find the leader of one, which is zero, and point two at it as well.", steps(draw(p1, [["1", "0"]], { "0": "accent" }, 5, "union(0, 1)"), draw(p2, [["1", "0"], ["2", "0"]], { "0": "accent" }, 4, "union(1, 2)"))],
        ["Now somebody connects two and zero. Both already have the same leader, so this edge is redundant. That is how you detect a cycle.", draw(p2, [["1", "0"], ["2", "0"]], { "0": "bad", "2": "bad" }, 4, "Same leader: the edge 2-0 closes a cycle", "bad")],
        ["Connect three and four, and three groups are left. Every find also flattens the path to the leader, so later questions take almost no time.", draw(p3, [["1", "0"], ["2", "0"], ["4", "3"]], { "0": "good", "3": "good", "5": "good" }, 3, "Answer: 3 groups", "good")],
      ];
    }),
  ],
  spot: {
    see: ["Cheapest route when steps have different costs", "Are these two things connected, as links keep arriving?", "Which edge creates a cycle, how many groups remain"],
    use: "Dijkstra for costs, union-find for groups",
    how: ["heap = [(0, start)]", "while heap:", "    d, u = heappop(heap)", "    if d > dist[u]: continue", "    for v, w in edges[u]:", "        if d + w < dist[v]:", "            dist[v] = d + w", "            heappush(heap, (d + w, v))"],
    code: true,
  },
  check: {
    q: "All edges cost the same. Do you still need Dijkstra?",
    options: ["Yes, a heap is always required", "No, plain BFS gives the same answer faster", "No, use Bellman-Ford"],
    answer: 1,
    why: "With equal costs, the fewest edges is also the cheapest path. BFS finds it in O(V + E) without a heap.",
  },
  keep: ["Always settle the closest open node", "No negative edges with Dijkstra", "Union-find answers 'same group?' in almost constant time"],
};

export const dsaB: Film[] = [stacksHeaps, trees, graphs, dynamicProgramming, searchBacktrack, shortestPaths];
