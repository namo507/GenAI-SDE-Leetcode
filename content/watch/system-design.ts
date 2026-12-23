/** Storyboards: estimation and APIs, caching and hashing, rate limiting, queues, quorums, reliability and storage engines. */
import { arrow, bars, box, cards, cells, chip, chips, circle, fixed, graph, line, matrix, note, plot, range, rect, scene, steps, table, tank, text } from "@/lib/watch/kit";
import { lehmer } from "@/lib/watch/math";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const int = (v: number) => Math.round(v).toLocaleString("en-US");

/* ---------- Estimation and API design ---------- */

const DAU = 50_000_000;
const READS = 20;
const WRITES = 2;
const OBJECT_BYTES = 1_000;
const PEAK = 3;
const REPLICAS = 3;
const readQps = (DAU * READS) / 86_400;
const writeQps = (DAU * WRITES) / 86_400;
const dailyBytes = DAU * WRITES * OBJECT_BYTES;
const storageTb = (dailyBytes * 365 * REPLICAS) / 1e12;
const readMbs = (readQps * OBJECT_BYTES) / 1e6;

const estimation: Film = {
  slug: "estimation-api-design",
  hook: "Fifty million people use your app every day. Is one database enough?",
  map: [
    ["Counting cookies before a bake sale", "Back-of-envelope estimation", "Calculator"],
    ["Rush hour at the bake sale table", "Peak versus average load", "TrendingUp"],
    ["A clear order form", "API design", "FileText"],
  ],
  scenes: [
    scene("From users to requests per second", () => {
      const g = graph(
        "es",
        {
          u: { x: 120, y: 265, label: "50,000,000", sub: "daily users" },
          rd: { x: 350, y: 190, label: "1,000,000,000", sub: "reads per day" },
          rs: { x: 580, y: 190, label: int(readQps), sub: "reads per second" },
          rp: { x: 800, y: 190, label: int(readQps * PEAK), sub: "reads per second at peak" },
          wd: { x: 350, y: 340, label: "100,000,000", sub: "writes per day" },
          ws: { x: 580, y: 340, label: int(writeQps), sub: "writes per second" },
        },
        [["u", "rd", "x 20"], ["rd", "rs", "/ 86,400 s"], ["rs", "rp", "x 3"], ["u", "wd", "x 2"], ["wd", "ws", "/ 86,400 s"]],
        { size: 17 },
      );
      return [
        ["Start from assumptions: fifty million daily users, each reading twenty items a day. That is a billion reads a day.", g.draw({ show: ["u", "rd"], hot: { rd: "brand" } })],
        [`A day has 86,400 seconds, so the average is about ${int(readQps)} reads per second. Traffic is not flat: with peaks three times the average, plan for about ${int(readQps * PEAK)}.`, g.draw({ show: ["u", "rd", "rs", "rp"], hot: { rs: "brand", rp: "accent" } })],
        [`Writes: two per user per day is a hundred million, about ${int(writeQps)} per second. Reads outnumber writes ten to one, so this system is read-heavy.`, [g.draw({ hot: { rp: "accent", ws: "good" } }), chip("ratio", 800, 340, "reads : writes = 10 : 1", { c: "brand", size: 16 })]],
      ];
    }),
    scene("Storage and bandwidth", () => {
      const rows: [string, Tone][] = [
        [`100,000,000 writes/day x 1 KB = ${int(dailyBytes / 1e9)} GB/day`, "ink"],
        [`x 365 days = ${fixed((dailyBytes * 365) / 1e12, 1)} TB/year`, "ink"],
        [`x ${REPLICAS} replicas = ${fixed(storageTb, 1)} TB/year`, "accent"],
        [`${int(readQps)} reads/s x 1 KB = ${fixed(readMbs, 1)} MB/s`, "good"],
      ];
      const show = (n: number): Draw => rows.slice(0, n).map(([s, c], i) => text(`sr${i}`, 480, 150 + i * 56, s, { size: 21, wt: 700, a: "m", mono: true, c }));
      return [
        ["Storage: a hundred million writes a day at one kilobyte each is a hundred gigabytes a day, and 36.5 terabytes a year.", show(2)],
        [`Keep three copies for durability, and the year needs ${fixed(storageTb, 1)} terabytes. Retention and replication multiply quickly.`, show(3)],
        [`Bandwidth is easy: ${int(readQps)} reads a second at one kilobyte is ${fixed(readMbs, 1)} megabytes a second. The numbers point to caching and read replicas before sharding.`, [show(4), chips("im", 480, 410, ["read-heavy: cache + read replicas", "110 TB/year: plan partitions", "12 MB/s: easy"], { size: 15, hot: { 0: "brand", 1: "accent", 2: "good" } })]],
      ];
    }),
    scene("Design the API", () => {
      const before = range(1, 9).reverse();
      const after = range(1, 10).reverse();
      const listA = cells("pa", before, { y: 180, cell: 64, h: 48, gap: 8, size: 18, mono: true });
      const listB = cells("pa", after, { y: 180, cell: 64, h: 48, gap: 8, size: 18, mono: true });
      const page1: Draw = [listA.draw({ hot: [0, 1, 2, 3], tone: "brand" }), listA.window(0, 3, "page 1: newest first", "brand")];
      const offset: Draw = [listB.draw({ hot: { 4: "bad", 5: "accent", 6: "accent", 7: "accent" } }), listB.window(4, 7, "offset 4, limit 4", "bad"), text("dup", listB.x(4), listB.bottom + 26, "6 again", { size: 15, wt: 700, a: "m", c: "bad" })];
      const cursor: Draw = [listB.draw({ hot: { 5: "good", 6: "good", 7: "good", 8: "good" } }), listB.window(5, 8, "after item 6, limit 4", "good")];
      const api = chips("ep", 480, 360, ["GET /v1/posts?cursor=6&limit=4", "POST /v1/posts + Idempotency-Key", "authorize every object"], { size: 15, mono: true, hot: { 0: "good", 1: "brand", 2: "accent" } });
      return [
        ["Now the API. Lists need pagination. Page one, newest first, returns items 9 down to 6.", page1],
        ["Then item 10 arrives. Offset pagination asks to skip 4 and take 4, and returns 6 again, because everything shifted. Deep offsets also get slower: the database still walks the skipped rows.", offset],
        ["A cursor says 'after item 6' instead: no repeats, no gaps, and an index seek at any depth. Add an idempotency key on writes, a version prefix, and check authorization on every object: knowing an ID is not permission.", [cursor, api]],
      ];
    }),
  ],
  spot: {
    see: ["A system design question with a user count", "Decisions about caching, sharding or replicas", "List endpoints and retried writes"],
    use: "Back-of-envelope estimation, then a resource API",
    how: ["Users x actions / 86,400 x peak = QPS", "Writes x size x retention x replicas = storage", "Read-heavy: cache and replicas first", "Cursor pagination, idempotency keys, per-object authorization"],
  },
  check: {
    q: "50 million users each make 2 writes a day. About how many writes per second is that, on average?",
    options: ["About 120", "About 1,200", "About 12,000"],
    answer: 1,
    why: "100,000,000 writes / 86,400 seconds is about 1,157 per second.",
  },
  keep: ["Users x actions / 86,400 x peak", "Storage: writes x size x days x replicas", "Cursors, idempotency keys, authorization"],
};

/* ---------- Caching and partitioning ---------- */

const ACCESSES = [..."ABCADBEABC"];
const lruTrace = (() => {
  const cache: string[] = [];
  return ACCESSES.map((key) => {
    const hit = cache.includes(key);
    let evicted: string | undefined;
    if (hit) cache.splice(cache.indexOf(key), 1);
    else if (cache.length === 3) evicted = cache.shift();
    cache.push(key);
    return { key, hit, evicted, cache: [...cache] };
  });
})();
const lruHits = lruTrace.filter((s) => s.hit).length;
const stableHash = (s: string) => {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 2 ** 32;
  return Number((BigInt(h) * 2654435761n) % 2n ** 32n);
};
const KEYS = range(1, 20).map((i) => `user:${i}`);
const ringOwner = (ring: Record<number, string>, pos: number) => {
  const points = Object.keys(ring).map(Number).sort((a, b) => a - b);
  const at = points.find((p) => p >= pos) ?? points[0]!;
  return ring[at]!;
};
const RING3: Record<number, string> = { 10: "A", 45: "B", 80: "C" };
const RING4: Record<number, string> = { 10: "A", 45: "B", 62: "D", 80: "C" };
const keyPos = KEYS.map((k) => stableHash(k) % 100);
const movedRing = KEYS.filter((_, i) => ringOwner(RING3, keyPos[i]!) !== ringOwner(RING4, keyPos[i]!)).length;
const movedMod = KEYS.filter((k) => stableHash(k) % 3 !== stableHash(k) % 4).length;
const SERVER_TONE: Record<string, Tone> = { A: "brand", B: "good", C: "accent", D: "sky" };

const caching: Film = {
  slug: "caching-load-balancing",
  hook: "Your database is drowning in repeated reads. What should sit in front of it, and how do you add servers without chaos?",
  map: [
    ["Three books on your desk", "A cache", "BookOpen"],
    ["The book you touched longest ago goes back", "LRU eviction", "Clock"],
    ["Shelves around a round table", "Consistent hashing", "CircleDot"],
  ],
  scenes: [
    scene("Least recently used goes first", () => {
      const seq = cells("ac", ACCESSES, { y: 140, cell: 58, h: 48, gap: 8, size: 20, mono: true });
      const slots = cells("ca", ["", "", ""], { y: 290, cell: 90, h: 56, gap: 12, size: 22, mono: true });
      const frame = (i: number): Draw => {
        const s = lruTrace[i]!;
        const hits = lruTrace.slice(0, i + 1).filter((t) => t.hit).length;
        return [
          seq.draw({ hot: Object.fromEntries(range(0, i).map((j) => [j, (lruTrace[j]!.hit ? "good" : "bad") as Tone])), dim: range(i + 1, ACCESSES.length - 1) }),
          seq.pointer(i, s.hit ? "hit" : "miss", s.hit ? "good" : "bad"),
          text("cl", slots.x0 - 16, slots.mid, "cache", { size: 15, wt: 700, a: "e", va: "mid", c: "muted" }),
          slots.draw({ vals: [0, 1, 2].map((k) => s.cache[k] ?? ""), hot: { [s.cache.length - 1]: s.hit ? "good" : "brand" } }),
          text("old", slots.x(0), slots.bottom + 18, "oldest", { size: 13, a: "m", c: "muted" }),
          text("new", slots.x(2), slots.bottom + 18, "newest", { size: 13, a: "m", c: "muted" }),
          s.evicted ? chip("ev", 760, slots.mid, `evicted ${s.evicted}`, { c: "bad", size: 15 }) : null,
          text("hm", 480, 412, `hits ${hits}, misses ${i + 1 - hits}`, { size: 17, wt: 700, a: "m", va: "mid" }),
        ];
      };
      return [
        ["A cache with room for three items sits in front of a slow database. LRU keeps the most recently used item at the newest end and evicts the oldest when full.", steps(frame(0), frame(1), frame(2))],
        ["A is requested again: a hit, and it moves to the newest end. Then D arrives with the cache full, so B, the least recently used, is evicted.", steps(frame(3), frame(4))],
        [`Play it out: ten requests, ${lruHits} hits, ${ACCESSES.length - lruHits} misses. A hit ratio of ${fixed(lruHits / ACCESSES.length, 2)} says this cache is too small for this access pattern.`, steps(...range(5, 9).map(frame))],
      ];
    }),
    scene("A ring of servers", () => {
      const cx = 270;
      const cy = 285;
      const R = 140;
      const at = (pos: number, r: number) => {
        const a = (pos / 100) * 2 * Math.PI - Math.PI / 2;
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
      };
      const ring: Draw = circle("rg", cx, cy, R, { look: "dash" });
      const servers = (ringMap: Record<number, string>): Draw =>
        Object.entries(ringMap).map(([p, name]) => {
          const [x, y] = at(Number(p), R);
          const [lx, ly] = at(Number(p), R + 34);
          return [circle(`sv${name}`, x, y, 17, { c: SERVER_TONE[name]!, look: "solid", label: name, size: 15 }), text(`sp${name}`, lx, ly, p, { size: 14, wt: 600, a: "m", va: "mid", c: "muted" })];
        });
      const keyDots = (ringMap: Record<number, string>, mark: boolean): Draw =>
        KEYS.map((_, i) => {
          const [x, y] = at(keyPos[i]!, R - 30);
          const owner = ringOwner(ringMap, keyPos[i]!);
          const moved = mark && owner !== ringOwner(RING3, keyPos[i]!);
          return [circle(`k${i}`, x, y, 6, { c: SERVER_TONE[owner]!, look: "solid" }), moved ? circle(`km${i}`, x, y, 11, { c: "bad", look: "dash", sw: 2 }) : null];
        });
      const arc = (from: number, to: number): Draw => line("arc", range(0, 16).flatMap((j) => [...at(from + ((to - from) * j) / 16, R)]), { c: "sky", sw: 7, o: 0.5 });
      const b = bars("mv", { x: 560, y: 170, w: 330, h: 180, max: 24, labels: ["mod-N hashing", "hash ring"], horizontal: true, labelW: 120, fmt: (v) => `${v} of 20`, size: 15, title: "keys moved when a 4th server joins" });
      const side = (s: string, y: number, c: Tone = "ink"): Draw => text(`sd${y}`, 560, y, s, { size: 17, wt: 600, c, w: 340 });
      return [
        ["Now spread keys across servers. Hash each key to a position from 0 to 99 on a ring. Servers sit at 10, 45 and 80, and each key belongs to the next server clockwise.", [ring, keyDots(RING3, false), servers(RING3), side("Each key walks clockwise to the next server.", 190)]],
        [`Add server D at 62. Only keys from 46 to 62 change owner, moving from C to D: ${movedRing} of 20 keys. Every other key stays put.`, [ring, arc(46, 62), keyDots(RING4, true), servers(RING4), side(`D takes over 46 to 62: ${movedRing} of 20 keys move.`, 190, "sky")]],
        [`With mod-N hashing, going from 3 to 4 servers moves ${movedMod} of 20 keys, and nearly every cache entry goes cold at once.`, [ring, keyDots(RING4, true), servers(RING4), b.draw([movedMod, movedRing], { c: "brand", hot: { 0: "bad", 1: "good" } })]],
      ];
    }),
    scene("Cache-aside behind a load balancer", () => {
      const g = graph(
        "ch",
        {
          client: { x: 100, y: 270, label: "clients" },
          lb: { x: 270, y: 270, label: "load balancer" },
          a1: { x: 460, y: 180, label: "app server" },
          a2: { x: 460, y: 360, label: "app server" },
          cache: { x: 700, y: 180, label: "cache", sub: "entries expire (TTL)" },
          db: { x: 700, y: 360, label: "database" },
        },
        [["client", "lb"], ["lb", "a1"], ["lb", "a2"], ["a1", "cache", "1. get"], ["a1", "db", "2. on miss"]],
        { size: 16 },
      );
      return [
        ["The usual pattern is cache-aside: the app checks the cache first and serves hits straight from memory.", g.draw({ hot: { cache: "good" }, hotEdges: { "a1>cache": "good" } })],
        ["On a miss, the app reads the database and stores the result with a time-to-live, so stale entries expire on their own. On writes, update the database, then delete the cached entry.", g.draw({ hot: { db: "accent", cache: "good" }, hotEdges: { "a1>db": "accent", "a1>cache": "good" } })],
        ["A load balancer spreads requests across app servers: round robin, least connections, or consistent hashing when requests should stick to one cache node.", [g.draw({ hot: { lb: "brand" }, hotEdges: { "lb>a1": "brand", "lb>a2": "brand" } }), chips("lbs", 480, 458, ["round robin", "least connections", "consistent hashing"], { size: 15, tone: "brand", hot: [0, 1, 2] })]],
      ];
    }),
  ],
  spot: {
    see: ["Repeated reads of the same hot data", "A database at its read limit", "Adding or removing cache or storage nodes"],
    use: "Cache-aside with LRU and TTL, plus consistent hashing",
    how: ["Cache hot reads; set a TTL", "Evict least recently used entries", "Place keys on a hash ring", "Adding a node moves about 1/N of the keys"],
  },
  check: {
    q: "A cluster grows from 3 to 4 cache servers. Which scheme moves the fewest keys?",
    options: ["hash(key) mod N", "Consistent hashing on a ring", "Both move the same"],
    answer: 1,
    why: "With a ring, only keys in the new server's arc move. With mod N, most keys change server when N changes.",
  },
  keep: ["LRU evicts the least recently used", "Cache-aside: check cache, then database", "Rings move about 1/N of keys"],
};

/* ---------- Rate limiting ---------- */

const TIMES_MS = [2000, 9000, 9200, 9400, 9600, 9800, 10000, 10200, 10400, 10600, 10800, 16000, 30000];
const LIMIT = 5;
const WINDOW = 10_000;
const tokenBucket = () => {
  const cap = LIMIT * WINDOW;
  let level = cap;
  let last = 0;
  const levels: [number, number][] = [[0, LIMIT]];
  const ok = TIMES_MS.map((t) => {
    const full = last + (cap - level) / LIMIT;
    if (full < t && level < cap) levels.push([full / 1000, LIMIT]);
    level = Math.min(cap, level + (t - last) * LIMIT);
    last = t;
    levels.push([t / 1000, level / WINDOW]);
    if (level >= WINDOW) {
      level -= WINDOW;
      levels.push([t / 1000, level / WINDOW]);
      return true;
    }
    return false;
  });
  levels.push([32, Math.min(LIMIT, (level + (32000 - last) * LIMIT) / WINDOW)]);
  return { ok, levels };
};
const fixedWindow = () => {
  const counts = new Map<number, number>();
  return TIMES_MS.map((t) => {
    const w = Math.floor(t / WINDOW);
    const c = counts.get(w) ?? 0;
    if (c < LIMIT) counts.set(w, c + 1);
    return c < LIMIT;
  });
};
const slidingLog = () => {
  let log: number[] = [];
  return TIMES_MS.map((t) => {
    log = log.filter((s) => s > t - WINDOW);
    if (log.length < LIMIT) {
      log.push(t);
      return true;
    }
    return false;
  });
};
const bucket = tokenBucket();
const LIMITERS: readonly (readonly [string, boolean[]])[] = [["fixed window", fixedWindow()], ["sliding log", slidingLog()], ["token bucket", bucket.ok]];
const timeRow = (y: number) => cells("tm", TIMES_MS.map((t) => fixed(t / 1000, t % 1000 ? 1 : 0)), { x: 140, y, cell: 52, h: 42, gap: 5, size: 15, mono: true });
const limiterRow = (k: number, y: number): Draw => {
  const [name, ok] = LIMITERS[k]!;
  const c = cells(`lr${k}`, ok.map((v) => (v ? "ok" : "429")), { x: 140, y, cell: 52, h: 40, gap: 5, size: 14, mono: true });
  return [
    text(`ln${k}`, 126, c.mid, name, { size: 15, wt: 700, a: "e", va: "mid" }),
    c.draw({ hot: Object.fromEntries(ok.map((v, i) => [i, (v ? "good" : "bad") as Tone])) }),
    text(`lc${k}`, c.right(TIMES_MS.length - 1) + 14, c.mid, `${ok.filter(Boolean).length} ok`, { size: 16, wt: 700, va: "mid" }),
  ];
};
const busiest = (ok: readonly boolean[], span: number) => {
  const allowed = TIMES_MS.filter((_, i) => ok[i]);
  return Math.max(...allowed.map((s) => allowed.filter((t) => s <= t && t < s + span).length));
};

const rateLimiting: Film = {
  slug: "rate-limiting",
  hook: "A client fires nine requests in under two seconds, and your limit of five per ten seconds lets them all through. How?",
  map: [
    ["A jar of tickets for the slide", "Token bucket", "Ticket"],
    ["One new ticket every two seconds", "Refill rate", "Hourglass"],
    ["An empty jar means wait", "HTTP 429 and backoff", "Timer"],
  ],
  scenes: [
    scene("Fixed windows leak at the edge", () => {
      const head = timeRow(150);
      const row = limiterRow;
      const label = text("tml", 126, head.mid, "time (s)", { size: 15, wt: 700, a: "e", va: "mid", c: "muted" });
      const boundary = line("wb", [head.right(5) + 2.5, 128, head.right(5) + 2.5, 270], { c: "accent", sw: 2.5, dash: true });
      const boundaryText = text("wbt", head.right(5) + 8, 128, "counter resets at 10 s", { size: 14, wt: 600, c: "accent" });
      const fixedRow = row(0, 220);
      return [
        ["The limit is 5 requests per 10 seconds. One client sends 13 requests, most of them in a burst around the 10-second mark.", [label, head.draw()]],
        ["A fixed window counts requests per clock window. The first window takes 5 and rejects the one at 9.8 seconds. At exactly 10 seconds the counter resets, so 5 more go straight through.", [label, head.draw(), fixedRow, boundary, boundaryText]],
        [`That lets ${busiest(LIMITERS[0]![1], 2000)} requests through in under 2 seconds, nearly twice the limit, right at the window boundary.`, [label, head.draw({ hot: range(1, 10), tone: "bad" }), fixedRow, boundary, boundaryText, note(`${busiest(LIMITERS[0]![1], 2000)} requests in 1.8 seconds: the boundary burst`, "bad")]],
      ];
    }),
    scene("Sliding log and token bucket", () => {
      const head = timeRow(130);
      const row = limiterRow;
      const label = text("tml", 126, head.mid, "time (s)", { size: 15, wt: 700, a: "e", va: "mid", c: "muted" });
      const p = plot({ id: "tk", x: 150, y: 150, w: 700, h: 240, xd: [0, 32], yd: [0, 5.6], xl: "seconds", yl: "tokens in the bucket" });
      const levelPlot: Draw = [
        p.axes({ xt: [0, 10, 20, 30], yt: [0, 1, 2, 3, 4, 5] }),
        p.series("lv", bucket.levels, { c: "brand", sw: 2.5 }),
        p.hline("one", 1, { c: "accent", dash: true, label: "1 token needed", from: 20, to: 32 }),
      ];
      return [
        ["A sliding log keeps a timestamp for every request and counts the last 10 seconds exactly. It allows 7, and never more than 5 in any 10-second span, at the cost of memory per request.", [label, head.draw(), row(0, 190), row(1, 245)]],
        ["A token bucket holds up to 5 tokens and earns one every 2 seconds. A full bucket absorbs the burst of 5, then answers 429 until tokens come back: 8 allowed.", [label, head.draw(), row(0, 190), row(1, 245), row(2, 300)]],
        [`Here is the bucket's level. Over long periods it averages the target rate, but a 10-second span can hold the capacity plus a refill: ${busiest(bucket.ok, WINDOW)} here. That burst allowance is deliberate.`, levelPlot],
      ];
    }),
    scene("Enforce it at the gateway", () => {
      const g = graph(
        "gw",
        {
          req: { x: 110, y: 270, label: "request" },
          gw: { x: 320, y: 270, label: "gateway", sub: "bucket per API key" },
          ok: { x: 580, y: 170, label: "forward to service" },
          rej: { x: 580, y: 370, label: "429 Too Many Requests", sub: "Retry-After: 2" },
          cl: { x: 820, y: 370, label: "client waits", sub: "backoff + jitter" },
        },
        [["req", "gw"], ["gw", "ok", "token taken"], ["gw", "rej", "bucket empty"], ["rej", "cl"]],
        { size: 16 },
      );
      return [
        ["In production the limiter runs at the gateway, keyed by user, API key or tenant. It adds the tokens earned since the last request and takes one atomically, often in a shared store such as Redis.", g.draw({ hide: ["rej", "cl"], hot: { gw: "brand", ok: "good" }, hotEdges: { "gw>ok": "good" } })],
        ["No token? Answer 429 right away, with a Retry-After header, before doing any expensive work.", g.draw({ hide: ["cl"], hot: { gw: "brand", rej: "bad" }, hotEdges: { "gw>rej": "bad" } })],
        ["Good clients wait, then back off exponentially with random jitter so retries do not arrive together. And count tokens in integer units: floating-point refills drift over long runs.", [g.draw({ hot: { gw: "brand", rej: "bad", cl: "good" }, hotEdges: { "gw>rej": "bad", "rej>cl": "good" } }), note("Limit early, answer 429 fast, back off with jitter", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["Abusive or buggy clients flooding an API", "Expensive endpoints that need protection", "Per-tenant fairness"],
    use: "A token bucket (or sliding window) per key at the gateway",
    how: ["Pick a key: user, API key, IP or tenant", "Refill tokens for elapsed time; take one atomically", "Reject with 429 and Retry-After", "Clients back off with jitter"],
  },
  check: {
    q: "A fixed window allows 5 requests per 10 seconds. What is the most it can let through in about 2 seconds?",
    options: ["5", "About 10, around a window boundary", "1"],
    answer: 1,
    why: "5 requests at the end of one window and 5 at the start of the next pass within moments of each other.",
  },
  keep: ["Fixed windows burst at boundaries", "Sliding logs are exact but cost memory", "Token buckets allow bounded bursts"],
};

/* ---------- Replication and queues ---------- */

const MESSAGES: readonly (readonly [string, number])[] = [["m1", 100], ["m2", -30], ["m2", -30], ["m3", 50], ["m1", 100], ["m4", -20]];
const naiveRunning = MESSAGES.reduce<number[]>((acc, [, v]) => [...acc, (acc.at(-1) ?? 0) + v], []);
const idemSteps = (() => {
  const seen = new Set<string>();
  let balance = 0;
  return MESSAGES.map(([id, v]) => {
    const dup = seen.has(id);
    if (!dup) {
      seen.add(id);
      balance += v;
    }
    return { dup, balance, seen: [...seen] };
  });
})();
const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`);
const QUORUM_ROWS = [[1, 1], [2, 2], [3, 1], [1, 3], [2, 1]] as const;

const replication: Film = {
  slug: "replication-queues",
  hook: "Your queue delivered the same payment twice. Is that a bug in the queue?",
  map: [
    ["The teacher repeats an announcement", "At-least-once delivery", "Repeat"],
    ["Check the number before writing it down", "Idempotent consumers", "ListChecks"],
    ["Three notebooks with the same notes", "Replicas and quorums", "Copy"],
  ],
  scenes: [
    scene("At least once means duplicates", () => {
      const msgs = cells("mq", MESSAGES.map(([id, v]) => `${id} ${signed(v)}`), { y: 160, cell: 112, h: 48, gap: 10, size: 17, mono: true });
      const naive = cells("nv", naiveRunning, { y: 290, cell: 112, h: 48, gap: 10, size: 18, mono: true });
      const dupSel = { 2: "accent", 4: "accent" } as const;
      const label = (id: string, y: number, s: string): Draw => text(id, msgs.x0 - 14, y, s, { size: 15, wt: 700, a: "e", va: "mid", c: "muted" });
      const frame = (n: number): Draw => [
        label("ql", msgs.mid, "queue"),
        msgs.draw({ hot: dupSel }),
        label("nl", naive.mid, "balance"),
        naive.draw({ show: n, hot: n === MESSAGES.length ? { 5: "bad" } : {} }),
        n ? msgs.pointer(n - 1, "applied", "brand") : null,
      ];
      return [
        ["A queue delivers account updates at least once. After a timeout, m2 is delivered again, and later m1 too. Each message carries a stable id.", frame(0)],
        [`A naive consumer applies every delivery. The duplicates add 100 and subtract 30 a second time, so the balance ends at ${naiveRunning.at(-1)} instead of 100.`, steps(...range(1, MESSAGES.length).map(frame))],
      ];
    }),
    scene("Make the consumer idempotent", () => {
      const msgs = cells("mq", MESSAGES.map(([id, v]) => `${id} ${signed(v)}`), { y: 150, cell: 112, h: 48, gap: 10, size: 17, mono: true });
      const bal = cells("ib", idemSteps.map((s) => s.balance), { y: 260, cell: 112, h: 48, gap: 10, size: 18, mono: true });
      const frame = (n: number): Draw => {
        const last = idemSteps[n - 1];
        return [
          text("ql", msgs.x0 - 14, msgs.mid, "queue", { size: 15, wt: 700, a: "e", va: "mid", c: "muted" }),
          msgs.draw({ hot: Object.fromEntries(idemSteps.slice(0, n).map((s, i) => [i, (s.dup ? "muted" : "good") as Tone])), dim: idemSteps.flatMap((s, i) => (i < n && s.dup ? [i] : [])) }),
          text("bl", bal.x0 - 14, bal.mid, "balance", { size: 15, wt: 700, a: "e", va: "mid", c: "muted" }),
          bal.draw({ show: n, hot: n === MESSAGES.length ? { 5: "good" } : {} }),
          last ? chip("seen", 480, 370, `processed ids: ${last.seen.join(", ")}`, { c: "brand", size: 16, mono: true }) : null,
          last?.dup ? chip("skip", 480, 420, "duplicate: acknowledge, skip", { c: "accent", size: 15 }) : null,
        ];
      };
      const g = graph(
        "dl",
        { q: { x: 130, y: 270, label: "queue" }, c: { x: 360, y: 270, label: "consumer" }, tx: { x: 640, y: 190, label: "one transaction", sub: "processed id + balance change" }, dlq: { x: 640, y: 360, label: "dead-letter queue", sub: "after repeated failures" } },
        [["q", "c"], ["c", "tx", "new id"], ["c", "dlq", "keeps failing"]],
        { size: 16 },
      );
      return [
        ["An idempotent consumer keeps a set of processed message ids. New ids are applied; repeats are acknowledged and skipped.", steps(...range(1, MESSAGES.length).map(frame))],
        [`The balance is right: ${idemSteps.at(-1)!.balance}, with ${idemSteps.filter((s) => s.dup).length} duplicates skipped. At-least-once delivery plus an idempotent consumer gives effectively-once processing.`, frame(MESSAGES.length)],
        ["Record the id and apply the change in one transaction, so a crash cannot do one without the other. A message that keeps failing goes to a dead-letter queue instead of blocking the rest.", [g.draw({ hot: { tx: "good", dlq: "bad" } }), note("Stable ids + dedupe + one transaction", "good")]],
      ];
    }),
    scene("Replicas and quorums", () => {
      const t = table("qt", ["W", "R", "R + W > 3?", "write failures tolerated", "read failures tolerated"], QUORUM_ROWS.map(([w, r]) => [w, r, r + w > 3 ? "yes" : "no", 3 - w, 3 - r]), { x: 110, y: 140, w: [70, 70, 150, 220, 220], rh: 46, size: 17 });
      return [
        ["Replicas add availability and read capacity, but copies can lag. With three replicas, a write that waits for W acknowledgements and a read that asks R replicas must overlap when R plus W is more than 3.", t.draw()],
        ["W = 2 and R = 2 overlap and still survive one failure on each side. W = 3 survives no write failures. W = 2 with R = 1 can miss the latest write.", t.draw({ hot: { 1: "good", 2: "accent", 4: "bad", 0: "bad" } })],
        ["During a network partition, choose: reject some requests to stay consistent, or accept them and reconcile later. PACELC adds: even without a partition, you trade latency against consistency.", [t.draw({ hot: { 1: "good" } }), note("Partition: consistency or availability. Else: latency or consistency", "brand")]],
      ];
    }),
  ],
  spot: {
    see: ["Messages that can be delivered twice", "Payments, counters or emails that must not repeat", "Replicas that may lag behind"],
    use: "Idempotent consumers, dead-letter queues and quorum settings",
    how: ["Give every message a stable id", "Skip ids already processed", "Commit id and effect in one transaction", "Choose R and W with R + W > N for fresh reads"],
  },
  check: {
    q: "A queue guarantees at-least-once delivery. How do you avoid charging a customer twice?",
    options: ["Trust the queue never to redeliver", "Make the consumer idempotent with a stable message id", "Process messages twice as fast"],
    answer: 1,
    why: "Redelivery is expected. Recording processed ids makes a repeat harmless.",
  },
  keep: ["At-least-once means duplicates", "Idempotent consumers make them harmless", "R + W > N for overlapping quorums"],
};

/* ---------- Consistency and quorums ---------- */

const combos = (n: number, k: number): number[][] => (k === 0 ? [[]] : range(0, n - 1).flatMap((i) => combos(n, k - 1).filter((c) => c.every((x) => x > i)).map((c) => [i, ...c])));
const staleReads = (n: number, w: number, r: number) => {
  let stale = 0;
  let total = 0;
  for (const ws of combos(n, w))
    for (const rs of combos(n, r)) {
      total += 1;
      if (!ws.some((x) => rs.includes(x))) stale += 1;
    }
  return [stale, total] as const;
};
const QUORUM_CASES = [[3, 1, 1], [3, 1, 2], [3, 2, 2], [3, 3, 1], [3, 1, 3], [5, 2, 2], [5, 3, 3]] as const;
const ACK_MS = [12, 30, 95];
const names = (c: readonly number[]) => c.map((i) => "ABC"[i]).join("");

const quorums: Film = {
  slug: "consistency-quorums",
  hook: "You wrote a value and immediately read it back, and got the old one. Which replicas did you ask?",
  map: [
    ["Telling two friends a new phone number", "A write quorum W", "Phone"],
    ["Asking two friends for it later", "A read quorum R", "Users"],
    ["2 + 2 is more than 3", "Overlap guarantees", "Merge"],
  ],
  scenes: [
    scene("Why R + W > N works", () => {
      const placements = (w: number, r: number) => {
        const ws = combos(3, w);
        const rs = combos(3, r);
        const m = matrix(`pm${w}${r}`, ws.map((a) => rs.map((b) => (a.some((x) => b.includes(x)) ? "fresh" : "stale"))), { x: 360, y: 160, cw: 96, ch: 52, gap: 6, size: 16, rows: ws.map((c) => `write ${names(c)}`), cols: rs.map((c) => `read ${names(c)}`) });
        const hot = Object.fromEntries(ws.flatMap((a, i) => rs.map((b, j) => [`${i},${j}`, (a.some((x) => b.includes(x)) ? "good" : "bad") as Tone])));
        return { m, hot };
      };
      const p11 = placements(1, 1);
      const p22 = placements(2, 2);
      const [s11, t11] = staleReads(3, 1, 1);
      const [s22, t22] = staleReads(3, 2, 2);
      const side = (s: string, c: Tone): Draw => text("sd", 720, 230, s, { size: 18, wt: 700, c, w: 200 });
      return [
        ["Three replicas, A, B and C, hold one value. A write waits for W acknowledgements; a read asks R replicas and keeps the newest version. Try W = 1 and R = 1 in every placement.", p11.m.draw()],
        [`A read misses the write whenever the two sets share no replica: ${s11} of ${t11} placements are stale.`, [p11.m.draw({ hot: p11.hot }), side(`W = 1, R = 1: stale in ${s11} of ${t11}`, "bad")]],
        [`With W = 2 and R = 2, any two replicas overlap any other two: stale reads in ${s22} of ${t22}. That is the rule: R plus W greater than N.`, [p22.m.draw({ hot: p22.hot }), side(`W = 2, R = 2: stale in ${s22} of ${t22}`, "good")]],
      ];
    }),
    scene("Bigger clusters, slower writes", () => {
      const t = table("qc", ["N", "W", "R", "R + W > N", "stale placements"], QUORUM_CASES.map(([n, w, r]) => {
        const [s, tot] = staleReads(n, w, r);
        return [n, w, r, r + w > n ? "yes" : "no", `${s} of ${tot}`];
      }), { x: 160, y: 120, w: [80, 80, 80, 150, 200], rh: 42, size: 17 });
      const b = bars("ack", { x: 200, y: 160, w: 560, h: 230, max: 100, labels: ["W = 1", "W = 2", "W = 3"], fmt: (v) => `${v} ms`, size: 16, title: "write latency: wait for the W-th acknowledgement" });
      return [
        [`With five replicas, W = 2 and R = 2 still read stale data in ${staleReads(5, 2, 2)[0]} of 100 placements: 2 + 2 is not more than 5. W = 3 and R = 3 fixes it.`, t.draw({ hot: { 5: "bad", 6: "good" } })],
        ["Quorums cost latency. Replicas acknowledge after 12, 30 and 95 milliseconds. W = 2 waits for the second fastest, 30; W = 3 waits for the slowest, 95.", b.draw(ACK_MS, { c: "brand", hot: { 1: "good", 2: "bad" } })],
        ["Majority quorums balance freshness, availability and latency. When you need a single agreed order of writes, use consensus, such as Raft or Paxos.", [b.draw(ACK_MS, { c: "brand", hot: { 1: "good", 2: "bad" } }), note("Majorities: fresh reads without waiting for the slowest", "good")]],
      ];
    }),
    scene("Read repair", () => {
      const pos: Record<string, number> = { A: 300, B: 480, C: 660 };
      const replica = (n: string, v: number, down = false): Draw => circle(`rp${n}`, pos[n]!, 270, 42, { c: down ? "muted" : v === 2 ? "good" : "sky", look: down ? "dash" : "soft", label: `${n}: v${v}`, size: 18, ...(down ? { sub: "unreachable" } : {}) });
      const writer = box("wr", 380, 110, 200, 46, "write version 2", { c: "brand", look: "soft", size: 16 });
      const reader = box("rd", 470, 400, 180, 46, "reader, R = 2", { c: "accent", look: "soft", size: 16 });
      const wArrows: Draw = ["A", "B"].map((n) => arrow(`wa${n}`, 480, 160, pos[n]!, 222, { c: "brand", sw: 2.5 }));
      const rArrows: Draw = ["B", "C"].map((n) => arrow(`ra${n}`, 560, 396, pos[n]!, 318, { c: "accent", sw: 2.5 }));
      return [
        ["Now write version 2 while C is unreachable. A and B acknowledge, W = 2 is met, and the write succeeds after 30 milliseconds.", [writer, wArrows, replica("A", 2), replica("B", 2), replica("C", 1, true)]],
        ["C comes back, still on version 1. A reader asks B and C, sees versions 2 and 1, and returns the newest: version 2. The overlap at B saved it.", [replica("A", 2), replica("B", 2), replica("C", 1), reader, rArrows, chip("ans", 820, 423, "returns version 2", { c: "good", size: 15 })]],
        ["Then the reader writes version 2 back to C: read repair. All three converge. Background anti-entropy catches keys nobody reads, and version vectors handle concurrent writes.", [replica("A", 2), replica("B", 2), replica("C", 2), reader, arrow("fix", 560, 396, 660, 318, { c: "good", sw: 3 }), chip("ans", 820, 423, "C repaired to version 2", { c: "good", size: 15 })]],
      ];
    }),
  ],
  spot: {
    see: ["Replicated data that must read fresh", "Choosing how many replicas to wait for", "Replicas that missed writes while down"],
    use: "Quorum reads and writes with R + W > N, plus read repair",
    how: ["Pick N for durability", "Choose W and R so R + W > N", "Return the newest version among R replies", "Repair stale replicas on read and in the background"],
  },
  check: {
    q: "With N = 5 replicas, which setting guarantees that every read overlaps the latest write?",
    options: ["W = 2, R = 2", "W = 3, R = 3", "W = 1, R = 4"],
    answer: 1,
    why: "3 + 3 = 6 is greater than 5, so every read set shares a replica with every write set. 2 + 2 and 1 + 4 are not greater than 5.",
  },
  keep: ["R + W > N: reads overlap writes", "W = N waits for the slowest replica", "Read repair heals stale copies"],
};

/* ---------- Reliability: SLOs and retries ---------- */

const TOTAL = 1_000_000;
const GOOD = 999_500;
const TARGET = 0.999;
const allowedBad = TOTAL * (1 - TARGET);
const badRequests = TOTAL - GOOD;
const FRACTIONS = [0.25, 0.5, 0.75, 0.5];
const ceilings = FRACTIONS.map((_, i) => Math.min(800, 100 * 2 ** i));
const delays = FRACTIONS.map((x, i) => Math.round(ceilings[i]! * x));
const jitterDraw = lehmer(77);
const herd = range(0, 7).map(() => Math.round(jitterDraw() * 800));

const reliability: Film = {
  slug: "service-reliability",
  hook: "A dependency hiccups and a thousand clients retry at once. Does that help, or make it worse?",
  map: [
    ["999 of 1,000 lunches on time", "An SLO", "Target"],
    ["The one allowed miss", "The error budget", "Wallet"],
    ["Asking again, politely", "Bounded retries with jitter", "RefreshCw"],
  ],
  scenes: [
    scene("A target and its budget", () => {
      const lines: [string, Tone][] = [
        ["SLI: requests that succeed within 300 ms", "ink"],
        ["SLO: 99.9% of eligible requests", "brand"],
        [`budget: ${int(TOTAL)} x 0.1% = ${int(allowedBad)} bad requests`, "accent"],
      ];
      const show = (n: number): Draw => lines.slice(0, n).map(([s, c], i) => text(`sl${i}`, 80, 160 + i * 52, s, { size: 20, wt: 700, c, mono: i === 2 }));
      const used = badRequests / allowedBad;
      const t = tank("bt", 760, 150, 90, 220, 1 - used, { c: "good", label: "budget left", value: `${int(allowedBad - badRequests)} of ${int(allowedBad)}` });
      return [
        ["Start from what users need: a successful response within 300 milliseconds. That measurement is the SLI. The SLO sets the target: 99.9 percent of eligible requests.", show(2)],
        [`Over a million eligible requests, 99.9 percent allows ${int(allowedBad)} bad ones. That allowance is the error budget: room for releases, experiments and bad luck.`, show(3)],
        [`${int(badRequests)} requests failed, so half the budget remains, and the burn rate is ${fixed(badRequests / allowedBad, 2)}. If the budget runs out, slow risky changes until reliability recovers.`, [show(3), t, chip("burn", 805, 420, `burn rate ${fixed(badRequests / allowedBad, 2)}`, { c: "good", size: 15 })]],
      ];
    }),
    scene("Back off, with jitter", () => {
      const p = plot({ id: "rt", x: 160, y: 140, w: 600, h: 250, xd: [0.4, 4.6], yd: [0, 900], xl: "retry number", yl: "delay (ms)" });
      const axes = p.axes({ xt: [[1, "1"], [2, "2"], [3, "3"], [4, "4"]], yt: [0, 200, 400, 600, 800] });
      const ceil: Draw = ceilings.map((c, i) => p.bar(`c${i}`, i + 0.62, i + 0.98, c, { c: "muted", fo: 0.35, label: i === 3 ? `${c} cap` : `${c}` }));
      const real: Draw = delays.map((d, i) => p.bar(`d${i}`, i + 1.02, i + 1.38, d, { c: "brand", label: `${d}` }));
      const key = (n: number): Draw => [
        rect("rt-k0", 230, 168, 16, 16, { c: "muted", look: "solid", fo: 0.35, r: 3 }),
        text("rt-k0t", 256, 176, "ceiling: the longest it may wait", { size: 15, va: "mid" }),
        n > 1 ? rect("rt-k1", 230, 198, 16, 16, { c: "brand", look: "solid", r: 3 }) : null,
        n > 1 ? text("rt-k1t", 256, 206, "jittered delay: what it waits", { size: 15, va: "mid", c: "brand" }) : null,
      ];
      return [
        ["When a call fails for a transient reason, retry, but not right away. The ceiling doubles each time: 100, 200, 400, then 800 milliseconds, where it is capped.", [axes, ceil, key(1)]],
        [`Full jitter picks a random delay below each ceiling. Here: ${delays.join(", ")} milliseconds. At most ${delays.length + 1} attempts, and ${delays.reduce((a, b) => a + b, 0)} ms of waiting in total.`, [axes, ceil, real, key(2)]],
      ];
    }),
    scene("Why jitter, and where to stop", () => {
      const pa = plot({ id: "ja", x: 110, y: 150, w: 320, h: 230, xd: [0, 800], yd: [0.3, 8.7], xl: "retry time (ms)" });
      const pb = plot({ id: "jb", x: 540, y: 150, w: 320, h: 230, xd: [0, 800], yd: [0.3, 8.7], xl: "retry time (ms)" });
      const panel = (p: typeof pa, xs: readonly number[], c: Tone, title: string): Draw => [
        p.axes({ xt: [0, 400, 800], yt: [] }),
        text(`${title}t`, p.x + p.w / 2, p.y - 16, title, { size: 16, wt: 700, a: "m", c }),
        xs.map((x, i) => p.dot(`c${i}`, x, i + 1, { c, r: 6 })),
      ];
      const g = graph(
        "dl",
        {
          chk: { x: 170, y: 250, label: "time and budget left?" },
          att: { x: 470, y: 250, label: "attempt", sub: "with idempotency key" },
          done: { x: 770, y: 250, label: "done", sub: "success or permanent error" },
          wait: { x: 470, y: 410, label: "wait with jitter", sub: "then check again" },
          deg: { x: 170, y: 410, label: "degrade or fail fast" },
        },
        [["chk", "att", "yes"], ["chk", "deg", "no"], ["att", "done"], ["att", "wait", "retryable"], ["wait", "chk"]],
        { size: 16 },
      );
      return [
        ["Why jitter? Eight clients fail together. Without jitter they all retry at the same instant, and the overload repeats.", [panel(pa, herd.map(() => 400), "bad", "no jitter: all at 400 ms"), panel(pb, herd, "good", "full jitter: spread out")]],
        ["Every call also carries a deadline, passed downstream. Before each attempt, check the time left, the attempt count and a retry budget. Retry at one layer only.", g.draw({ hide: ["done", "wait"], hot: { chk: "brand" } })],
        ["A timeout means the outcome is unknown, so only retry what is safe to repeat. When time or budget runs out, return a clear degraded answer instead of piling on load.", [g.draw({ hot: { chk: "brand", wait: "accent", deg: "bad", done: "good" } })]],
      ];
    }),
  ],
  spot: {
    see: ["A latency or availability target", "Dependencies that fail transiently", "Retry storms after an outage"],
    use: "SLOs with error budgets, deadlines and capped jittered retries",
    how: ["Define the SLI and the SLO window", "Budget = eligible x (1 - target)", "Retry once per layer with capped full jitter", "Propagate deadlines; degrade when they expire"],
  },
  check: {
    q: "Why add random jitter to retry delays?",
    options: ["To make retries faster", "So clients that failed together do not retry together", "To skip the deadline check"],
    answer: 1,
    why: "Synchronized retries recreate the spike that caused the failure. Jitter spreads them out.",
  },
  keep: ["Budget = eligible x (1 - target)", "Capped exponential backoff with jitter", "Deadlines bound every retry"],
};

/* ---------- Storage engines ---------- */

const fnv1a = (s: string) => {
  let h = 2166136261;
  for (const ch of s) {
    h = (h ^ ch.charCodeAt(0)) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
};
const mix = (h: number) => (h ^ (h >>> 16)) >>> 0;
const bloomPositions = (key: string, m: number, k: number) => {
  const h1 = mix(fnv1a(key));
  const h2 = (mix(fnv1a(`${key}#`)) | 1) >>> 0;
  return range(0, k - 1).map((i) => (h1 + i * h2) % m);
};
const bloomBits = (keys: readonly string[], m: number, k: number) => {
  const bits = Array<number>(m).fill(0);
  for (const key of keys) for (const p of bloomPositions(key, m, k)) bits[p] = 1;
  return bits;
};
const mightContain = (bits: readonly number[], key: string, k: number) => bloomPositions(key, bits.length, k).every((p) => bits[p] === 1);
const bigFilter = bloomBits(range(1, 40).map((i) => `user:${i}`), 256, 3);
const falsePositives = range(1001, 3000).filter((i) => mightContain(bigFilter, `user:${i}`, 3)).length;
const theoryFp = (1 - Math.exp((-3 * 40) / 256)) ** 3;
const LSM_WRITES: readonly (readonly [string, string])[] = [["k01", "a1"], ["k02", "b1"], ["k03", "c1"], ["k04", "d1"], ["k05", "e1"], ["k03", "c2"], ["k06", "f1"], ["k07", "g1"], ["k01", "a2"], ["k08", "h1"], ["k07", "g2"], ["k05", "e2"], ["k09", "i1"]];
type Run = { entries: [string, string][]; bits: number[] };
const lsmStates = (() => {
  let memtable = new Map<string, string>();
  const runs: Run[] = [];
  return LSM_WRITES.map(([k, v]) => {
    memtable.set(k, v);
    if (memtable.size >= 4) {
      const entries = [...memtable.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
      runs.unshift({ entries, bits: bloomBits(entries.map(([key]) => key), 64, 3) });
      memtable = new Map();
    }
    return { memtable: [...memtable.entries()], runs: runs.map((r) => r) };
  });
})();
const finalLsm = lsmStates.at(-1)!;
const merged = new Map<string, string>();
for (const run of [...finalLsm.runs].reverse()) for (const [k, v] of run.entries) merged.set(k, v);
const mergedEntries = [...merged.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
const k03Positions = bloomPositions("k03", 64, 3);
const liveKeys = new Set(LSM_WRITES.map(([k]) => k)).size;
const absentReads = (useBloom: boolean) => range(0, 49).reduce((s, i) => s + finalLsm.runs.filter((r) => !useBloom || mightContain(r.bits, `x${String(i).padStart(2, "0")}`, 3)).length, 0);

const storage: Film = {
  slug: "storage-engines",
  hook: "Why do some databases take writes at enormous speed, while others shine at reads?",
  map: [
    ["A tidy filing cabinet", "B-tree pages updated in place", "Folder"],
    ["An inbox sorted into boxes later", "LSM trees and compaction", "Inbox"],
    ["'Definitely not in here' notes", "Bloom filters", "StickyNote"],
  ],
  scenes: [
    scene("Writes go to memory, then to sorted files", () => {
      const frame = (i: number): Draw => {
        const st = lsmStates[i]!;
        const mem = cells("mt", range(0, 3).map((j) => (st.memtable[j] ? st.memtable[j]!.join(" ") : "")), { x: 220, y: 130, cell: 118, h: 44, gap: 8, size: 15, mono: true });
        return [
          text("wl", 480, 108, `write ${i + 1} of ${LSM_WRITES.length}: ${LSM_WRITES[i]!.join(" = ")}`, { size: 15, wt: 700, a: "m", c: "brand" }),
          text("mtl", 206, mem.mid, "memtable", { size: 15, wt: 700, a: "e", va: "mid", c: "brand" }),
          mem.draw({ hot: st.memtable.length ? { [st.memtable.length - 1]: "brand" } : {} }),
          st.runs.map((run, r) => {
            const c = cells(`run${st.runs.length - r}`, run.entries.map((e) => e.join(" ")), { x: 220, y: 220 + r * 62, cell: 118, h: 44, gap: 8, size: 15, mono: true });
            return [text(`rl${st.runs.length - r}`, 206, c.mid, `run ${st.runs.length - r}${r === 0 ? " (newest)" : ""}`, { size: 15, wt: 700, a: "e", va: "mid", c: "muted" }), c.draw({ hot: r === 0 && st.memtable.length === 0 ? range(0, 3) : [], tone: "good" })];
          }),
        ];
      };
      return [
        ["An LSM tree appends each write to a log for durability, then puts it in a small sorted table in memory, the memtable. This one holds four entries.", steps(...range(0, 3).map(frame))],
        ["When the memtable fills, it is written out as a sorted, immutable file in one sequential write. Updates never touch old files: k03 gets a new value, c2, in a newer run.", steps(...range(4, 7).map(frame))],
        [`After ${LSM_WRITES.length} writes: ${finalLsm.runs.length} sorted runs plus ${finalLsm.memtable.length} key in memory, ${finalLsm.runs.length * 4 + finalLsm.memtable.length} entries stored for ${liveKeys} live keys. Old versions take space until compaction.`, steps(...range(8, 12).map(frame))],
      ];
    }),
    scene("Reads check newest first", () => {
      const mem = cells("mt", range(0, 3).map((j) => (finalLsm.memtable[j] ? finalLsm.memtable[j]!.join(" ") : "")), { x: 300, y: 120, cell: 118, h: 42, gap: 8, size: 15, mono: true });
      const runRow = (r: number, focus?: { tone?: Tone; cell?: number; filter?: string }): Draw => {
        const run = finalLsm.runs[r]!;
        const n = finalLsm.runs.length - r;
        const c = cells(`run${n}`, run.entries.map((e) => e.join(" ")), { x: 300, y: 196 + r * 64, cell: 118, h: 42, gap: 8, size: 15, mono: true });
        return [
          text(`rl${n}`, 286, c.mid, `run ${n}`, { size: 15, wt: 700, a: "e", va: "mid", c: "muted" }),
          c.draw(focus?.cell !== undefined ? { hot: { [focus.cell]: "good" } } : focus?.tone === "muted" ? { dim: range(0, 3) } : {}),
          focus?.filter ? chip(`bf${n}`, 150, c.mid, focus.filter, { c: focus.filter.startsWith("no") ? "good" : "accent", size: 14 }) : null,
        ];
      };
      const memRow: Draw = [text("mtl", 286, mem.mid, "memtable", { size: 15, wt: 700, a: "e", va: "mid", c: "brand" }), mem.draw()];
      const run2Cell = finalLsm.runs[1]!.entries.findIndex(([k]) => k === "k03");
      const b = bars("ab", { x: 200, y: 170, w: 560, h: 200, max: 160, labels: ["Bloom filters off", "Bloom filters on"], horizontal: true, labelW: 160, fmt: (v) => `${v} disk reads`, size: 16, title: "50 lookups of keys that do not exist" });
      return [
        ["Look up k03. The memtable holds the newest data, so check it first: not there. Then check the runs, newest first. Run 3's Bloom filter says 'definitely not here', so skip it without touching disk.", [memRow, runRow(0, { tone: "muted", filter: "no: skip" }), runRow(1), runRow(2)]],
        ["Run 2's filter says 'maybe'. One disk read finds k03 = c2, the newest value. The older run 1 is never read.", [memRow, runRow(0, { tone: "muted", filter: "no: skip" }), runRow(1, { cell: run2Cell, filter: "maybe: read" }), runRow(2, { tone: "muted" })]],
        [`Bloom filters matter most for keys that do not exist. Fifty such lookups cost ${absentReads(false)} disk reads when every run is checked, and ${absentReads(true)} with filters.`, b.draw([absentReads(false), absentReads(true)], { c: "brand", hot: { 0: "bad", 1: "good" } })],
      ];
    }),
    scene("Filters, compaction and the choice", () => {
      const bits = finalLsm.runs[0]!.bits;
      const m = matrix("bm", range(0, 7).map((r) => range(0, 7).map((c) => bits[r * 8 + c]!)), { x: 110, y: 130, cw: 36, ch: 32, gap: 4, size: 14 });
      const hot = Object.fromEntries(k03Positions.map((p) => [`${Math.floor(p / 8)},${p % 8}`, (bits[p] ? "accent" : "bad") as Tone]));
      const zero = k03Positions.find((p) => !bits[p]);
      const merged8 = cells("mg", mergedEntries.map((e) => e.join(" ")), { y: 220, cell: 100, h: 46, gap: 6, size: 14, mono: true });
      const c = cards(
        "be",
        [
          { t: "B-tree", s: "Pages updated in place with a write-ahead log. Fast, predictable reads; random writes. PostgreSQL, InnoDB.", icon: "Folder", c: "brand" },
          { t: "LSM tree", s: "Sequential writes, then background compaction. Great write throughput; reads may check several files. RocksDB, Cassandra.", icon: "Inbox", c: "accent" },
        ],
        { x: 60, y: 130, w: 840, h: 180 },
      );
      return [
        [`A Bloom filter is a bit array. Each key sets 3 bits; a lookup checks the same 3. Any zero means definitely absent. For k03 in run 3, bit ${zero} is zero. Measured false positives on a 256-bit filter: ${fixed(falsePositives / 2000, 3)}, against ${fixed(theoryFp, 3)} in theory, and never a false negative.`, [m.draw({ hot }), text("bmt", 470, 180, `k03 hashes to bits ${k03Positions.join(", ")}`, { size: 17, wt: 700, mono: true }), text("bmz", 470, 222, `bit ${zero} is 0: k03 is not in run 3`, { size: 17, wt: 700, c: "bad" }), text("bmf", 470, 280, `false positives: ${falsePositives} of 2,000`, { size: 16, wt: 600, c: "muted" })]],
        [`Compaction merges runs oldest first, so newer values overwrite older ones. Three runs become one run of ${mergedEntries.length} entries, with c2 for k03, and old versions are gone.`, [text("mgt", 480, 180, "after compaction: one sorted run", { size: 16, wt: 700, a: "m", c: "good" }), merged8.draw({ hot: mergedEntries.flatMap(([, v], i) => (v.endsWith("2") ? [i] : [])), tone: "good" })]],
        ["So: B-trees update pages in place for fast, predictable reads. LSM trees make writes sequential and pay with compaction and extra reads. Choose by the workload.", c.draw()],
      ];
    }),
  ],
  spot: {
    see: ["Write-heavy workloads such as logs, events or metrics", "Read-heavy transactional workloads", "Lookups of keys that are often absent"],
    use: "B-tree or LSM storage, with Bloom filters per file",
    how: ["B-tree for read-heavy, update-in-place workloads", "LSM for high write throughput", "Bloom filters skip files that cannot hold the key", "Tune compaction for space and read amplification"],
  },
  check: {
    q: "A Bloom filter says a key is 'possibly present'. What do you know?",
    options: ["The key is definitely in the file", "The key may be in the file; you must read it to be sure", "The key is definitely absent"],
    answer: 1,
    why: "Bloom filters have false positives but no false negatives. Only 'definitely absent' is certain.",
  },
  keep: ["B-trees: update in place", "LSM: memtable, sorted runs, compaction", "Bloom filters: 'no' is certain"],
};

export const systemDesign: Film[] = [estimation, caching, rateLimiting, replication, quorums, reliability, storage];
