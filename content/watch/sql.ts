/** Storyboards: joins, query order, window functions, SCD2, indexes and transactions. */
import { arrow, bars, box, chip, code, graph, lanes, line, note, range, rect, scene, stat, steps, table, text, treeLayout } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

const customers = [[1, "Ada"], [2, "Grace"], [3, "Linus"], [4, "Margaret"]];
const orders = [[101, 1, 30.5], [102, 1, 20], [103, 2, 99.9], [104, 3, 12], [105, 3, 8], [106, 9, 15]];
const joins: Film = {
  slug: "joins-and-keys",
  hook: "Two piles of cards. Which ones survive when you match them?",
  map: [
    ["The customer card", "A row with a primary key", "IdCard"],
    ["The number written on the order", "A foreign key", "Hash"],
    ["Pairing cards with the same number", "A join on the key", "Link"],
  ],
  scenes: [
    scene("Pair the cards by number", () => {
      const c = table("c", ["id", "name"], customers, { x: 70, y: 150, w: [60, 120], rh: 44, size: 17, title: "customers" });
      const o = table("o", ["order", "cust", "amount"], orders, { x: 620, y: 128, w: [80, 70, 100], rh: 44, size: 17, title: "orders" });
      const link = (oi: number, ci: number, tone: Tone) => line(`l${oi}`, [c.right + 4, c.mid(ci), 614, o.mid(oi)], { c: tone, sw: 2 });
      const pairs: [number, number][] = [[0, 0], [1, 0], [2, 1], [3, 2], [4, 2]];
      return [
        ["Customers on the left, orders on the right. Each order carries the id of its customer. That id is the key that connects the two tables.", [c.draw(), o.draw()]],
        ["A join draws a line between every order and the customer with the same id. Ada has two orders, Grace one, Linus two.", steps(...[1, 3, 5].map((n) => [c.draw(), o.draw(), pairs.slice(0, n).map(([oi, ci]) => link(oi, ci, "brand"))]))],
        ["Two cards have no partner. Margaret never ordered, and order one hundred six points to customer nine, who does not exist. What happens to them depends on the join you choose.", [c.draw({ hot: { 3: "accent" } }), o.draw({ hot: { 5: "bad" } }), pairs.map(([oi, ci]) => link(oi, ci, "brand"))]],
      ];
    }),
    scene("Inner, left and anti", () => {
      const rows = [["Ada", 101], ["Ada", 102], ["Grace", 103], ["Linus", 104], ["Linus", 105], ["Margaret", null]];
      const t = table("j", ["customer", "order"], rows, { x: 100, y: 140, w: [160, 110], rh: 40, size: 17 });
      return [
        ["An inner join keeps only pairs. Five rows. Margaret and the orphan order disappear without a sound.", [t.draw({ rows: [0, 1, 2, 3, 4] }), text("k", 520, 200, "INNER JOIN", { size: 24, wt: 700, mono: true, c: "brand" }), stat("n", 600, 300, "5 rows", "only matching pairs", "brand", 34, 260)]],
        ["A left join keeps every customer. Margaret appears once, with an empty order. Six rows. Count orders, and she gets zero instead of vanishing.", [t.draw({ hot: { 5: "accent" } }), text("k", 520, 200, "LEFT JOIN", { size: 24, wt: 700, mono: true, c: "accent" }), stat("n", 600, 300, "6 rows", "every customer kept", "accent", 34, 260)]],
        ["And the anti-join asks the opposite question: which orders have no customer at all? It finds order one hundred six. Run it as a data quality check.", [code("q", ["SELECT o.*", "FROM orders o", "LEFT JOIN customers c", "  ON o.customer_id = c.id", "WHERE c.id IS NULL"], { x: 100, y: 150, w: 400, size: 17 }).draw({ hot: { 4: "bad" } }), stat("n", 700, 260, "1 orphan", "order 106 → customer 9", "bad", 34, 260)]],
      ];
    }),
    scene("When joins multiply rows", () => {
      const a = table("a", ["customer", "orders"], [["Ada", 2], ["Grace", 1]], { x: 90, y: 160, w: [130, 90], rh: 44, size: 17, title: "per customer" });
      const b = table("b", ["customer", "address"], [["Ada", "home"], ["Ada", "office"], ["Grace", "home"]], { x: 400, y: 160, w: [120, 110], rh: 44, size: 17, title: "addresses" });
      return [
        ["Join on a key that is not unique, and rows multiply. Ada has two addresses, so every Ada row appears twice. Her two orders become four.", [a.draw({ hot: { 0: "accent" } }), b.draw({ hot: { 0: "accent", 1: "accent" } }), stat("x", 790, 250, "2 × 2", "Ada's rows after the join", "bad", 36, 200)]],
        ["Two habits prevent it. Check that the right side is unique on the key before you join. And aggregate first, then join one row per customer.", [a.draw(), b.draw(), note("Know the grain of both sides before every join", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Data spread over several tables with ids", "A report where rows went missing or doubled", "'Customers without orders', 'orders without customers'"],
    use: "The join that keeps the rows you need",
    how: ["Matches only: INNER JOIN", "Keep every left row: LEFT JOIN + COALESCE", "Rows with no partner: LEFT JOIN ... IS NULL", "Compare row counts before and after"],
  },
  check: {
    q: "You LEFT JOIN customers to orders, then add WHERE o.amount > 10. What happens to customers without orders?",
    options: ["They stay, with NULL amounts", "They disappear, because NULL > 10 is not true", "The query fails"],
    answer: 1,
    why: "WHERE runs after the join and drops rows where the test is not TRUE. Move the condition into the ON clause to keep them.",
  },
  keep: ["Inner joins drop rows silently, left joins keep them", "A non-unique key multiplies rows", "Anti-joins find broken references"],
};

const order: Film = {
  slug: "sql-query-order",
  hook: "SQL is written SELECT first. So why can't WHERE use a column alias from SELECT?",
  map: [
    ["Fetching the fruit", "FROM and JOIN", "Apple"],
    ["Throwing out bruised pieces", "WHERE filters rows", "Trash2"],
    ["Dropping bowls with too little", "HAVING filters groups", "Funnel"],
  ],
  scenes: [
    scene("The order SQL really runs in", () => {
      const written = ["SELECT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY", "LIMIT"];
      const runs = ["FROM", "WHERE", "GROUP BY", "HAVING", "SELECT", "ORDER BY", "LIMIT"];
      const tones: Record<string, Tone> = { FROM: "brand", WHERE: "accent", "GROUP BY": "violet", HAVING: "violet", SELECT: "good", "ORDER BY": "sky", LIMIT: "sky" };
      const col = (list: string[], x: number, p = "k", o = 1): Draw => list.map((k, i) => box(`${p}${k.replace(" ", "")}`, x, 136 + i * 46, 180, 38, k, { c: tones[k]!, size: 17, mono: true, o }));
      return [
        ["This is the order in which we write a query. It starts with SELECT.", [text("h1", 230, 116, "as written", { size: 16, wt: 700, a: "m", c: "muted" }), col(written, 140)]],
        ["And this is the order in which the database thinks about it. First the rows, then the filter, then the groups, and only then the output columns.", [text("h1", 230, 116, "as written", { size: 16, wt: 700, a: "m", c: "muted" }), col(written, 140, "w", 0.45), text("h2", 680, 116, "as it runs", { size: 16, wt: 700, a: "m", c: "brand" }), col(runs, 590), arrow("a", 350, 300, 570, 300, { c: "muted", sw: 2.5 })]],
        ["That explains the classic error. An alias is born in SELECT, step five. WHERE runs at step two, so the alias does not exist yet. ORDER BY comes later and can use it.", [text("h2", 680, 116, "as it runs", { size: 16, wt: 700, a: "m", c: "brand" }), col(runs, 590), chip("al", 400, 339, "avg_salary is created here", { c: "good", size: 16 }), arrow("a2", 520, 339, 584, 339, { c: "good" }), note("WHERE cannot see SELECT aliases. ORDER BY can.", "good")]],
      ];
    }),
    scene("WHERE filters rows, HAVING filters groups", () => {
      const emp = [["eng", 90, 100], ["eng", 70, null], ["sales", 55, 100], ["sales", 50, 50], ["ops", 40, null], ["ops", 40, 0]];
      const t = table("e", ["dept", "salary", "bonus"], emp, { x: 90, y: 140, w: [110, 100, 100], rh: 40, size: 17 });
      const g = table("g", ["dept", "avg salary"], [["eng", 80], ["sales", 52.5], ["ops", 40]], { x: 560, y: 160, w: [110, 140], rh: 44, size: 17 });
      return [
        ["Six employees. GROUP BY puts them into one group per department, and the average is computed per group.", [t.draw({ hot: { 0: "brand", 1: "brand", 2: "accent", 3: "accent", 4: "violet", 5: "violet" } }), arrow("a", 410, 250, 548, 250, { c: "muted" }), g.draw()]],
        ["HAVING runs after the grouping. Keep departments with an average above fifty: eng and sales stay, ops is dropped. WHERE could not do this, because averages do not exist yet when WHERE runs.", [t.draw(), arrow("a", 410, 250, 548, 250, { c: "muted" }), g.draw({ hot: { 0: "good", 1: "good" }, dim: [2] }), code("h", ["HAVING AVG(salary) > 50"], { x: 560, y: 340, w: 290, size: 16 }).draw()]],
      ];
    }),
    scene("NULL is not a value, it is a question mark", () => {
      const rows = [[90, 100, "FALSE"], [70, null, "UNKNOWN"], [55, 100, "FALSE"], [50, 50, "TRUE"], [40, null, "UNKNOWN"], [40, 0, "TRUE"]];
      const t = table("n", ["salary", "bonus", "bonus <> 100"], rows, { x: 150, y: 140, w: [110, 110, 170], rh: 40, size: 17 });
      const fixed = table("n2", ["salary", "bonus", "COALESCE(bonus, 0) <> 100"], rows.map((r) => [r[0]!, r[1]!, r[1] === 100 ? "FALSE" : "TRUE"]), { x: 110, y: 140, w: [100, 100, 280], rh: 40, size: 17 });
      return [
        ["How many people did not get a bonus of one hundred? Four, you would think. But the query says two.", [t.draw({ hideCols: [2] }), stat("r", 720, 260, "2 rows", "WHERE bonus <> 100", "bad", 38, 220)]],
        ["Comparing NULL with anything gives UNKNOWN, not true. WHERE keeps only true rows, so both unknown bonuses vanish. Count star counts six rows, count bonus only four.", [t.draw({ cell: { "1,2": "accent", "4,2": "accent", "3,2": "good", "5,2": "good" } }), stat("r", 720, 260, "2 rows", "WHERE bonus <> 100", "bad", 38, 220)]],
        ["Decide what a missing bonus means. If it means zero, say so with coalesce, and four rows match.", [fixed.draw({ cell: { "1,2": "good", "4,2": "good", "3,2": "good", "5,2": "good" } }), stat("r", 760, 260, "4 rows", "missing bonus counted as 0", "good", 38, 240)]],
      ];
    }),
  ],
  spot: {
    see: ["'Column not found' for an alias in WHERE", "A filter on an aggregate like AVG or COUNT", "Counts that are lower than expected"],
    use: "Think in execution order",
    how: ["FROM → WHERE → GROUP BY → HAVING", "→ SELECT → ORDER BY → LIMIT", "Row filters in WHERE, group filters in HAVING", "Handle NULL explicitly: IS NULL or COALESCE"],
  },
  check: {
    q: "Why is WHERE dept = 'eng' usually faster than HAVING dept = 'eng'?",
    options: ["HAVING is deprecated", "WHERE drops rows before grouping, so less work is done", "They are always equally fast"],
    answer: 1,
    why: "Filtering early means fewer rows to group. Many planners push such filters down anyway, but writing it in WHERE states the intent.",
  },
  keep: ["SQL runs FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY", "WHERE filters rows, HAVING filters groups", "NULL compared to anything is UNKNOWN"],
};

const sales = [["Ada", "01-01", 30], ["Ada", "01-03", 20], ["Ada", "01-07", 50], ["Grace", "01-02", 99], ["Grace", "01-05", 10], ["Linus", "01-04", 15]];
const windows: Film = {
  slug: "window-functions",
  hook: "How do you add a running total to every row, without losing a single row?",
  map: [
    ["Kids lined up inside each team", "PARTITION BY team, ORDER BY height", "Users"],
    ["Everyone keeps their place", "No rows are collapsed", "ListOrdered"],
    ["'I am the 2nd tallest on my team'", "RANK() over the partition", "Medal"],
  ],
  scenes: [
    scene("GROUP BY collapses, windows do not", () => {
      const t = table("w", ["customer", "day", "amount", "running", "rank"], sales.map((r, i) => [...r, [30, 50, 100, 99, 109, 15][i]!, [2, 3, 1, 1, 2, 1][i]!]), { x: 110, y: 140, w: [130, 100, 110, 120, 90], rh: 42, size: 17 });
      const g = table("g", ["customer", "total"], [["Ada", 100], ["Grace", 109], ["Linus", 15]], { x: 110, y: 160, w: [130, 110], rh: 42, size: 17 });
      const tones: Record<number, Tone> = { 0: "brand", 1: "brand", 2: "brand", 3: "accent", 4: "accent", 5: "violet" };
      return [
        ["GROUP BY answers 'total per customer', but six rows become three. The individual orders are gone.", g.draw({ hot: { 0: "brand", 1: "accent", 2: "violet" } })],
        ["A window function keeps all six rows. First, PARTITION BY splits them into one window per customer. Nothing is merged.", t.draw({ hot: tones, hideCols: [3, 4] })],
        ["Inside each window, ORDER BY day lines the rows up, and SUM runs along them: thirty, fifty, one hundred. At Grace it starts again from zero.", steps(...range(1, 6).map((n) => t.draw({ hot: tones, hideCols: [4], vals: Object.fromEntries(range(n, 5).map((r) => [`${r},3`, ""])) })))],
        ["RANK orders each window by amount instead. Ada's fifty is first, thirty second, twenty third. Every row now knows its place in its own group.", t.draw({ hot: tones, cols: { 4: "good" } })],
      ];
    }),
    scene("Top one per group with a CTE", () => {
      const q = code("q", ["WITH ranked AS (", "  SELECT *, RANK() OVER (", "    PARTITION BY customer", "    ORDER BY amount DESC) AS r", "  FROM orders)", "SELECT * FROM ranked", "WHERE r = 1"], { x: 70, y: 140, w: 420, size: 16 });
      const t = table("t", ["customer", "amount", "r"], [["Ada", 50, 1], ["Ada", 30, 2], ["Ada", 20, 3], ["Grace", 99, 1], ["Grace", 10, 2], ["Linus", 15, 1]], { x: 560, y: 140, w: [120, 100, 60], rh: 40, size: 17 });
      return [
        ["Window functions run in the SELECT step, after WHERE. So you cannot filter on the rank in the same query. Wrap the ranking in a common table expression first.", [q.draw({ hot: [0, 1, 2, 3, 4] }), t.draw()]],
        ["Then the outer query keeps rank one. The biggest order per customer, in two readable steps.", [q.draw({ hot: { 5: "good", 6: "good" } }), t.draw({ rows: [0, 3, 5], hot: [0, 3, 5], tone: "good" }), note("Rank inside a CTE, filter outside", "good")]],
      ];
    }),
    scene("Ties: three ways to count places", () => {
      const t = table("r", ["score", "ROW_NUMBER", "RANK", "DENSE_RANK"], [[95, 1, 1, 1], [90, 2, 2, 2], [90, 3, 2, 2], [80, 4, 4, 3]], { x: 160, y: 160, w: [110, 170, 120, 170], rh: 48, size: 18 });
      return [
        ["Two people score ninety. ROW_NUMBER gives them two and three, in an order that may change between runs unless you add a tie-breaker.", t.draw({ hideCols: [2, 3], hot: { 1: "accent", 2: "accent" } })],
        ["RANK gives both a two and skips three. DENSE_RANK gives both a two and continues with three. Choose on purpose: top three people, or top three scores?", [t.draw({ hot: { 1: "accent", 2: "accent" }, cols: { 2: "brand", 3: "violet" } }), note("Ties decide which function is correct", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["Running totals, moving averages, previous row", "Rank or top N inside each group", "You need group values but must keep every row"],
    use: "A window function",
    how: ["SUM(x) OVER (PARTITION BY g ORDER BY t)", "RANK() OVER (PARTITION BY g ORDER BY x DESC)", "LAG(x) OVER (PARTITION BY g ORDER BY t)", "Filter on the result in an outer query or CTE"],
    code: true,
  },
  check: {
    q: "A running total uses ORDER BY day, but two orders share the same day. With the default frame, what happens?",
    options: ["Each row gets its own running value", "Both rows get the same value, including both orders", "The query fails"],
    answer: 1,
    why: "The default frame is RANGE, which treats rows with equal ORDER BY values as peers. Use ROWS or add a tie-breaker for row-by-row totals.",
  },
  keep: ["Windows compute across rows without collapsing them", "PARTITION BY picks the group, ORDER BY the sequence", "Rank in a CTE, filter outside"],
};

const scd: Film = {
  slug: "scd2-dimensions",
  hook: "A customer moves from Austin to Denver. Where did last year's sales happen?",
  map: [
    ["The old address card", "The previous dimension row", "IdCard"],
    ["Stamping 'valid until today'", "Closing the row: valid_to", "Stamp"],
    ["Writing a new card", "A new version with a new key", "Plus"],
  ],
  scenes: [
    scene("Facts point at descriptions", () => {
      const g = graph("s", { fact: { x: 480, y: 280, label: "fact_sales", sub: "one row per order line", w: 220, h: 72 }, cust: { x: 200, y: 160, label: "dim_customer" }, prod: { x: 760, y: 160, label: "dim_product" }, date: { x: 200, y: 410, label: "dim_date" }, store: { x: 760, y: 410, label: "dim_store" } }, [["fact", "cust", "customer_key"], ["fact", "prod", "product_key"], ["fact", "date", "date_key"], ["fact", "store", "store_key"]], { size: 17 });
      return [
        ["A star schema puts the events with numbers in the middle: the fact table. Around it sit the dimensions, which describe who, what, when and where.", g.draw({ hot: { fact: "brand" } })],
        ["The first decision is the grain: what exactly is one fact row? One order line, here. Every number and every key must match that grain.", [g.draw({ hot: { fact: "brand" }, hotEdges: ["fact>cust", "fact>prod", "fact>date", "fact>store"] }), note("Declare the grain before adding any column", "good")]],
      ];
    }),
    scene("Close the old row, open a new one", () => {
      const rows = [[1, "C1", "Austin", "2025-01-01", "2026-03-01", 0], [2, "C2", "Boston", "2025-01-01", "9999-12-31", 1], [3, "C1", "Denver", "2026-03-01", "9999-12-31", 1], [4, "C3", "Chicago", "2026-03-01", "9999-12-31", 1]];
      const t = table("d", ["key", "id", "city", "valid_from", "valid_to", "current"], rows, { x: 70, y: 150, w: [70, 70, 110, 160, 160, 100], rh: 46, size: 17 });
      const open = { "0,4": "9999-12-31", "0,5": 1 };
      return [
        ["The batch on March first says: C1 now lives in Denver, C2 still in Boston, and C3 is new. Match each record to the current row with the same customer id.", t.draw({ rows: [0, 1], vals: open })],
        ["C2 has not changed, so nothing is written. Running the load twice changes nothing either. C1 has moved: stamp the Austin row as valid until March first, and no longer current.", steps(t.draw({ rows: [0, 1], vals: open, hot: { 1: "muted" } }), t.draw({ rows: [0, 1], hot: { 0: "accent" }, cell: { "0,4": "accent", "0,5": "accent" } }))],
        ["Then insert Denver as a new version with a new surrogate key, and C3 as a brand new customer. Exactly one current row per customer.", [t.draw({ hot: { 2: "good", 3: "good" } }), note("Old facts keep pointing at key 1: Austin", "good", 440)]],
      ];
    }),
    scene("Ask about any day in the past", () => {
      const l = lanes("t", { t: [2025, 2027], lanes: ["C1 key 1", "C1 key 3"], x: 260, w: 600, y: 170, lh: 70, labelW: 140 });
      return [
        ["Each version covers a time range. Austin from the start of 2025 until March 2026, Denver from then on.", [l.base([[2025, "2025"], [2026.17, "2026-03-01"], [2027, "2027"]]), l.span("a", 0, 2025, 2026.17, "Austin", { c: "muted" }), l.span("d", 1, 2026.17, 2027, "Denver", { c: "brand" })]],
        ["To find the city on any date, pick the row where valid from is at most that day, and the day is before valid to. The interval is half open, so March first belongs to Denver only.", [l.base([[2025, "2025"], [2026.17, "2026-03-01"], [2027, "2027"]]), l.span("a", 0, 2025, 2026.17, "Austin", { c: "muted" }), l.span("d", 1, 2026.17, 2027, "Denver", { c: "brand" }), l.cursor(2025.5, "2025-06-30 → Austin", "accent", "c1"), l.cursor(2026.5, "2026-07-01 → Denver", "good", "c2"), note("valid_from ≤ day < valid_to", "good", 420)]],
      ];
    }),
  ],
  spot: {
    see: ["Reports must show history 'as it was'", "Attributes change slowly: address, segment, owner", "A history that must not be overwritten"],
    use: "SCD Type 2 versioned rows",
    how: ["Match on the natural key, compare attributes", "Changed: close the old row, insert a new one", "Unchanged: write nothing (idempotent)", "Look up with valid_from ≤ day < valid_to"],
  },
  check: {
    q: "You overwrite the city in place (Type 1). What happens to a report of 2025 sales by city?",
    options: ["Nothing changes", "Last year's Austin sales are now reported as Denver", "The report fails"],
    answer: 1,
    why: "Type 1 rewrites history. Use Type 2 when reports must reflect what was true at the time.",
  },
  keep: ["Facts hold numbers at one declared grain", "Type 2 keeps history: close the old row, add a new one", "Half-open intervals: the change day belongs to the new row"],
};

const indexes: Film = {
  slug: "indexes-query-plans",
  hook: "A hundred thousand rows. Why can the database find one in sixteen steps?",
  map: [
    ["The index at the back of a book", "A sorted copy with pointers to rows", "BookOpen"],
    ["Jumping to the letter V", "Searching the B-tree", "Search"],
    ["A phone book: last, then first name", "A composite index", "Book"],
  ],
  scenes: [
    scene("Scan everything, or jump", () => {
      const b = bars("b", { x: 200, y: 170, w: 560, h: 220, max: 80000, labels: ["full scan", "index lookup"], fmt: (v) => Math.round(v).toLocaleString("en-US"), title: "Rows checked to find user 77,777" });
      return [
        ["Without an index, the database reads row after row until it finds user seventy-seven thousand seven hundred seventy-seven. That is seventy-seven thousand checks.", b.draw([77777, null], { c: "bad" })],
        ["An index keeps the ids sorted. Halve, halve, halve: sixteen checks. The bar is too small to see.", [b.draw([77777, 16], { hot: { 0: "bad", 1: "good" } }), note("log₂(100,000) ≈ 17 checks", "good")]],
      ];
    }),
    scene("Inside a B-tree", () => {
      const lay = treeLayout({ id: "root", label: "40k | 80k", kids: [{ id: "a", label: "10k | 25k" }, { id: "b", label: "55k | 70k" }, { id: "c", label: "88k | 95k", kids: [] }] }, { x: 120, y: 160, w: 720, dy: 130 });
      const g = graph("bt", { ...lay.nodes, leaf: { x: 600, y: 420, label: "rows 70,001 to 80,000" } }, [...lay.edges, ["b", "leaf"]], { size: 17, h: 50 });
      return [
        ["Real indexes are B-trees. Each page holds many sorted keys and points to the pages below. The tree is wide and shallow: three or four levels hold millions of rows.", g.draw({ hide: ["leaf"] })],
        ["To find seventy-seven thousand, compare with the root: between forty and eighty thousand, so follow the middle pointer. Then above seventy thousand. One more page, and we have the row.", [g.draw({ hot: ["root", "b", "leaf"], hotEdges: ["root>b", "b>leaf"], dim: ["a", "c"] }), note("Each level reads one page", "good")]],
      ];
    }),
    scene("Column order matters", () => {
      const t = table("c", ["country", "city", "row"], [["DE", "Berlin", 1], ["DE", "Munich", 2], ["FR", "Lyon", 3], ["FR", "Paris", 4], ["IN", "Delhi", 5], ["US", "Austin", 6], ["US", "Berlin", 7]], { x: 120, y: 140, w: [120, 130, 80], rh: 38, size: 17, title: "index on (country, city)" });
      return [
        ["This index is sorted by country first, then by city inside each country, like a phone book by last name, then first name.", t.draw()],
        ["WHERE country is DE: all matches sit together at the top. Find the start and the end of that range, and you are done.", [t.draw({ hot: [0, 1], tone: "good" }), stat("s", 700, 250, "33 checks", "for 25,000 rows", "good", 34, 240)]],
        ["WHERE city is Berlin: the Berlins are scattered, one under Germany and one under the US. The sort order does not help, so the planner reads everything.", [t.draw({ hot: [0, 6], tone: "bad" }), stat("s", 700, 250, "full scan", "the leading column is missing", "bad", 34, 260), note("A composite index helps only from its leftmost column", "accent")]],
      ];
    }),
  ],
  spot: {
    see: ["A slow query filters or joins on a column", "EXPLAIN shows a sequential scan on a big table", "Frequent lookups by the same columns"],
    use: "An index that matches the query",
    how: ["Index the columns in WHERE, JOIN and ORDER BY", "Equality columns first, range column last", "Check the plan: EXPLAIN ANALYZE", "Every index slows down writes: keep the useful ones"],
  },
  check: {
    q: "A column has only two values, each in half of the rows. Will an index on it speed up WHERE flag = true?",
    options: ["Yes, indexes always help", "Probably not: reading half the table through random lookups is slower than a scan", "Only for small tables"],
    answer: 1,
    why: "Indexes pay off when they select a small share of rows. For half the table, a sequential scan is usually cheaper.",
  },
  keep: ["An index is a sorted copy with pointers: O(log n) lookups", "Composite indexes work from the leftmost column", "Read the query plan instead of guessing"],
};

const transactions: Film = {
  slug: "transactions-normalization",
  hook: "Money leaves one account, then the server crashes. Where did the money go?",
  map: [
    ["Moving coins between piggy banks", "A transaction", "Coins"],
    ["Putting everything back", "ROLLBACK", "Undo2"],
    ["Nobody counts halfway through", "Isolation", "EyeOff"],
  ],
  scenes: [
    scene("All or nothing", () => {
      const acct = (a: number, b: number, state: string, tone: Tone): Draw => [box("al", 150, 190, 220, 110, `alice ${a}`, { c: "brand", size: 24, icon: "Wallet" }), box("bo", 590, 190, 220, 110, `bob ${b}`, { c: "violet", size: 24, icon: "Wallet" }), chip("tot", 480, 360, `total ${a + b}`, { c: a + b === 150 ? "good" : "bad", size: 18 }), chip("st", 480, 150, state, { c: tone, size: 16, mono: true })];
      return [
        ["Alice sends thirty to Bob. Two writes: take thirty from Alice, add thirty to Bob. Inside a transaction, nobody else sees anything until both are done.", steps(acct(100, 50, "BEGIN", "muted"), [acct(70, 50, "debit alice", "accent"), arrow("m", 380, 245, 580, 245, { c: "accent", sw: 3, label: "30", lc: "accent" })], acct(70, 80, "COMMIT", "good"))],
        ["Now imagine no transaction, and a crash right after the debit. Alice lost thirty, Bob got nothing, and the total is one hundred twenty. Money vanished.", acct(70, 50, "crash after debit", "bad")],
        ["With a transaction, the half-done change is rolled back after the crash. Alice has her hundred again, and the total is one hundred fifty. Atomic: all or nothing.", [acct(100, 50, "ROLLBACK", "good"), note("Atomicity: no half-done change is ever visible", "good")]],
      ];
    }),
    scene("Two clients, one lost update", () => {
      const l = lanes("u", { t: [0, 6], lanes: ["client A", "client B", "stored value"], x: 220, w: 620, y: 150, lh: 76, labelW: 140 });
      return [
        ["Two clients each add ten to a counter of one hundred. Both read one hundred at the same moment.", [l.base(), l.event("ra", 0, 1, "read 100", { c: "brand" }), l.event("rb", 1, 1.5, "read 100", { c: "accent" }), l.span("v", 2, 0, 6, "100", { c: "muted" })]],
        ["Both write one hundred ten. The second write overwrites the first, and one addition is lost. The counter should be one hundred twenty.", [l.base(), l.event("ra", 0, 1, "read 100", { c: "brand" }), l.event("rb", 1, 1.5, "read 100", { c: "accent" }), l.event("wa", 0, 3, "write 110", { c: "brand" }), l.event("wb", 1, 3.5, "write 110", { c: "accent" }), l.span("v", 2, 0, 3, "100", { c: "muted" }), l.span("v2", 2, 3, 6, "110", { c: "bad" })]],
        ["Lock the row while you work on it, with select for update, or use serializable isolation. Then B waits for A, reads one hundred ten, and writes one hundred twenty.", [l.base(), l.event("ra", 0, 1, "read 100", { c: "brand" }), l.event("wa", 0, 2, "write 110", { c: "brand" }), l.event("rb", 1, 3, "read 110", { c: "accent" }), l.event("wb", 1, 4, "write 120", { c: "accent" }), l.span("v", 2, 0, 2, "100", { c: "muted" }), l.span("v2", 2, 2, 4, "110", { c: "muted" }), l.span("v3", 2, 4, 6, "120", { c: "good" }), note("SELECT ... FOR UPDATE, or serializable isolation", "good", 446)]],
      ];
    }),
    scene("Store each fact once", () => {
      const before = table("b", ["order", "customer", "city"], [[1, "ana", "Lisbon"], [2, "ana", "Lisbon"], [3, "ben", "Oslo"], [4, "ben", "Oslo"]], { x: 80, y: 150, w: [80, 110, 110], rh: 42, size: 17, title: "orders with the city copied" });
      const o = table("o", ["order", "customer"], [[1, "ana"], [2, "ana"], [3, "ben"], [4, "ben"]], { x: 500, y: 150, w: [80, 110], rh: 42, size: 17, title: "orders" });
      const c = table("c", ["customer", "city"], [["ana", "Lisbon"], ["ben", "Oslo"]], { x: 720, y: 150, w: [100, 100], rh: 42, size: 17, title: "customers" });
      return [
        ["Here the customer's city is copied onto every order. When Ana moves, four rows must change, and if one update is missed, the data contradicts itself.", before.draw({ cols: { 2: "accent" } })],
        ["Normalize: the city depends on the customer, not on the order, so it moves to a customers table. One fact, one place. Analytics tables may copy it again on purpose, for speed.", [before.draw({ cols: { 2: "accent" } }), arrow("a", 410, 250, 490, 250, { c: "good" }), o.draw(), c.draw({ cols: { 1: "good" } }), note("3NF: every column depends on the key, the whole key, nothing but the key", "good")]],
      ];
    }),
  ],
  spot: {
    see: ["Several writes that must succeed together", "Counters, balances or stock levels under load", "The same fact copied into many rows"],
    use: "Transactions, the right isolation, normal forms",
    how: ["BEGIN ... COMMIT around related writes", "Read-modify-write: lock the row or use serializable", "Retry on serialization failures", "Normalize writes, denormalize reads on purpose"],
  },
  check: {
    q: "Under read committed isolation, two users book the last seat after both checked it was free. What went wrong?",
    options: ["Durability failed", "Both checks ran before either write, and nothing forced them into an order", "The seat table was not normalized"],
    answer: 1,
    why: "Read committed allows this race. Lock the seat row, add a unique constraint, or use serializable isolation.",
  },
  keep: ["A transaction is all or nothing", "Read-modify-write races need locks or stronger isolation", "Each fact in exactly one place"],
};

export const sql: Film[] = [joins, order, windows, scd, indexes, transactions];
void rect;
