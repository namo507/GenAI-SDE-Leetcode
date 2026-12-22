/** Storyboards: arrays, windows, prefix sums, sorting and linked lists. */
import { arrow, bars, box, brace, cells, chip, graph, lanes, note, range, rect, scene, stat, steps, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const slidingWindow: Film = {
  slug: "sliding-window",
  hook: "How do you find the longest stretch without a repeat while reading the string only once?",
  map: [
    ["The cardboard tube", "The window from start to i", "ScanLine"],
    ["Pulling the left edge past a repeat", "start = last[ch] + 1", "ArrowRight"],
    ["The longest tube so far", "The best length", "Trophy"],
  ],
  scenes: [
    scene("Stretch right, jump left", () => {
      const s = [..."pwwkew"];
      const a = cells("s", s, { y: 190, cell: 76, gap: 10, size: 28, index: true });
      const view = (start: number, i: number, best: string, last: string[], say: string, tone: "brand" | "bad" = "brand"): Draw => [
        a.draw({ hot: range(start, i), dim: range(0, start - 1) }),
        a.window(start, i, `window: ${s.slice(start, i + 1).join("")}`, tone),
        a.pointer(start, "start", "accent", { dx: start === i ? -20 : 0 }),
        a.pointer(i, "i", "brand", { dx: start === i ? 20 : 0 }),
        chip("last", 300, 408, `last seen  ${last.join("  ")}`, { mono: true, size: 15 }),
        chip("best", 700, 408, `best = ${best}`, { c: "good", size: 16 }),
        note(say, tone === "bad" ? "bad" : "brand"),
      ];
      return [
        ["The right edge moves one letter at a time. First p, then w. Both letters are new, so the window simply grows.", steps(view(0, 0, "1", ["p:0"], "New letter: stretch right"), view(0, 1, "2", ["p:0", "w:1"], "New letter: stretch right"))],
        ["The next letter is w again, and our map says it was last seen at index one, inside the window. The window now contains a repeat.", view(0, 2, "2", ["p:0", "w:1"], "w repeats: the window is broken", "bad")],
        ["So the left edge jumps just past the old w, straight to index two. We do not step or recount. The map told us exactly where to land.", view(2, 2, "2", ["p:0", "w:2"], "start = last[w] + 1 = 2")],
        ["Then k and e are new, so the window stretches to w k e. That is three letters, a new best.", steps(view(2, 3, "2", ["p:0", "w:2", "k:3"], "New letter: stretch right"), view(2, 4, "3", ["p:0", "w:2", "k:3", "e:4"], "New best: wke"))],
        ["The last w repeats the one at index two, so start jumps to three. The window is k e w, also three letters, and we have reached the end.", view(3, 5, "3", ["p:0", "w:5", "k:3", "e:4"], "Longest stretch without a repeat: 3")],
      ];
    }),
    scene("Why one pass is enough", () => {
      const n = [10, 100, 1000];
      const b = bars("cost", { x: 130, y: 172, w: 330, h: 230, max: 500500, labels: ["Check every substring", "Sliding window"], fmt: (v) => Math.round(v).toLocaleString("en-US"), title: "Windows looked at, n = 1,000" });
      return [
        [
          "Checking every substring of a thousand letters means looking at about half a million windows. The sliding window needs at most two thousand pointer moves.",
          [b.draw([500500, 2000], { hot: { 0: "bad", 1: "good" } }), stat("s1", 700, 190, "n(n+1)/2", "substrings to check by brute force", "bad"), stat("s2", 700, 320, "2n", "pointer moves at most", "good")],
        ],
        [
          "The reason is simple. Both pointers only ever move forward. The right one takes n steps, and the left one can never take more than n in total. That is what linear time means here.",
          [
            table("t", ["n", "every substring", "sliding window"], n.map((k) => [k, (k * (k + 1)) / 2, 2 * k]), { x: 130, y: 170, w: [90, 160, 150], rh: 40, size: 16 }).draw({ cols: { 1: "bad", 2: "good" } }),
            text("i1", 640, 190, "start", { size: 17, wt: 600, a: "e", c: "accent" }),
            arrow("p1", 652, 190, 840, 190, { c: "accent", sw: 5 }),
            text("i2", 640, 250, "i", { size: 17, wt: 600, a: "e", c: "brand" }),
            arrow("p2", 652, 250, 900, 250, { c: "brand", sw: 5 }),
            text("i3", 770, 310, "Neither pointer ever goes back", { size: 16, wt: 600, a: "m" }),
            note("Two pointers, each moving forward only: O(n)", "good"),
          ],
        ],
      ];
    }),
    scene("Fixed-size windows: add one, drop one", () => {
      const v = [2, 1, 5, 1, 3, 2];
      const a = cells("v", v, { y: 210, cell: 76, gap: 10, size: 26, index: true });
      const sum = (l: number) => v[l]! + v[l + 1]! + v[l + 2]!;
      const view = (l: number, best: number, say: string): Draw => [
        a.draw({ hot: range(l, l + 2), dim: range(0, l - 1) }),
        a.window(l, l + 2, `sum = ${sum(l)}`, sum(l) === 9 ? "good" : "brand"),
        l > 0 ? [chip("out", a.x(l - 1), 160, `- ${v[l - 1]}`, { c: "bad", size: 16 }), chip("in", a.x(l + 2), 160, `+ ${v[l + 2]}`, { c: "good", size: 16 })] : null,
        chip("best", 480, 400, `best sum = ${best}`, { c: "good", size: 16 }),
        note(say),
      ];
      return [
        ["When the window has a fixed size, it gets even easier. For the best sum of three neighbors, add up the first three numbers: eight.", view(0, 8, "First window: 2 + 1 + 5")],
        ["Now slide. Add the number that enters, subtract the number that leaves, and the sum is up to date without adding everything again.", steps(view(1, 8, "8 - 2 + 1 = 7"), view(2, 9, "7 - 1 + 3 = 9, a new best"), view(3, 9, "9 - 5 + 2 = 6"))],
      ];
    }),
  ],
  spot: {
    see: ["The answer is a contiguous stretch of an array or string", "You want the longest, shortest or best such stretch", "Adding or removing one element updates the condition cheaply"],
    use: "A sliding window",
    how: ["for i, x in enumerate(xs):", "    add x to the window", "    while window is broken:", "        remove xs[start]", "        start += 1", "    best = max(best, i - start + 1)"],
    code: true,
  },
  check: {
    q: "On 'abba', the last a was first seen at index 0, but start is already 2. What should start do?",
    options: ["Jump back to index 1", "Stay at 2, because the old a is outside the window", "Reset to 0 and begin again"],
    answer: 1,
    why: "A letter seen before start is no longer in the window. Moving start back would let the repeated b in again, so only jump when last[ch] is at least start.",
  },
  keep: ["Keep one rule true inside the window, and repair it as soon as it breaks", "Both edges only move forward, so the scan is linear", "Negative numbers break sum windows: use prefix sums there"],
};

const hashing: Film = {
  slug: "hashing-patterns",
  hook: "How can you group matching words without ever comparing two of them?",
  map: [
    ["The label on a pigeonhole", "The hash key", "Tag"],
    ["Dropping a letter in its hole", "An O(1) insert", "Inbox"],
    ["Letters sharing one hole", "A group of anagrams", "Boxes"],
  ],
  scenes: [
    scene("Same key, same bucket", () => {
      const words = ["eat", "tea", "tan", "ate", "nat", "bat"];
      const keyOf = (w: string) => [...w].sort().join("");
      const keys = ["aet", "ant", "abt"];
      const tones: Tone[] = ["brand", "accent", "good"];
      const x = (b: number) => 96 + b * 264;
      const view = (placed: number, now: number | null): Draw => {
        const used = keys.filter((k) => words.slice(0, placed).some((w) => keyOf(w) === k));
        const count: Record<string, number> = {};
        return [
          keys.map((k, b) => (used.includes(k) ? [rect(`b${b}`, x(b), 296, 240, 130, { c: tones[b]!, look: "soft", r: 12 }), text(`bk${b}`, x(b) + 120, 320, `key  ${k}`, { size: 15, wt: 700, a: "m", mono: true, c: tones[b]! })] : rect(`b${b}`, x(b), 296, 240, 130, { look: "dash", r: 12 }))),
          words.map((w, i) => {
            if (i >= placed) return box(`w${i}`, 130 + i * 120, 124, 100, 48, w, { size: 21, ...(i === now ? { c: "violet" as const } : {}) });
            const b = keys.indexOf(keyOf(w));
            const slot = (count[keyOf(w)] = (count[keyOf(w)] ?? 0) + 1) - 1;
            return box(`w${i}`, x(b) + 10 + slot * 75, 350, 70, 48, w, { size: 19 });
          }),
          now === null ? null : [arrow("sort", 480, 186, 480, 222, { c: "violet" }), text("k", 480, 248, `sort the letters of ${words[now]}  →  ${keyOf(words[now]!)}`, { size: 19, wt: 600, a: "m", c: "violet" })],
        ];
      };
      return [
        ["We have six words and we want the anagrams together. Take the first word, eat, and sort its letters: a, e, t. That sorted string is its key.", view(0, 0)],
        ["The key opens a bucket, and eat goes in. Now tea. Sort its letters, and you get the same key, so it lands in the same bucket. We never compared the two words.", steps(view(1, 1), view(2, null))],
        ["Keep going. Tan gets a new key and a new bucket. Ate joins the first one, nat joins the second, and bat ends up alone.", steps(view(2, 2), view(3, 3), view(4, 4), view(5, 5), [view(6, null)])],
        ["One pass over the words, and the three groups are done. The key did all the matching for us.", [view(6, null), note("Groups = words that share a key", "good")]],
      ];
    }),
    scene("Why a lookup takes one step", () => {
      const scan = cells("scan", ["cat", "dog", "owl", "fox", "ant", "bee", "elk", "hen"], { y: 150, cell: 84, h: 46, gap: 8, size: 17, title: "A list: check one after another" });
      const slot = cells("slot", ["", "elk", "", "owl", "cat", "", "bee", "hen"], { y: 330, cell: 84, h: 46, gap: 8, size: 17, index: true });
      const hash: Draw = [box("key", 60, 246, 90, 44, "bee", { c: "violet", size: 18 }), arrow("k1", 156, 268, 214, 268, { c: "violet" }), box("fn", 220, 246, 210, 44, "hash(key) mod 8 = 6", { size: 16 }), arrow("k2", 436, 268, slot.x(6), 322, { c: "violet", sw: 3 })];
      return [
        ["Why is a hash map so fast? Look at a plain list first. To find bee, you check cat, dog, owl, fox, ant, and only then bee. The longer the list, the longer the search.", steps(...range(0, 5).map((i) => scan.draw({ dim: range(0, i - 1), hot: { [i]: i === 5 ? "good" : "brand" } })))],
        ["A hash map computes the position instead. The hash function turns the key into a number, the remainder picks a slot, and we go straight there. One step, however many keys are stored.", [scan.draw({ dim: range(0, 7) }), hash, text("st", 105, 312, "A hash map: compute where to look", { size: 14, wt: 600, c: "muted" }), slot.draw({ hot: { 6: "good" } })]],
        ["Sometimes two keys want the same slot. That is a collision, and the map keeps both and checks which one matches. With enough free slots, those extra checks stay rare. That is why we say constant time on average.", [scan.draw({ dim: range(0, 7) }), hash, text("st", 105, 312, "A hash map: compute where to look", { size: 14, wt: 600, c: "muted" }), slot.draw({ hot: { 4: "accent" } }), arrow("ch", slot.x(4), 400, slot.x(4), 420, { c: "accent" }), box("chain", slot.left(4), 422, 84, 34, "yak", { c: "accent", size: 16 }), note("Collision: two keys, one slot", "accent", 490)]],
      ];
    }),
    scene("Ask the map before you store", () => {
      const xs = [2, 7, 11, 15];
      const a = cells("x", xs, { x: 110, y: 180, cell: 84, gap: 12, size: 26, index: true });
      const map = (n: number, hot?: number): Draw => [
        rect("map", 580, 140, 280, 240, { r: 12, look: "ghost" }),
        text("mt", 720, 166, "seen: value → index", { size: 15, wt: 600, a: "m", c: "muted" }),
        range(0, n - 1).map((i) => box(`m${i}`, 610, 190 + i * 56, 220, 44, `${xs[i]}  →  ${i}`, { size: 18, mono: true, ...(hot === i ? { c: "good" as const } : {}) })),
      ];
      return [
        ["Here is the same idea on numbers. Find two values that add up to nine. For each number, ask one question: have I already seen the number that completes it?", [a.draw({ hot: [0] }), a.pointer(0, "need 9 - 2 = 7"), map(0)]],
        ["At two, we need seven. The map is empty, so the answer is no. Then we store two together with its index, and move on.", steps([a.draw({ hot: [0] }), a.pointer(0, "need 9 - 2 = 7"), map(0)], [a.draw({ hot: [0] }), a.pointer(0, "need 9 - 2 = 7"), map(1)])],
        ["At seven, we need two. The map says two was seen at index zero. Done, in a single pass.", [a.draw({ hot: { 0: "good", 1: "good" } }), a.pointer(1, "need 9 - 7 = 2", "good"), map(1, 0), note("Look up first, then store: answer [0, 1]", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["The question asks if you have seen something before", "Items must be grouped, counted or de-duplicated", "A nested loop compares every pair for equality"],
    use: "A hash map with the right key",
    how: ["groups = defaultdict(list)", "for item in items:", "    key = canonical(item)", "    groups[key].append(item)", "", "# matching items share a key"],
    code: true,
  },
  check: {
    q: "Which key puts 'listen' and 'silent' in one bucket, but keeps 'aab' and 'abb' apart?",
    options: ["The set of letters", "The word length", "The letters in sorted order"],
    answer: 2,
    why: "Sorting keeps every letter and its count. A set drops the counts, so aab and abb would both become {a, b}. Length alone mixes unrelated words.",
  },
  keep: ["Turn 'does this match?' into 'do these share a key?'", "The key must keep everything that matters and nothing else", "Lookups are O(1) on average, and you pay with O(n) memory"],
};

const prefixSums: Film = {
  slug: "prefix-sums-intervals",
  hook: "Can you add up any stretch of a list without adding it up again?",
  map: [
    ["The odometer reading", "The running sum, or prefix", "Gauge"],
    ["Subtracting two readings", "The sum of the stretch between", "Minus"],
    ["A reading exactly 7 km ago", "An earlier prefix equal to now - k", "History"],
  ],
  scenes: [
    scene("Any range sum is one subtraction", () => {
      const xs = [3, 4, 7, 2, -3, 1, 4, 2];
      const pre = xs.reduce<number[]>((p, v) => [...p, p[p.length - 1]! + v], [0]);
      const a = cells("x", xs, { x: 160, y: 158, cell: 70, gap: 8, size: 23, index: true });
      const p = cells("p", pre, { x: 121, y: 320, cell: 70, gap: 8, size: 23 });
      const names: Draw = [text("la", 104, 193, "xs", { size: 16, wt: 700, a: "e" }), text("lp", 104, 355, "prefix", { size: 16, wt: 700, a: "e", c: "accent" })];
      return [
        ["Start with a list, and build its running sum underneath. The first entry is zero, before any number. Then three, then seven, then fourteen, and so on.", steps([names, a.draw(), p.draw({ show: 1, hot: { 0: "accent" } })], ...[3, 5, 7, 9].map((n) => [names, a.draw({ hot: range(0, n - 2) }), p.draw({ show: n, hot: { [n - 1]: "accent" } })]))],
        ["Now somebody asks for the sum of the items at index one, two and three. The slow way is to add them: four plus seven plus two is thirteen.", [names, a.draw({ hot: [1, 2, 3] }), a.window(1, 3, "4 + 7 + 2 = 13"), p.draw()]],
        ["The fast way is to read two entries. The prefix after the stretch is sixteen, the prefix before it is three. Sixteen minus three is thirteen. Same answer, one subtraction, for any stretch of any length.", [names, a.draw({ hot: [1, 2, 3] }), a.window(1, 3, "4 + 7 + 2 = 13"), p.draw({ hot: { 1: "bad", 4: "good" } }), p.pointer(1, "before: 3", "bad"), p.pointer(4, "after: 16", "good"), note("sum = prefix[4] - prefix[1] = 16 - 3 = 13", "good")]],
      ];
    }),
    scene("Count every stretch that sums to 7", () => {
      const xs = [3, 4, 7, 2, -3, 1, 4, 2];
      const pre = xs.reduce<number[]>((p, v) => [...p, p[p.length - 1]! + v], [0]);
      const a = cells("x", xs, { y: 160, cell: 72, gap: 8, size: 23, index: true });
      const from: Record<number, number> = { 1: 0, 2: 2, 5: 2, 7: 5 };
      const view = (i: number, total: number): Draw => {
        const run = pre[i + 1]!;
        const start = from[i];
        return [
          a.draw({ hot: start === undefined ? [i] : Object.fromEntries(range(start, i).map((k) => [k, "good"])) }),
          start === undefined ? null : a.window(start, i, "sums to 7", "good"),
          a.pointer(i, "now"),
          text("eq", 480, 334, `running sum ${run}, so look for ${run} - 7 = ${run - 7}`, { size: 20, wt: 600, a: "m" }),
          text("sh", 120, 390, "seen so far", { size: 14, wt: 600, c: "muted", a: "s" }),
          pre.slice(0, i + 1).map((v, k) => chip(`s${k}`, 240 + k * 58, 390, String(v), { size: 15, w: 50, ...(v === run - 7 ? { c: "good" as const } : {}) })),
          chip("tot", 800, 390, `found: ${total}`, { c: "good", size: 16 }),
        ];
      };
      return [
        ["Now a harder question. How many stretches add up to exactly seven? If the running sum is seven now, and it was zero before we started, then everything in between sums to seven.", view(1, 1)],
        ["So at every step, ask the odometer question: did I ever read exactly seven less than now? At fourteen, we look for seven, and yes, we saw it one step ago. The single seven counts.", view(2, 2)],
        ["Look what happens after the minus three. The sum is back at fourteen, and seven was still seen once. So the longer stretch, seven, two, minus three, one, also counts. Negative numbers are no problem.", view(5, 3)],
        ["At the end the sum is twenty, and thirteen was seen. That is the fourth stretch. One pass, one map, and no nested loop.", [view(7, 4), note("Look up running - k, then record running", "good")]],
      ];
    }),
    scene("Merge overlapping intervals", () => {
      const all: [number, number][] = [[8, 10], [1, 3], [15, 18], [2, 6]];
      const sorted = [1, 3, 0, 2];
      const l = lanes("l", { t: [0, 20], lanes: ["", "", "", ""], x: 90, w: 780, y: 118, lh: 52, labelW: 0 });
      const m = lanes("m", { t: [0, 20], lanes: ["merged"], x: 90, w: 780, y: 350, lh: 56, labelW: 70 });
      const draw = (order: number[], hot: Partial<Record<number, Tone>> = {}): Draw => [l.base(), order.map((k, lane) => l.span(String(k), lane, all[k]![0], all[k]![1], `${all[k]![0]} to ${all[k]![1]}`, { c: hot[k] ?? "muted" }))];
      const out = (blocks: [number, number, Tone][]) => [m.base([0, 5, 10, 15, 20]), blocks.map(([a, b, c], i) => m.span(`o${i}`, 0, a, b, `${a} to ${b}`, { c, look: "solid" }))];
      return [
        ["Intervals use the same tidy thinking. These four are in no order, so we would have to compare everything with everything. Sort them by start, and trouble can only come from the neighbor.", steps(draw([0, 1, 2, 3]), draw(sorted))],
        ["Take the first, one to three. The next one starts at two, which is before three, so they overlap. Extend the block to the larger end, six.", steps([draw(sorted, { 1: "brand" }), out([[1, 3, "brand"]])], [draw(sorted, { 1: "brand", 3: "brand" }), out([[1, 6, "brand"]])])],
        ["Eight starts after six, so there is a gap: begin a new block. The same goes for fifteen. Four intervals became three, after one sort and one walk.", steps([draw(sorted, { 1: "brand", 3: "brand", 0: "accent" }), out([[1, 6, "brand"], [8, 10, "accent"]])], [draw(sorted, { 1: "brand", 3: "brand", 0: "accent", 2: "violet" }), out([[1, 6, "brand"], [8, 10, "accent"], [15, 18, "violet"]]), note("Overlap when next.start ≤ current.end", "good", 490)])],
      ];
    }),
  ],
  spot: {
    see: ["Many range-sum questions on data that does not change", "Count subarrays with an exact sum, negatives allowed", "Ranges that may overlap: meetings, bookings, sessions"],
    use: "Prefix sums, or sort by start",
    how: ["seen = {0: 1}", "for x in xs:", "    running += x", "    total += seen.get(running - k, 0)", "    seen[running] = seen.get(running, 0) + 1"],
    code: true,
  },
  check: {
    q: "Why must the map of seen prefixes start with 0 counted once?",
    options: ["To avoid a missing-key error", "So a stretch that starts at the first item can be counted", "Because the list may contain a zero"],
    answer: 1,
    why: "A stretch from the very beginning has sum running - 0. Without the empty prefix 0 in the map, that match is never found.",
  },
  keep: ["A range sum is the difference of two running sums", "Counting target sums means counting earlier prefixes", "Sort intervals by start, then only look at the neighbor"],
};

const sorting: Film = {
  slug: "sorting-algorithms",
  hook: "Two ways to sort a pile of cards. Why does one of them sometimes fall apart?",
  map: [
    ["Split the pile, merge sorted piles", "Merge sort", "Split"],
    ["Smaller cards left, bigger right", "Quicksort around a pivot", "ArrowLeftRight"],
    ["Equal cards keep their order", "A stable sort", "ListOrdered"],
  ],
  scenes: [
    scene("Merge sort: split down, merge up", () => {
      const xs = [38, 27, 43, 3, 9, 82, 10];
      const left = [27, 38, 43];
      const right = [3, 9, 10, 82];
      const out = [3, 9, 10, 27, 38, 43, 82];
      const w = 72;
      const at = (row: number, pos: number, shift = 0) => ({ x: 190 + pos * (w + 10) + shift, y: 128 + row * 100 });
      const tile = (v: number, p: { x: number; y: number }, c?: Tone) => box(`v${v}`, p.x, p.y, w, 52, String(v), { size: 21, ...(c ? { c } : {}) });
      const merging = (n: number): Draw => {
        const done = out.slice(0, n);
        const tops = [left.find((v) => !done.includes(v)), right.find((v) => !done.includes(v))];
        return [
          out.map((_, i) => rect(`slot${i}`, at(2, i).x, at(2, i).y, w, 52, { look: "dash", r: 10 })),
          left.map((v, i) => tile(v, done.includes(v) ? at(2, out.indexOf(v)) : at(1, i, -40), done.includes(v) ? "good" : tops.includes(v) ? "brand" : undefined)),
          right.map((v, i) => tile(v, done.includes(v) ? at(2, out.indexOf(v)) : at(1, i + 3, 40), done.includes(v) ? "good" : tops.includes(v) ? "accent" : undefined)),
        ];
      };
      return [
        ["Seven cards. Merge sort cuts the pile in half, then cuts each half again, until every pile holds a single card. One card is always sorted.", steps(xs.map((v, i) => tile(v, at(0, i))), xs.map((v, i) => tile(v, at(1, i, i < 3 ? -40 : 40), i < 3 ? "brand" : "accent")), xs.map((v, i) => tile(v, at(1, i, (i < 2 ? -70 : i < 3 ? -40 : i < 5 ? 30 : 60)), i < 3 ? "brand" : "accent")))],
        ["Going back up, small sorted piles are merged. After a few merges we have two sorted halves. Only the front card of each half can be the smallest one left.", merging(0)],
        ["Three beats twenty-seven, so three goes first. Then nine, then ten. Each comparison places one card for good.", steps(merging(1), merging(2), merging(3))],
        ["Then twenty-seven, thirty-eight, forty-three, and eighty-two. Each level handles all n cards once, and halving gives about log n levels. That is where n log n comes from, every single time.", steps(merging(4), merging(5), merging(6), [merging(7), note("log n levels × n cards per level", "good")])],
      ];
    }),
    scene("Quicksort: pick a pivot, make two sides", () => {
      const xs = [38, 27, 43, 3, 9, 82, 10];
      const a = cells("q", xs, { y: 190, cell: 76, gap: 10, size: 24 });
      const tone: Record<number, Tone> = { 3: "brand", 4: "brand", 6: "accent", 0: "violet", 1: "violet", 5: "violet", 2: "violet" };
      const b = bars("cmp", { x: 300, y: 150, w: 420, h: 230, max: 130, labels: ["Merge sort", "Quicksort, last pivot"], title: "Comparisons on 16 cards already in order" });
      return [
        ["Quicksort works the other way around. Pick one card as the pivot, here the last one, ten.", [a.draw({ hot: { 6: "accent" } }), a.pointer(6, "pivot", "accent")]],
        ["Everything smaller moves to its left, everything larger to its right. The pivot now sits in its final place. Then repeat on each side.", steps(a.draw({ hot: tone }), [a.draw({ hot: tone, order: [3, 4, 6, 0, 1, 5, 2] }), brace("lo", a.left(0), a.right(1), 292, "smaller"), brace("hi", a.left(3), a.right(6), 292, "larger", { c: "violet" }), note("The pivot is done: ten is at its final position", "accent")])],
        ["Good splits make it very fast. But feed it cards that are already in order, and the last card is always the largest. Each split peels off just one card: one hundred twenty comparisons instead of thirty-two.", [b.draw([32, 120], { hot: { 0: "good", 1: "bad" } }), note("Fix: choose a random or median-of-three pivot", "good")]],
      ];
    }),
    scene("Stable means ties keep their order", () => {
      const t = table("r", ["name", "score"], [["ana", 3], ["ben", 1], ["cy", 3], ["di", 2]], { x: 130, y: 150, w: [140, 110], rh: 48, size: 19 });
      return [
        ["One more property matters in real data. Here are four records in alphabetical order, and we want to sort them by score. Ana and Cy both have three.", t.draw({ hot: { 0: "accent", 2: "accent" } })],
        ["A stable sort puts Ben first, then Di, then Ana, then Cy. The two threes keep their old order, so the names inside a tie are still alphabetical.", [t.draw({ hot: { 0: "good", 2: "good" }, rows: [1, 3, 0, 2] }), text("why", 470, 210, "Ana was before Cy, and still is.", { size: 21, wt: 600, w: 380 }), text("why2", 470, 262, "So you can sort by name first, then by score, and get both orders at once.", { size: 18, c: "muted", w: 400 }), note("Python's sorted and R's order are stable", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Order makes the next step easy: neighbors, ranges, top k", "You need a guaranteed bound, or ties must keep their order", "Keys are small integers in a known range"],
    use: "The right sort for the promise you need",
    how: ["Default: the library sort, stable and tuned", "Guaranteed n log n and stable: merge sort", "In place and fast on average: quicksort, random pivot", "Small integer keys: counting sort, O(n + k)"],
  },
  check: {
    q: "You sort rows by name, then by score with a stable sort. How are rows with equal scores ordered?",
    options: ["Randomly", "By name", "By the original file order"],
    answer: 1,
    why: "The second sort keeps the order it receives for equal scores, and that order was by name.",
  },
  keep: ["Merge sort: always n log n, stable, needs extra space", "Quicksort: fast in memory, but the pivot decides", "Stable sorts let you sort by several keys, last key first"],
};

const linkedLists: Film = {
  slug: "linked-lists",
  hook: "You can only see one clue at a time. How do you find the middle, or notice a loop?",
  map: [
    ["A clue that names the next place", "A node with a next pointer", "Link"],
    ["Following clues 1 to 4 to reach 5", "O(n) access by position", "Footprints"],
    ["Rewriting one note", "O(1) insert at a known node", "Pencil"],
  ],
  scenes: [
    scene("Reverse it, one arrow at a time", () => {
      const xs = [1, 2, 3, 4, 5];
      const g = graph("g", Object.fromEntries(xs.map((v) => [`n${v}`, { x: 130 + (v - 1) * 175, y: 250, label: String(v) }])), xs.slice(0, -1).flatMap((v) => [[`n${v}`, `n${v + 1}`], [`n${v + 1}`, `n${v}`]] as [string, string][]), { round: true, r: 32, size: 22 });
      const view = (done: number, cur: number, tag: string): Draw => {
        const hideEdges = xs.slice(0, -1).flatMap((v) => (v < done ? [`n${v}>n${v + 1}`] : [`n${v + 1}>n${v}`]));
        const cut = done >= 1 && done < 5 ? [`n${done}>n${done + 1}`] : [];
        const px = (v: number) => 130 + (v - 1) * 175;
        return [
          g.draw({ hideEdges: [...hideEdges, ...cut], done: Object.fromEntries(range(1, done).map((v) => [`n${v}`, "good"])), hot: cur <= 5 ? [`n${cur}`] : [], hotEdges: Object.fromEntries(range(2, done).map((v) => [`n${v}>n${v - 1}`, "good"])) }),
          done >= 1 ? chip("prev", px(done), 184, "prev", { c: "good" }) : chip("prev", 116, 184, "prev = None", { c: "good" }),
          cur <= 5 ? chip("cur", px(cur), 316, "cur", { c: "brand" }) : null,
          note(tag),
        ];
      };
      return [
        ["Here is a chain of five nodes. Each one only knows the next. We want to turn every arrow around without losing the rest of the chain.", view(0, 1, "prev starts empty, cur starts at the head")],
        ["Before touching node one, save where it points. Then flip its arrow to prev, and step forward. Node one is now the tail.", view(1, 2, "save next → flip → step")],
        ["Same three moves at node two: save, flip, step. The left part is already reversed, the right part is still waiting.", view(2, 3, "save next → flip → step")],
        ["Repeat for three, four and five. When cur walks off the end, prev is sitting on the new head.", steps(view(3, 4, "save next → flip → step"), view(4, 5, "save next → flip → step"), view(5, 6, "Return prev: 5, 4, 3, 2, 1"))],
      ];
    }),
    scene("Find the middle in one walk", () => {
      const xs = [1, 2, 3, 4, 5];
      const px = (v: number) => 130 + (v - 1) * 175;
      const g = graph("m", Object.fromEntries(xs.map((v) => [`n${v}`, { x: px(v), y: 250, label: String(v) }])), xs.slice(0, -1).map((v) => [`n${v}`, `n${v + 1}`] as [string, string]), { round: true, r: 32, size: 22 });
      const view = (s: number, f: number): Draw => [g.draw({ hot: s === f ? { [`n${s}`]: "brand" } : { [`n${s}`]: "accent", [`n${f}`]: "brand" } }), chip("slow", px(s), 184, "slow, one step", { c: "accent" }), chip("fast", px(f), 316, "fast, two steps", { c: "brand" })];
      return [
        ["Where is the middle? You could count all nodes and walk again. Or send two walkers at once: one takes single steps, the other takes double steps.", view(1, 1)],
        ["After one round, slow is at two and fast is at three. After two rounds, fast stands at the end, node five. Slow has gone exactly half as far, so it is in the middle.", steps(view(2, 3), [view(3, 5), note("fast at the end → slow at the middle", "good")])],
      ];
    }),
    scene("A loop gives itself away", () => {
      const pos: Record<string, { x: number; y: number }> = { "1": { x: 130, y: 275 }, "2": { x: 290, y: 275 }, "3": { x: 450, y: 275 }, "4": { x: 640, y: 170 }, "5": { x: 640, y: 380 } };
      const g = graph("c", Object.fromEntries(Object.entries(pos).map(([k, p]) => [k, { ...p, label: k }])), [["1", "2"], ["2", "3"], ["3", "4"], ["4", "5"], ["5", "3"]], { round: true, r: 32, size: 22 });
      const flag = (id: string, node: string, label: string, c: Tone, up: boolean): Draw => chip(id, pos[node]!.x + (node === "4" || node === "5" ? 100 : 0), pos[node]!.y + (node === "4" || node === "5" ? (up ? -18 : 18) : up ? -58 : 58), label, { c });
      const view = (s: string, f: string, a = "slow", b = "fast"): Draw => [g.draw({ hot: s === f ? { [s]: "good" } : { [s]: "accent", [f]: "brand" } }), flag("slow", s, a, "accent", true), flag("fast", f, b, "brand", false)];
      return [
        ["What if the last node points back into the list? A simple walk would never end. So send the two walkers in again.", view("1", "1")],
        ["Fast enters the loop first and starts running in circles. Every round it gains one step on slow, so it cannot jump over. They must meet, here at node four.", steps(view("2", "3"), view("3", "5"), [view("4", "4"), note("They meet, so there is a cycle", "good")])],
        ["To find where the loop begins, put one walker back at the head and let both take single steps. They meet again exactly at the entrance: node three.", steps(view("1", "4", "from head", "from meeting"), view("2", "5", "from head", "from meeting"), [view("3", "3", "from head", "from meeting"), note("Second meeting = start of the cycle", "good")])],
      ];
    }),
  ],
  spot: {
    see: ["Nodes linked by next pointers, no index to jump to", "Find the middle, the k-th from the end, or a cycle", "Reorder or reverse without extra memory"],
    use: "Pointer moves: prev, cur, slow and fast",
    how: ["prev, cur = None, head", "while cur:", "    nxt = cur.next", "    cur.next = prev", "    prev, cur = cur, nxt", "return prev"],
    code: true,
  },
  check: {
    q: "In the reversal loop, what breaks if you flip cur.next before saving it?",
    options: ["Nothing, the order does not matter", "You lose the rest of the list", "The list becomes circular"],
    answer: 1,
    why: "The old next pointer was the only link to the remaining nodes. Overwrite it first and you cannot reach them any more.",
  },
  keep: ["Save next before you change a pointer", "Slow and fast walkers find middles and cycles with O(1) memory", "Lists insert fast at a known node, but reach it slowly"],
};

export const dsaA: Film[] = [hashing, slidingWindow, prefixSums, sorting, linkedLists];
