/** Storyboards: ETL and CDC, warehouses and lakehouses, record linkage, Spark shuffles, health data standards, streaming windows, quality gates and research data management. */
import { arrow, bars, box, cards, cells, chip, chips, code, fixed, graph, matrix, plot, range, rect, scene, stat, steps, table, text } from "@/lib/watch/kit";
import type { Draw, Film, Tone } from "@/lib/watch/types";

/* ---------- ETL, ELT and change data capture ---------- */

type Customer = { name: string; country: string };
type Change = readonly [lsn: number, op: "insert" | "update" | "delete", key: number, data: Partial<Customer>];
const SNAPSHOT_LSN = 100;
const SNAPSHOT: readonly (readonly [number, Customer])[] = [
  [1, { name: "Ada", country: "CA" }],
  [2, { name: "Grace", country: "UK" }],
  [3, { name: "Linus", country: "FI" }],
];
const CHANGES: readonly Change[] = [
  [102, "insert", 4, { name: "Margaret", country: "US" }],
  [101, "update", 2, { country: "US" }],
  [104, "update", 4, { country: "UK" }],
  [100, "update", 1, { country: "CA" }],
  [103, "delete", 3, {}],
  [101, "update", 2, { country: "US" }],
];
const cdcOrder = CHANGES.map((_, i) => i).sort((a, b) => CHANGES[a]![0] - CHANGES[b]![0]);
const cdcSteps = (() => {
  const table = new Map<number, Customer>(SNAPSHOT.map(([k, v]) => [k, { ...v }]));
  let last = SNAPSHOT_LSN;
  return cdcOrder.map((i) => {
    const [lsn, op, key, data] = CHANGES[i]!;
    const before = table.get(key);
    const skip = lsn <= last;
    if (!skip) {
      if (op === "insert") table.set(key, { name: data.name ?? "", country: data.country ?? "" });
      else if (op === "update" && before) table.set(key, { name: data.name ?? before.name, country: data.country ?? before.country });
      else table.delete(key);
      last = lsn;
    }
    return { i, lsn, op, key, skip, last, before, rows: new Map(table) };
  });
})();
type CdcStep = (typeof cdcSteps)[number];
const cdcApplied = cdcSteps.filter((s) => !s.skip).length;
const cdcFinal = cdcSteps.at(-1)!;
const cdcNote = (s: CdcStep): string => {
  if (s.skip) return s.lsn === SNAPSHOT_LSN ? `LSN ${s.lsn}: already in the snapshot, skip` : `LSN ${s.lsn} again: a repeat, skip`;
  const row = s.rows.get(s.key);
  if (s.op === "insert") return `LSN ${s.lsn}: insert ${row?.name}, ${row?.country}`;
  if (s.op === "delete") return `LSN ${s.lsn}: delete ${s.before?.name}`;
  return `LSN ${s.lsn}: ${row?.name} moves to ${row?.country}`;
};

const cdc: Film = {
  slug: "etl-elt-cdc",
  hook: "Your warehouse copy of the customer table is a day old. Reload all of it every hour, or stream only what changed?",
  map: [
    ["Photocopying the whole address book", "A full reload", "Copy"],
    ["A numbered note for every change", "Change data capture", "StickyNote"],
    ["Apply notes in order, skip repeats", "Ordered, idempotent apply", "ListOrdered"],
  ],
  scenes: [
    scene("ETL or ELT", () => {
      const g = graph(
        "pl",
        {
          s1: { x: 110, y: 190, label: "source DB", icon: "Database" },
          e1: { x: 290, y: 190, label: "extract" },
          t1: { x: 470, y: 190, label: "transform", sub: "outside the warehouse" },
          l1: { x: 650, y: 190, label: "load" },
          w1: { x: 820, y: 190, label: "warehouse", sub: "clean tables only" },
          s2: { x: 110, y: 350, label: "source DB", icon: "Database" },
          e2: { x: 290, y: 350, label: "extract" },
          l2: { x: 470, y: 350, label: "load raw" },
          w2: { x: 650, y: 350, label: "warehouse", sub: "raw tables kept" },
          t2: { x: 820, y: 350, label: "transform", sub: "SQL models inside" },
        },
        [["s1", "e1"], ["e1", "t1"], ["t1", "l1"], ["l1", "w1"], ["s2", "e2"], ["e2", "l2"], ["l2", "w2"], ["w2", "t2"]],
        { size: 16 },
      );
      const etl = text("etl", 48, 140, "ETL: transform, then load", { size: 17, wt: 700, c: "brand" });
      const elt = text("elt", 48, 300, "ELT: load raw, then transform inside", { size: 17, wt: 700, c: "good" });
      return [
        ["ETL extracts data from the source, transforms it on a separate server, and loads only clean, shaped tables. Detail dropped on the way is gone for good.", [etl, g.draw({ show: ["s1", "e1", "t1", "l1", "w1"], hot: { t1: "brand" } })]],
        ["ELT loads the raw data first and transforms it inside the warehouse with SQL. When business logic changes, rerun the models over the raw tables; no new extract needed.", [etl, elt, g.draw({ hot: { w2: "good", t2: "good" } })]],
        ["Either way, the hard part is freshness. Reloading everything is simple but heavy. Querying by updated_at misses deletes, because a deleted row leaves nothing to find. Change data capture reads the database log instead.", [etl, elt, g.draw({}), chips("fr", 480, 450, ["full reload: simple, heavy", "updated_at query: misses deletes", "log-based CDC: every change, in order"], { size: 15, hot: { 0: "accent", 1: "bad", 2: "good" } })]],
      ];
    }),
    scene("A snapshot plus a change log", () => {
      const ev = cells("ev", CHANGES.map(([lsn, op, key]) => `${lsn} ${op} ${key}`), { y: 145, cell: 126, h: 44, gap: 8, size: 15, mono: true });
      const t = table("cu", ["id", "name", "country"], [[1, "Ada", "CA"], [2, "Grace", "UK"], [3, "Linus", "FI"]], { x: 300, y: 250, w: [70, 150, 110], rh: 36, size: 16 });
      const base: Draw = [text("cut", 300, 232, `warehouse copy at LSN ${SNAPSHOT_LSN}`, { size: 15, wt: 600, c: "muted" }), t.draw(), stat("lsn", 790, 300, String(SNAPSHOT_LSN), "last applied LSN", "brand")];
      const repeats = cdcSteps.filter((s) => s.skip).map((s) => s.i);
      return [
        [`Start with a consistent snapshot of the source table and record the log position it reflects: LSN ${SNAPSHOT_LSN}. Three customers: Ada in Canada, Grace in the UK, Linus in Finland.`, base],
        ["From then on, every insert, update and delete streams from the database log. Delivery is at least once and can reorder: 102 arrives before 101, and 101 arrives twice.", [base, text("evt", ev.x0, 122, "change events, in arrival order", { size: 15, wt: 600, c: "muted" }), ev.draw({ hot: { 1: "accent", 5: "accent" } })]],
        [`So sort by LSN, the log's own order. ${SNAPSHOT_LSN} is already in the snapshot, and the second 101 is a repeat: both will be skipped.`, [base, text("evt", ev.x0, 122, "change events, sorted by LSN", { size: 15, wt: 600, c: "muted" }), ev.draw({ order: cdcOrder, hot: Object.fromEntries(repeats.map((i) => [i, "bad" as Tone])) })]],
      ];
    }),
    scene("Apply each change once", () => {
      const ev = cells("ev", CHANGES.map(([lsn, op, key]) => `${lsn} ${op} ${key}`), { y: 145, cell: 126, h: 44, gap: 8, size: 15, mono: true });
      const t = table("cu", ["id", "name", "country"], [[1, "Ada", "CA"], [2, "Grace", "UK"], [3, "Linus", "FI"], [4, "Margaret", "US"]], { x: 300, y: 250, w: [70, 150, 110], rh: 36, size: 16 });
      const tableAt = (state: ReadonlyMap<number, Customer>, d: { hot?: Partial<Record<number, Tone>>; cell?: Record<string, Tone> } = {}): Draw =>
        t.draw({
          rows: [...state.keys()].sort((a, b) => a - b).map((k) => k - 1),
          vals: Object.fromEntries([...state].flatMap(([k, v]) => [[`${k - 1},1`, v.name], [`${k - 1},2`, v.country]])),
          ...(d.hot ? { hot: d.hot } : {}),
          ...(d.cell ? { cell: d.cell } : {}),
        });
      const frame = (k: number, final = false): Draw => {
        const s = cdcSteps[k]!;
        const hot: Partial<Record<number, Tone>> = {};
        const dim: number[] = [];
        cdcSteps.forEach((u, j) => {
          if (j < k || final) {
            if (u.skip) dim.push(u.i);
            else hot[u.i] = "good";
          }
        });
        if (!final) hot[s.i] = s.skip ? "bad" : "brand";
        const changed = !final && !s.skip;
        return [
          text("evt", ev.x0, 122, "change events, sorted by LSN", { size: 15, wt: 600, c: "muted" }),
          ev.draw({ order: cdcOrder, hot, dim }),
          text("cut", 300, 232, "warehouse copy", { size: 15, wt: 600, c: "muted" }),
          tableAt(s.rows, changed && s.op === "insert" ? { hot: { [s.key - 1]: "good" } } : changed && s.op === "update" ? { cell: { [`${s.key - 1},2`]: "good" } } : {}),
          stat("lsn", 790, 300, String(s.last), "last applied LSN", "brand"),
          final ? null : text("st", 480, 452, cdcNote(s), { size: 17, wt: 700, a: "m", c: s.skip ? "bad" : "good" }),
        ];
      };
      const merge = code(
        "mg",
        ["MERGE INTO customers AS t", "USING latest_changes AS c ON t.id = c.id", "WHEN MATCHED AND c.op = 'delete' THEN DELETE", "WHEN MATCHED THEN UPDATE SET country = c.country", "WHEN NOT MATCHED THEN INSERT (id, name, country)", "  VALUES (c.id, c.name, c.country);"],
        { y: 170, w: 600, lang: "sql", title: "one micro-batch, newest event per key" },
      );
      return [
        ["Walk the sorted events, remembering the last applied LSN, and skip anything at or below it. Grace moves to the US, Margaret is inserted, Linus is deleted, then Margaret moves to the UK.", steps(...cdcSteps.map((_, k) => frame(k)))],
        [`The copy now matches the source as of LSN ${cdcFinal.last}: ${cdcApplied} events applied, ${cdcSteps.length - cdcApplied} skipped, and the delete made it through, which an updated_at query would have missed.`, [frame(cdcSteps.length - 1, true), chip("sum", 480, 452, `applied ${cdcApplied}, skipped ${cdcSteps.length - cdcApplied}`, { c: "good", size: 16 })]],
        ["In production, a tool such as Debezium reads the log and publishes these events. The warehouse applies each micro-batch with one MERGE, keyed by primary key, keeping only the newest event per key.", merge.draw({ hot: { 2: "bad", 3: "brand", 4: "good" } })],
      ];
    }),
  ],
  spot: {
    see: ["A warehouse copy of an operational database", "Deletes that must reach the copy", "Events that arrive late or twice"],
    use: "A snapshot plus log-based CDC, applied in LSN order",
    how: ["Snapshot and record its LSN", "Stream inserts, updates and deletes from the log", "Sort by LSN; skip at or below the last applied", "MERGE each micro-batch by key"],
  },
  check: {
    q: "The last applied LSN is 103. An update with LSN 101 arrives. What should happen?",
    options: ["Apply it: updates are always safe", "Skip it: it is at or below the last applied position", "Stop the pipeline and reload"],
    answer: 1,
    why: "Everything at or below the last applied LSN is already reflected; applying 101 again could overwrite newer data.",
  },
  keep: ["ELT: load raw, transform in the warehouse", "CDC reads the log: inserts, updates, deletes", "Order by LSN; skip at or below the last applied"],
};

/* ---------- Warehouses and lakehouses ---------- */

const COLUMNS: readonly (readonly [string, number])[] = [["order_id", 8], ["ts", 8], ["country", 2], ["customer_id", 8], ["amount", 8], ["status", 1], ["notes", 120]];
const NEEDED = new Set(["ts", "country", "amount"]);
const COUNTRIES = ["DE", "FR", "IN", "US"];
const LAKE_FILES = range(1, 30).flatMap((day) => COUNTRIES.map((country, c) => ({ day, country, rows: 2_000_000 + ((day * 37 + c * 101) % 50) * 100_000 })));
const ROW_BYTES = COLUMNS.reduce((n, [, b]) => n + b, 0);
const NEEDED_BYTES = COLUMNS.reduce((n, [c, b]) => n + (NEEDED.has(c) ? b : 0), 0);
const LAKE_ROWS = LAKE_FILES.reduce((n, f) => n + f.rows, 0);
const inDays = (day: number) => day >= 10 && day <= 12;
const lakeScan = (columnar: boolean, prune: boolean, skip: boolean) => {
  const hit = LAKE_FILES.filter((f) => (!prune || inDays(f.day)) && (!skip || f.country === "DE"));
  return { files: hit.length, gb: (hit.reduce((n, f) => n + f.rows, 0) * (columnar ? NEEDED_BYTES : ROW_BYTES)) / 1e9 };
};
const ROW_SCAN = lakeScan(false, false, false);
const COL_SCAN = lakeScan(true, false, false);
const PRUNED = lakeScan(true, true, false);
const SKIPPED = lakeScan(true, true, true);
const PRICE_PER_TB = 5;
const monthlyUsd = (gb: number) => (gb / 1000) * PRICE_PER_TB * 24 * 30;

const lakehouse: Film = {
  slug: "warehouse-lakehouse",
  hook: `One query sums three days of sales in Germany. Why does it read ${fixed(ROW_SCAN.gb, 0)} gigabytes, and how do you make it read a quarter of one?`,
  map: [
    ["Pulling only the price page from each book", "Columnar storage", "Table"],
    ["Walking straight to three shelves", "Partition pruning", "Folder"],
    ["Spine labels listing what is inside", "Min/max file statistics", "Tag"],
  ],
  scenes: [
    scene("Read only the columns you need", () => {
      const b = bars("cb", { x: 90, y: 150, w: 500, h: 270, max: 130, labels: COLUMNS.map(([c]) => c), horizontal: true, labelW: 120, fmt: (v) => `${v} B`, size: 15, title: "bytes per row, by column" });
      const widths = COLUMNS.map(([, w]) => w);
      const needed = Object.fromEntries(COLUMNS.flatMap(([c], i) => (NEEDED.has(c) ? [[i, "brand" as Tone]] : [])));
      const rowStat = stat("rs", 770, 190, `${fixed(ROW_SCAN.gb, 2)} GB`, "a row store reads, per query", "bad");
      const colStat = stat("cs", 770, 320, `${fixed(COL_SCAN.gb, 2)} GB`, `columnar: ${fixed(ROW_SCAN.gb / COL_SCAN.gb, 1)} times less`, "good");
      return [
        [`An analytics query reads a few columns of many rows. This sales table has ${LAKE_ROWS / 1e6} million rows and 7 columns, ${ROW_BYTES} bytes per row, and the free-text notes column alone is 120 of them.`, b.draw(widths, { c: "muted", hot: { 6: "accent" } })],
        [`The question: total amount for Germany on days 10 to 12. It needs ts, country and amount, ${NEEDED_BYTES} bytes per row. A row store reads every byte of every row: ${fixed(ROW_SCAN.gb, 2)} gigabytes.`, [b.draw(widths, { c: "muted", hot: needed }), rowStat]],
        [`A columnar format such as Parquet stores each column together, so the engine reads just those three: ${fixed(COL_SCAN.gb, 2)} gigabytes, ${fixed(ROW_SCAN.gb / COL_SCAN.gb, 1)} times less. Values of one type also compress well.`, [b.draw(widths, { c: "muted", hot: needed, dim: [0, 3, 5, 6] }), rowStat, colStat]],
      ];
    }),
    scene("Skip whole files", () => {
      const days = range(1, 30);
      const grid = matrix(
        "fg",
        COUNTRIES.map(() => days.map(() => "")),
        { x: 96, y: 175, cw: 23, ch: 40, gap: 3, rows: COUNTRIES, cols: days.map((d) => ([1, 10, 11, 12, 20, 30].includes(d) ? String(d) : "")) },
      );
      const all = (tone: Tone, keep: (r: number, c: number) => boolean) => Object.fromEntries(COUNTRIES.flatMap((_, r) => days.flatMap((_, c) => (keep(r, c) ? [[`${r},${c}`, tone]] : []))));
      const keepDays = (_: number, c: number) => inDays(c + 1);
      const keepDe = (r: number, c: number) => inDays(c + 1) && COUNTRIES[r] === "DE";
      const sums = (s: { files: number; gb: number }, c: Tone): Draw => [stat("fo", 330, 390, `${s.files} of 120`, "files opened", c), stat("gr", 630, 390, `${fixed(s.gb, 2)} GB`, "read per query", c)];
      const title = text("fgt", 96, 128, "one file per day and country", { size: 15, wt: 600, c: "muted" });
      return [
        ["The table lives in 120 files: 30 daily partitions, each split into 4 files clustered by country. A plain columnar scan still opens all 120.", [title, grid.draw({ text: false, hot: all("brand", () => true) }), sums(COL_SCAN, "ink")]],
        [`Partition pruning: day is the partition key, so the planner keeps only days 10 to 12 before reading any data. ${PRUNED.files} of 120 files, ${fixed(PRUNED.gb, 2)} gigabytes.`, [title, grid.draw({ text: false, hot: all("brand", keepDays), dim: (r, c) => !keepDays(r, c) }), sums(PRUNED, "brand")]],
        [`Each file also records min and max values per column. Only one file per day can contain DE, so ${SKIPPED.files} files remain: ${fixed(SKIPPED.gb, 2)} gigabytes, ${fixed(ROW_SCAN.gb / SKIPPED.gb, 1)} times less than the row scan, with the same answer.`, [title, grid.draw({ text: false, hot: all("good", keepDe), dim: (r, c) => !keepDe(r, c) }), sums(SKIPPED, "good")]],
      ];
    }),
    scene("What a lakehouse adds", () => {
      const g = graph(
        "lk",
        {
          sp: { x: 210, y: 160, label: "Spark" },
          tr: { x: 390, y: 160, label: "Trino" },
          dk: { x: 570, y: 160, label: "DuckDB" },
          wh: { x: 760, y: 160, label: "warehouse engine" },
          meta: { x: 480, y: 280, label: "table format", sub: "Iceberg, Delta Lake or Hudi metadata", icon: "Layers" },
          files: { x: 480, y: 390, label: "Parquet files", sub: "in object storage", icon: "HardDrive" },
        },
        [["sp", "meta"], ["tr", "meta"], ["dk", "meta"], ["wh", "meta"], ["meta", "files"]],
        { size: 16 },
      );
      return [
        ["A lakehouse keeps open columnar files, such as Parquet, in low-cost object storage that any engine can read.", g.draw({ show: ["files"], hot: { files: "brand" } })],
        ["A table format adds a metadata layer. Each commit writes a new snapshot listing its files and their statistics, so readers see whole commits, schemas can evolve, and you can query the table as it was yesterday.", [g.draw({ show: ["meta", "files"], hot: { meta: "brand" } }), chips("tf", 480, 458, ["atomic commits", "schema evolution", "time travel", "file statistics"], { size: 15, tone: "brand", hot: [0, 1, 2, 3] })]],
        [`Several engines share the same tables, with no copies to keep in sync. And pruning pays: at a hypothetical 5 dollars per terabyte scanned, this query run hourly costs about USD ${fixed(monthlyUsd(ROW_SCAN.gb), 2)} a month as a row scan, and USD ${fixed(monthlyUsd(SKIPPED.gb), 2)} with pruning and skipping.`, [g.draw({ hot: { meta: "brand" }, flow: ["sp>meta", "tr>meta", "dk>meta", "wh>meta"] }), chips("cost", 480, 458, [`row scan: USD ${fixed(monthlyUsd(ROW_SCAN.gb), 2)} a month`, `pruned and skipped: USD ${fixed(monthlyUsd(SKIPPED.gb), 2)} a month`], { size: 15, hot: { 0: "bad", 1: "good" } })]],
      ];
    }),
  ],
  spot: {
    see: ["Analytical queries over a few columns of many rows", "Filters on a date or another common column", "Several engines that need the same data"],
    use: "Columnar files, partitions, file statistics and a table format",
    how: ["Store Parquet or ORC", "Partition by the common filter, usually date", "Cluster so min/max statistics can skip files", "Add Iceberg or Delta for commits and time travel"],
  },
  check: {
    q: "A table is partitioned by day. Which filter lets the engine skip whole partitions?",
    options: ["WHERE country = 'DE'", "WHERE day BETWEEN 10 AND 12", "WHERE amount > 100"],
    answer: 1,
    why: "Only a filter on the partition column prunes partitions. Other filters rely on file statistics or a full read.",
  },
  keep: ["Columnar: read only the needed columns", "Partition by the common filter", "Table formats add commits, stats, time travel"],
};

/* ---------- Record linkage ---------- */

type Person = readonly [id: string, first: string, last: string, dob: string, zip: string];
const CLINIC: readonly Person[] = [
  ["A1", "Maria", "Lopez", "2015-03-12", "29201"],
  ["A2", "James", "O'Neil", "2016-07-04", "29205"],
  ["A3", "Aisha", "Khan", "2015-11-30", "29209"],
  ["A4", "Chris", "Smith", "2016-01-15", "29210"],
  ["A5", "Lee", "Wong", "2015-06-01", "29203"],
];
const REGISTRY: readonly Person[] = [
  ["B1", "MARIA", "Lopez", "2015-03-12", "29201"],
  ["B2", "James", "ONeil", "2016-07-04", "29206"],
  ["B3", "Aysha", "Khan", "2015-11-30", "29209"],
  ["B4", "Chris", "Smith", "2016-05-20", "29210"],
  ["B5", "Lee", "Wong", "2015-06-10", "29203"],
  ["B6", "Sam", "Patel", "2015-03-12", "29201"],
];
const LINK_FIELDS = ["first", "last", "dob", "zip"] as const;
type LinkField = (typeof LINK_FIELDS)[number];
const M_PROB: Record<LinkField, number> = { first: 0.95, last: 0.95, dob: 0.98, zip: 0.9 };
const U_PROB: Record<LinkField, number> = { first: 0.02, last: 0.01, dob: 0.003, zip: 0.1 };
const LINK_AT = 12;
const REVIEW_AT = 4;
const standardize = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
const editDistance = (a: string, b: string) => {
  let prev = range(0, b.length);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur.push(Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = cur;
  }
  return prev[b.length]!;
};
const agreeWeight = (f: LinkField) => Math.log2(M_PROB[f] / U_PROB[f]);
const disagreeWeight = (f: LinkField) => Math.log2((1 - M_PROB[f]) / (1 - U_PROB[f]));
const agreement = (a: Person, b: Person): Record<LinkField, boolean> => ({
  first: editDistance(standardize(a[1]), standardize(b[1])) <= 1,
  last: editDistance(standardize(a[2]), standardize(b[2])) <= 1,
  dob: a[3] === b[3],
  zip: a[4] === b[4],
});
const linkScore = (a: Person, b: Person) => {
  const ag = agreement(a, b);
  return LINK_FIELDS.reduce((n, f) => n + (ag[f] ? agreeWeight(f) : disagreeWeight(f)), 0);
};
const sameYear = (a: Person, b: Person) => a[3].slice(0, 4) === b[3].slice(0, 4);
const blockedPairs = CLINIC.flatMap((a, r) => REGISTRY.flatMap((b, c) => (sameYear(a, b) ? [{ r, c, w: linkScore(a, b) }] : [])));
const decide = (w: number) => (w >= LINK_AT ? "link" : w >= REVIEW_AT ? "review" : "non-link");
const linkCount = blockedPairs.filter((p) => decide(p.w) === "link").length;
const reviewCount = blockedPairs.filter((p) => decide(p.w) === "review").length;
const pairWeight = (a: string, b: string) => linkScore(CLINIC.find((p) => p[0] === a)!, REGISTRY.find((p) => p[0] === b)!);
const allAgree = LINK_FIELDS.reduce((n, f) => n + agreeWeight(f), 0);

const linkage: Film = {
  slug: "record-linkage",
  hook: "Two systems hold records about the same children, with no shared ID and plenty of typos. Which records belong together?",
  map: [
    ["Matching children across two class lists", "Record linkage", "Link"],
    ["A shared rare birthday is strong evidence", "Fellegi-Sunter weights", "Scale"],
    ["Asking a teacher about the unclear cases", "Clerical review", "UserCheck"],
  ],
  scenes: [
    scene("Block, then compare", () => {
      const grid = matrix(
        "lg",
        CLINIC.map((a) => REGISTRY.map((b) => (sameYear(a, b) ? fixed(linkScore(a, b), 1) : ""))),
        { x: 300, y: 196, cw: 90, ch: 42, gap: 4, size: 15, rows: CLINIC.map((p) => `${p[0]} ${p[1]} ${p[2]}, ${p[3].slice(0, 4)}`), cols: REGISTRY.map((p) => p[3].slice(0, 4)) },
      );
      const head: Draw = REGISTRY.map((p, c) => [text(`lgn${c}`, grid.cx(c), 147, `${p[0]} ${p[1]}`, { size: 13, a: "m", wt: 600 }), text(`lgl${c}`, grid.cx(c), 165, p[2], { size: 13, a: "m", c: "muted" })]);
      const every = Object.fromEntries(CLINIC.flatMap((_, r) => REGISTRY.map((_, c) => [`${r},${c}`, "brand" as Tone])));
      const kept = Object.fromEntries(blockedPairs.map((p) => [`${p.r},${p.c}`, "brand" as Tone]));
      const isKept = (r: number, c: number) => sameYear(CLINIC[r]!, REGISTRY[c]!);
      return [
        [`Five clinic records and six registry records, with no shared ID. Comparing every pair means ${CLINIC.length * REGISTRY.length} comparisons; with real files of millions of records, that is far too many.`, [head, grid.draw({ text: false, hot: every })]],
        [`Blocking compares only pairs that share a reliable key. Same birth year leaves ${blockedPairs.length} of ${CLINIC.length * REGISTRY.length} pairs. Run several blocking passes, so one typo in the key cannot hide a true match.`, [head, grid.draw({ text: false, hot: kept, dim: (r, c) => !isKept(r, c) })]],
        ["Standardize before comparing: lowercase, letters only, so O'Neil and ONeil both become 'oneil'. Names agree within one edit, so Aisha and Aysha match.", [head, grid.draw({ text: false, hot: kept, dim: (r, c) => !isKept(r, c) }), chips("sd", 480, 452, ["O'Neil and ONeil: both 'oneil'", "Aisha and Aysha: 1 edit apart"], { size: 15, hot: { 0: "brand", 1: "good" } })]],
      ];
    }),
    scene("How much is agreement worth?", () => {
      const p = plot({ id: "fw", x: 170, y: 150, w: 620, h: 260, xd: [0.4, 4.6], yd: [-7, 10], yl: "weight in bits" });
      const axes = p.axes({ xt: [[1, "first name"], [2, "last name"], [3, "birth date"], [4, "ZIP code"]], yt: [-6, -3, 0, 3, 6, 9] });
      const zero = p.hline("z", 0, { c: "muted", dash: false, sw: 1.5 });
      const agree: Draw = LINK_FIELDS.map((f, i) => p.bar(`a${i}`, i + 0.62, i + 0.98, agreeWeight(f), { c: "good", from: 0, label: `+${fixed(agreeWeight(f), 2)}` }));
      const disagree: Draw = LINK_FIELDS.map((f, i) => [
        p.bar(`d${i}`, i + 1.02, i + 1.38, disagreeWeight(f), { c: "bad", from: 0 }),
        text(`fw-d${i}l`, p.px(i + 1.2), p.py(disagreeWeight(f)) + 14, fixed(disagreeWeight(f), 2), { size: 14, wt: 600, a: "m", c: "bad" }),
      ]);
      const formula = (n: number): Draw => [
        text("fwa", 480, 450, "agreement adds log2(m / u)", { size: 16, wt: 600, a: "m", c: "good", mono: true }),
        n > 1 ? text("fwd", 480, 476, "disagreement adds log2((1 - m) / (1 - u))", { size: 16, wt: 600, a: "m", c: "bad", mono: true }) : null,
      ];
      return [
        [`Fellegi and Sunter weigh each field with two probabilities: m, how often it agrees for true matches, and u, how often it agrees by chance. Birth date agreement is strong evidence, ${fixed(agreeWeight("dob"), 2)} bits; ZIP agreement is weak, ${fixed(agreeWeight("zip"), 2)}, because many unrelated people share a ZIP code.`, [axes, zero, agree, formula(1)]],
        [`Disagreement subtracts. A different birth date costs ${fixed(-disagreeWeight("dob"), 2)} bits. Add the four fields to score a pair: with all four agreeing, ${fixed(allAgree, 2)}.`, [axes, zero, agree, disagree, formula(2)]],
      ];
    }),
    scene("Link, review or reject", () => {
      const grid = matrix(
        "lg",
        CLINIC.map((a) => REGISTRY.map((b) => (sameYear(a, b) ? fixed(linkScore(a, b), 1) : ""))),
        { x: 300, y: 196, cw: 90, ch: 42, gap: 4, size: 15, rows: CLINIC.map((p) => `${p[0]} ${p[1]} ${p[2]}, ${p[3].slice(0, 4)}`), cols: REGISTRY.map((p) => p[3].slice(0, 4)) },
      );
      const head: Draw = REGISTRY.map((p, c) => [text(`lgn${c}`, grid.cx(c), 147, `${p[0]} ${p[1]}`, { size: 13, a: "m", wt: 600 }), text(`lgl${c}`, grid.cx(c), 165, p[2], { size: 13, a: "m", c: "muted" })]);
      const isKept = (r: number, c: number) => sameYear(CLINIC[r]!, REGISTRY[c]!);
      const byDecision = Object.fromEntries(blockedPairs.flatMap((p) => (decide(p.w) === "non-link" ? [] : [[`${p.r},${p.c}`, (decide(p.w) === "link" ? "good" : "accent") as Tone]])));
      const reviewKeys = blockedPairs.filter((p) => decide(p.w) === "review").map((p) => `${p.r},${p.c}`);
      const legend = chips("lgk", 480, 452, [`link: ${LINK_AT} or more`, `review: ${REVIEW_AT} to ${LINK_AT}`, `no link: under ${REVIEW_AT}`], { size: 15, hot: { 0: "good", 1: "accent", 2: "muted" } });
      return [
        [`Score the ${blockedPairs.length} blocked pairs. At ${LINK_AT} bits or more, link; under ${REVIEW_AT}, no link; in between, a person reviews. ${linkCount} links, ${reviewCount} for review, ${blockedPairs.length - linkCount - reviewCount} non-links.`, [head, grid.draw({ hot: byDecision, dim: (r, c) => !isKept(r, c) }), legend]],
        [`James O'Neil still links at ${fixed(pairWeight("A2", "B2"), 2)}: his ZIP changed, but one weak disagreement cannot outweigh three strong agreements. Sam Patel shares Maria's birth date and ZIP, yet both names disagree: ${fixed(pairWeight("A1", "B6"), 2)}, no link.`, [head, grid.draw({ hot: { "1,1": "good", "0,5": "bad" }, dim: (r, c) => !isKept(r, c) || !["1,1", "0,5"].includes(`${r},${c}`) }), legend]],
        [`Two pairs score ${fixed(pairWeight("A4", "B4"), 2)}. Chris Smith's birth dates are months apart: likely a different child. Lee Wong's differ by swapped digits, 06-01 and 06-10: likely the same child. That judgment is the reviewer's job.`, [head, grid.draw({ hot: Object.fromEntries(reviewKeys.map((k) => [k, "accent" as Tone])), dim: (r, c) => !reviewKeys.includes(`${r},${c}`) }), legend]],
      ];
    }),
  ],
  spot: {
    see: ["Joining datasets without a shared identifier", "Names and dates with typos", "Linkage errors that could bias results"],
    use: "Blocking plus Fellegi-Sunter scoring, with clerical review",
    how: ["Standardize names, dates and addresses", "Block on reliable keys, in several passes", "Add log2(m/u) per agreeing field", "Link above the upper threshold; review the middle"],
  },
  check: {
    q: "Why does birth-date agreement get more weight than ZIP agreement?",
    options: ["Birth dates are typed more carefully", "Unrelated people rarely share a birth date but often share a ZIP code", "ZIP codes change more often"],
    answer: 1,
    why: "Weight is log2(m/u). The chance of agreement among non-matches, u, is 0.003 for birth date and 0.10 for ZIP code.",
  },
  keep: ["Block to cut comparisons", "Weight = log2(m / u) per field", "Review the middle band; measure errors by group"],
};

/* ---------- File formats and the Spark shuffle ---------- */

const LINES = ["the cat and the hat", "the bat and the cat", "a cat"];
const REDUCERS = 3;
const wordHash = (s: string) => {
  let h = 0n;
  for (const ch of s) h = (h * 31n + BigInt(ch.codePointAt(0)!)) % 4294967296n;
  return Number((h * 2654435761n) % 4294967296n);
};
const owner = (w: string) => wordHash(w) % REDUCERS;
const mappedWords = LINES.map((l) => l.split(" "));
const combinedTasks = mappedWords.map((ws) => [...new Set(ws)].sort().map((w) => [w, ws.filter((x) => x === w).length] as const));
const shuffledRaw = mappedWords.reduce((n, t) => n + t.length, 0);
const shuffledCombined = combinedTasks.reduce((n, t) => n + t.length, 0);
const reducedParts = range(0, REDUCERS - 1).map((p) => {
  const m = new Map<string, number>();
  for (const t of combinedTasks) for (const [w, c] of t) if (owner(w) === p) m.set(w, (m.get(w) ?? 0) + c);
  return [...m].sort(([a], [b]) => (a < b ? -1 : 1));
});
const PART_TONE: Tone[] = ["brand", "violet", "accent"];
const emptyPart = reducedParts.findIndex((p) => p.length === 0);

const shuffle: Film = {
  slug: "formats-spark-shuffle",
  hook: "A word count runs on three machines. Which records have to cross the network, and how do you send fewer?",
  map: [
    ["Each room tallies its own ballots", "Map-side combine", "Calculator"],
    ["Slips walk to the right counting table", "The shuffle", "Shuffle"],
    ["One table gets nearly every slip", "Partition skew", "Scale"],
  ],
  scenes: [
    scene("Map, combine, shuffle, reduce", () => {
      const rowY = (t: number) => 140 + t * 62;
      const raw = mappedWords.map((ws, t) => cells(`m${t}`, ws.map((w) => `${w} 1`), { x: 170, y: rowY(t), cell: 80, h: 42, gap: 6, size: 15, mono: true }));
      const comb = combinedTasks.map((ws, t) => cells(`c${t}`, ws.map(([w, c]) => `${w} ${c}`), { x: 170, y: rowY(t), cell: 80, h: 42, gap: 6, size: 15, mono: true }));
      const labels: Draw = LINES.map((_, t) => text(`ml${t}`, 150, rowY(t) + 21, `map ${t + 1}`, { size: 15, wt: 700, a: "e", c: "muted" }));
      const counter = (n: number, c: Tone): Draw => stat("ct", 800, 190, String(n), "records to shuffle", c);
      const colored = (): Draw => comb.map((cs, t) => cs.draw({ hot: Object.fromEntries(combinedTasks[t]!.map(([w], i) => [i, PART_TONE[owner(w)]!])) }));
      const parts = (skew: boolean): Draw =>
        reducedParts.map((p, i) =>
          box(`p${i}`, 90 + i * 270, 352, 240, 70, `partition ${i}`, {
            c: skew && i === emptyPart ? "bad" : PART_TONE[i]!,
            sub: p.length ? p.map(([w, c]) => `${w}=${c}`).join(" ") : skew ? "no keys: an idle task" : "empty",
            size: 16,
            subSize: 15,
          }),
        );
      return [
        [`Three map tasks each read one line and emit a pair for every word: ${shuffledRaw} records in all. Without help, every one of them crosses the network.`, [labels, raw.map((c) => c.draw()), counter(shuffledRaw, "ink")]],
        [`Map-side combine adds up counts inside each task first. 'the' appears twice in each of the first two lines, so ${shuffledRaw} records shrink to ${shuffledCombined} before the shuffle.`, [labels, comb.map((c) => c.draw()), counter(shuffledCombined, "good")]],
        [`The shuffle sends each record to the partition that owns its key: a stable hash of the word, modulo ${REDUCERS}. Every 'cat' lands in partition ${owner("cat")}, wherever it started, and each reducer adds up its partial counts.`, [labels, colored(), counter(shuffledCombined, "good"), parts(false)]],
        [`Partition ${emptyPart} got nothing. With six distinct words, the hash happened to skip it; with real data, one hot key can overload a single task the same way. That is skew: salt hot keys, or let adaptive execution split large partitions.`, [labels, colored(), counter(shuffledCombined, "good"), parts(true)]],
      ];
    }),
    scene("Lay out files for the query", () => {
      const dir = code("dir", ["sales/", "  date=2026-03-01/part-0000.parquet", "  date=2026-03-02/part-0000.parquet", "  date=2026-03-03/part-0000.parquet"], { x: 90, y: 170, w: 470, lang: "text", title: "partitioned by date" });
      const rowGroup = (k: number): Draw => {
        const y = 180 + k * 118;
        return [
          text(`rg${k}`, 160, y + 14, `row group ${k + 1}`, { size: 15, wt: 700 }),
          ["date", "country", "amount"].map((col, j) => box(`cc${k}${j}`, 160 + j * 128, y + 32, 118, 44, col, { size: 15, mono: true })),
          chip(`st${k}`, 620, y + 54, k === 0 ? "country: DE to FR" : "country: IN to US", { size: 14 }),
        ];
      };
      const file: Draw = [rect("pf", 140, 140, 580, 290, { look: "dash", r: 14 }), text("pft", 160, 160, "part-0000.parquet", { size: 15, wt: 700, mono: true, c: "muted" }), rowGroup(0), rowGroup(1), text("pff", 160, 414, "footer: schema plus min and max for every column chunk", { size: 14, c: "muted" })];
      const query = [chip("q1", 830, 220, "SUM(amount)", { mono: true, c: "brand", size: 15 }), chip("q2", 830, 262, "country = 'US'", { mono: true, c: "brand", size: 15 })];
      const read: Draw = [
        rect("skip0", 150, 170, 560, 108, { c: "bad", look: "soft", o: 0.45 }),
        text("skt", 690, 194, "skipped", { size: 15, wt: 700, a: "e", c: "bad" }),
        rect("hot1", 283, 325, 256, 54, { c: "good", look: "dash", r: 10 }),
      ];
      const kinds = cards(
        "fk",
        [
          { t: "Parquet or ORC", s: "Columnar, compressed, with statistics: the default for analytics.", icon: "Table", c: "good" },
          { t: "Avro or JSON", s: "Row-oriented: whole records, good for streams and messages.", icon: "FileText" },
          { t: "Too many small files", s: "Planning and reads slow down. Compact them into larger files.", icon: "TriangleAlert", c: "accent" },
        ],
        { y: 170, h: 200, size: 18, subSize: 15 },
      );
      return [
        ["Write files partitioned by the column most queries filter on, usually a date. A query for March 2 lists one directory and never opens the others.", [dir.draw({ hot: [2], tone: "good", dim: [1, 3] }), chip("dq", 760, 240, "date = '2026-03-02'", { mono: true, c: "good", size: 15 })]],
        ["Inside a Parquet file, rows are split into row groups, and each column is stored as its own chunk, with min and max values in the footer. A filter on US skips row group 1 entirely, and only the country and amount chunks are read.", [file, query, read]],
        ["Columnar formats win for analytics; row formats suit streams of whole records. Watch file sizes too: thousands of tiny files slow everything down.", kinds.draw()],
      ];
    }),
    scene("Join without a shuffle", () => {
      const g = graph(
        "bj",
        {
          small: { x: 480, y: 160, label: "small table", sub: "country names, 2 MB", icon: "Table" },
          e1: { x: 210, y: 340, label: "executor 1", sub: "big table, part 1" },
          e2: { x: 480, y: 340, label: "executor 2", sub: "big table, part 2" },
          e3: { x: 750, y: 340, label: "executor 3", sub: "big table, part 3" },
        },
        [["small", "e1"], ["small", "e2"], ["small", "e3"], ["e1", "e2", "", 40], ["e2", "e3", "", 40], ["e3", "e1", "", 60]],
        { size: 16 },
      );
      const shuffleEdges = ["e1>e2", "e2>e3", "e3>e1"];
      const castEdges = ["small>e1", "small>e2", "small>e3"];
      return [
        ["Joining a big table to a small one with a regular join shuffles both sides by the join key, so the big table crosses the network too.", [g.draw({ hideEdges: castEdges, hotEdges: { "e1>e2": "bad", "e2>e3": "bad", "e3>e1": "bad" }, flow: shuffleEdges }), chip("sj", 480, 452, "shuffle join: both sides move by key", { c: "bad", size: 16 })]],
        ["A broadcast join copies the small table to every executor instead. The big table never moves, and each executor joins locally. It works while the small side fits in memory: look for a broadcast hash join in the plan.", [g.draw({ hideEdges: shuffleEdges, hot: { small: "good" }, hotEdges: { "small>e1": "good", "small>e2": "good", "small>e3": "good" }, flow: castEdges }), chip("bc", 480, 452, "broadcast join: copy 2 MB, keep the big table local", { c: "good", size: 16 })]],
      ];
    }),
  ],
  spot: {
    see: ["groupBy, join or distinct on large data", "One task far slower than the rest", "Queries that read a few columns or dates"],
    use: "Combine before the shuffle; columnar, partitioned files",
    how: ["Prefer aggregations that combine map-side", "Broadcast small join sides", "Salt or split hot keys", "Write Parquet partitioned by date; compact small files"],
  },
  check: {
    q: "Map-side combine cuts shuffled records from 12 to 10 here. What does it do?",
    options: ["Sorts records before writing them", "Sums counts per word inside each map task before the shuffle", "Removes duplicate lines"],
    answer: 1,
    why: "Repeated words within a task become one record carrying a partial count, so fewer records cross the network.",
  },
  keep: ["Wide operations shuffle by hash(key)", "Combine early; broadcast small tables", "Columnar, partitioned files skip data"],
};

/* ---------- Health data standards ---------- */

type Obs = { id: string; status: string; person: string; loinc: string; day: string; value: number; unit: string };
const OBSERVATIONS: readonly Obs[] = [
  { id: "o1", status: "final", person: "p1", loinc: "2345-7", day: "2026-03-02", value: 126, unit: "mg/dL" },
  { id: "o2", status: "final", person: "p1", loinc: "4548-4", day: "2026-03-02", value: 7.1, unit: "%" },
  { id: "o3", status: "entered-in-error", person: "p1", loinc: "2345-7", day: "2026-03-02", value: 612, unit: "mg/dL" },
  { id: "o4", status: "final", person: "p2", loinc: "14749-6", day: "2026-03-05", value: 6.1, unit: "mmol/L" },
  { id: "o5", status: "amended", person: "p2", loinc: "29463-7", day: "2026-03-05", value: 82, unit: "kg" },
  { id: "o6", status: "final", person: "p2", loinc: "8867-4", day: "2026-03-05", value: 71, unit: "/min" },
];
const CONCEPT: Record<string, string> = { "2345-7": "glucose", "14749-6": "glucose", "4548-4": "hemoglobin A1c", "29463-7": "body weight" };
const TARGET_UNIT: Record<string, string> = { glucose: "mmol/L", "hemoglobin A1c": "%", "body weight": "kg" };
const MG_DL_PER_MMOL_L = 18.016;
const USABLE = new Set(["final", "amended", "corrected"]);
const obsOutcome = (o: Obs) => {
  if (!USABLE.has(o.status)) return { kind: "excluded" as const, text: `excluded: ${o.status}` };
  const concept = CONCEPT[o.loinc];
  if (!concept) return { kind: "unmapped" as const, text: "unmapped: not in the study map" };
  const value = concept === "glucose" && o.unit === "mg/dL" ? o.value / MG_DL_PER_MMOL_L : o.value;
  const unit = TARGET_UNIT[concept]!;
  return { kind: "kept" as const, text: `${concept}: ${fixed(value, 2)} ${unit}`, concept, value, unit };
};
const outcomes = OBSERVATIONS.map(obsOutcome);
const keptObs = OBSERVATIONS.flatMap((o, i) => {
  const r = outcomes[i]!;
  return r.kind === "kept" ? [{ o, concept: r.concept, value: r.value, unit: r.unit }] : [];
}).sort((a, b) => (a.o.person + a.o.day + a.concept < b.o.person + b.o.day + b.concept ? -1 : 1));
const countKind = (k: string) => outcomes.filter((r) => r.kind === k).length;

const healthStandards: Film = {
  slug: "health-data-standards",
  hook: "Two hospitals send the same glucose test with different codes and units. Can you put them in one column?",
  map: [
    ["A shared language between countries", "FHIR resources", "Languages"],
    ["A dictionary of test names", "LOINC codes", "BookOpen"],
    ["A unit converter", "UCUM units and conversion", "Ruler"],
  ],
  scenes: [
    scene("One Observation, several standards", () => {
      const c = code(
        "fh",
        [
          '{ "resourceType": "Observation",',
          '  "status": "final",',
          '  "subject": { "reference": "Patient/p1" },',
          '  "code": { "coding": [{ "system": "http://loinc.org",',
          '                         "code": "2345-7" }] },',
          '  "effectiveDateTime": "2026-03-02T08:15:00Z",',
          '  "valueQuantity": { "value": 126, "unit": "mg/dL",',
          '                     "system": "http://unitsofmeasure.org" } }',
        ],
        { x: 60, y: 140, w: 600, lang: "json" },
      );
      const side = (key: string, row: number, label: string, tone: Tone): Draw => chip(key, 790, row, label, { c: tone, size: 15 });
      return [
        ["FHIR exchanges clinical data as resources over a REST API. This Observation is one glucose result for patient p1, written in JSON.", [c.draw({ hot: [0], tone: "brand" }), side("fr", c.row(0), "FHIR resource: Observation", "brand")]],
        ["The code is LOINC 2345-7: glucose in serum or plasma, by mass per volume. The value carries a UCUM unit, milligrams per deciliter. Shared codes and units are what make results comparable.", [c.draw({ hot: { 3: "brand", 4: "brand", 6: "accent", 7: "accent" } }), side("lc", (c.row(3) + c.row(4)) / 2, "LOINC: which test", "brand"), side("uc", (c.row(6) + c.row(7)) / 2, "UCUM: which unit", "accent")]],
        ["Status matters. Final, amended and corrected results are usable; entered-in-error means the result should never have existed. Other standards cover the rest: SNOMED CT for clinical findings, ICD-10-CM for billing diagnoses, RxNorm for medications.", [c.draw({ hot: { 1: "good" } }), side("st", c.row(1), "status: is it real?", "good"), chips("ot", 480, 440, ["SNOMED CT: findings", "ICD-10-CM: billing diagnoses", "RxNorm: medications", "OMOP: research tables"], { size: 15 })]],
      ];
    }),
    scene("Filter, map, convert", () => {
      const t = table("ob", ["id", "status", "LOINC", "value", "unit", "becomes"], OBSERVATIONS.map((o) => [o.id, o.status, o.loinc, o.value, o.unit, ""]), { x: 90, y: 130, w: [56, 150, 96, 76, 84, 318], rh: 38, size: 15 });
      const result = (show: readonly number[]) => Object.fromEntries(show.map((i) => [`${i},5`, outcomes[i]!.text]));
      const excluded = OBSERVATIONS.findIndex((o) => !USABLE.has(o.status));
      const unmapped = OBSERVATIONS.findIndex((o) => USABLE.has(o.status) && !CONCEPT[o.loinc]);
      const keptIdx = outcomes.flatMap((r, i) => (r.kind === "kept" ? [i] : []));
      const glucose = OBSERVATIONS.flatMap((o, i) => (CONCEPT[o.loinc] === "glucose" && USABLE.has(o.status) ? [i] : []));
      return [
        [`A bundle of six Observations for two patients. First, drop anything whose status says it is not a real result: ${OBSERVATIONS[excluded]!.id}, a glucose of ${OBSERVATIONS[excluded]!.value}, was entered in error.`, t.draw({ vals: result([excluded]), hot: { [excluded]: "bad" } })],
        [`Next, map LOINC codes to the study's concepts. Heart rate, ${OBSERVATIONS[unmapped]!.loinc}, is not in this study's map, so it is counted as unmapped instead of silently lost.`, t.draw({ vals: result([excluded, unmapped]), hot: { [excluded]: "bad", [unmapped]: "accent" } })],
        [`Then units. The two glucose results use different codes and units. Divide milligrams per deciliter by ${MG_DL_PER_MMOL_L} to get millimoles per liter: 126 becomes ${fixed(126 / MG_DL_PER_MMOL_L, 2)}.`, t.draw({ vals: result([excluded, unmapped, ...keptIdx]), hot: { [excluded]: "bad", [unmapped]: "accent", ...Object.fromEntries(glucose.map((i) => [i, "good" as Tone])) }, cell: { "0,5": "good", "0,4": "accent" } })],
      ];
    }),
    scene("Rows in a common data model", () => {
      const t = table(
        "om",
        ["person", "date", "concept", "value", "unit", "source value"],
        keptObs.map((k) => [k.o.person, k.o.day, k.concept, fixed(k.value, 2), k.unit, `LOINC ${k.o.loinc}: ${k.o.value} ${k.o.unit}`]),
        { x: 80, y: 150, w: [80, 120, 160, 80, 90, 270], rh: 40, size: 15 },
      );
      return [
        [`Each kept result becomes one row: person, date, standard concept, value and unit. Six messages produce ${keptObs.length} rows.`, t.draw({ hideCols: [5] })],
        ["Keep the source code and original value beside the standard ones. If a mapping or a conversion is questioned later, you can audit it and rerun.", t.draw({ cols: { 5: "brand" } })],
        [`Report what happened, not just what loaded: kept ${countKind("kept")}, excluded ${countKind("excluded")}, unmapped ${countKind("unmapped")}. In OMOP, labs land in the MEASUREMENT table and diagnoses in CONDITION_OCCURRENCE, each with standard concept IDs.`, [t.draw({ cols: { 5: "brand" } }), chips("cnt", 480, 420, [`kept ${countKind("kept")}`, `excluded ${countKind("excluded")}: entered-in-error`, `unmapped ${countKind("unmapped")}: LOINC 8867-4`], { size: 15, hot: { 0: "good", 1: "bad", 2: "accent" } })]],
      ];
    }),
  ],
  spot: {
    see: ["Clinical data from several systems", "Lab results in different units", "Research tables built from health records"],
    use: "FHIR extraction, LOINC mapping and unit conversion into common-model rows",
    how: ["Pull resources through a FHIR API or bulk export", "Drop entered-in-error; decide on preliminary", "Map codes to standard concepts; count the unmapped", "Convert units; keep source values"],
  },
  check: {
    q: "An Observation has status entered-in-error. What should the pipeline do?",
    options: ["Keep it, flagged as preliminary", "Exclude it: it should never have existed", "Average it with the corrected value"],
    answer: 1,
    why: "entered-in-error marks a record created by mistake. Usable statuses are final, amended and corrected.",
  },
  keep: ["FHIR moves resources; LOINC names tests", "Convert units with documented factors", "Keep source codes and values for audit"],
};

/* ---------- Streaming windows and watermarks ---------- */

const ARRIVALS = [1, 4, 12, 7, 16, 9, 25, 21];
const WINDOW = 10;
const DELAY = 5;
type Emitted = { start: number; count: number };
const runWindows = (arrivals: readonly number[], w: number, delay: number) => {
  const open = new Map<number, number>();
  const closed = new Set<number>();
  let wm = -Infinity;
  const steps = arrivals.map((t) => {
    const start = Math.floor(t / w) * w;
    if (closed.has(start)) return { t, late: true, wm, emitted: [] as Emitted[] };
    open.set(start, (open.get(start) ?? 0) + 1);
    wm = Math.max(wm, t - delay);
    const emitted: Emitted[] = [];
    for (const s of [...open.keys()].sort((a, b) => a - b)) {
      if (s + w <= wm) {
        emitted.push({ start: s, count: open.get(s)! });
        open.delete(s);
        closed.add(s);
      }
    }
    return { t, late: false, wm, emitted };
  });
  const flushed: Emitted[] = [...open.entries()].sort(([a], [b]) => a - b).map(([start, count]) => ({ start, count }));
  return { steps, flushed, late: steps.filter((s) => s.late).length };
};
const stream = runWindows(ARRIVALS, WINDOW, DELAY);
const firstWindowSize = ARRIVALS.filter((t) => t < WINDOW).length;
const emittedAt = (k: number) => stream.steps[k - 1]!.emitted;

const streaming: Film = {
  slug: "streaming-windows",
  hook: "Events from phones arrive seconds or minutes late. When can you safely say how many happened in the first ten seconds?",
  map: [
    ["Homework sorted by its due date", "Event-time windows", "CalendarDays"],
    ["Waiting a little for stragglers", "The watermark", "Hourglass"],
    ["Marking homework that comes in late", "Late data", "Clock"],
  ],
  scenes: [
    scene("A topic is a partitioned log", () => {
      const p0 = cells("k0", range(0, 6), { x: 250, y: 160, cell: 54, h: 44, gap: 6, size: 16, mono: true });
      const p1 = cells("k1", range(0, 4), { x: 250, y: 300, cell: 54, h: 44, gap: 6, size: 16, mono: true });
      const base: Draw = [
        text("k0l", 230, p0.mid, "partition 0", { size: 16, wt: 700, a: "e" }),
        text("k1l", 230, p1.mid, "partition 1", { size: 16, wt: 700, a: "e" }),
        p0.draw({ hot: { 6: "brand" } }),
        p1.draw({ hot: { 4: "brand" } }),
        box("prod", 720, 205, 150, 56, "producer", { icon: "Send", size: 16 }),
        arrow("pa0", 716, 222, p0.right(6) + 12, p0.mid, { c: "brand", sw: 2 }),
        arrow("pa1", 716, 250, p1.right(4) + 12, p1.mid, { c: "brand", sw: 2 }),
      ];
      const notes: Draw = [
        text("off", 250, 140, "offsets", { size: 14, c: "muted", wt: 600 }),
        chip("app", 795, 290, "append only", { size: 14, c: "brand" }),
      ];
      const groupA = [p0.pointer(4, "consumer A", "good"), p1.pointer(3, "consumer B", "good")];
      return [
        ["Kafka stores a topic as partitions: append-only logs. A producer adds each record to the end of one partition, where it gets the next offset. Records stay for the retention period, read or not.", [base, notes]],
        ["Consumers in a group split the partitions: A reads partition 0 and B reads partition 1, each tracking its own offset. A third consumer in this group would sit idle, because two partitions allow at most two active readers.", [base, notes, groupA, chip("idle", 795, 400, "consumer C: idle", { size: 15, c: "muted" })]],
        ["Reading does not delete. A second consumer group can replay partition 0 from offset 0, for example to rebuild a table after a bug fix, without disturbing A or B.", [base, notes, groupA, p0.pointer(0, "replay group", "accent", { above: false, dx: 0 })]],
      ];
    }),
    scene("Event time, watermark, late data", () => {
      const p = plot({ id: "ew", x: 140, y: 150, w: 700, h: 250, xd: [0, 30], yd: [0.2, 8.8], xl: "event time (seconds)", yl: "arrival" });
      const axes = p.axes({ xt: [0, 5, 10, 15, 20, 25, 30], yt: ARRIVALS.map((_, i) => [8 - i, `#${i + 1}`] as const), grid: false });
      const frame = (k: number, flush = false): Draw => {
        const done = stream.steps.slice(0, k);
        const wm = done.length ? done.at(-1)!.wm : -Infinity;
        const emitted = new Map(done.flatMap((s) => s.emitted.map((e) => [e.start, e.count] as const)));
        if (flush) for (const f of stream.flushed) emitted.set(f.start, f.count);
        return [
          axes,
          [0, 10, 20].map((s) => {
            const n = emitted.get(s);
            const tone: Tone = n === undefined ? "brand" : "good";
            return [
              p.area(`w${s}`, () => 8.8, s + 0.2, s + WINDOW - 0.2, { c: tone, fo: n === undefined ? 0.05 : 0.16 }),
              text(`ew-w${s}l`, p.px(s + WINDOW / 2), p.py(8.8) - 11, n === undefined ? `window [${s}, ${s + WINDOW})` : `[${s}, ${s + WINDOW}): ${n} events`, { size: 14, wt: 600, a: "m", c: tone }),
            ];
          }),
          done.map((s, i) => p.dot(`e${i}`, s.t, 8 - i, { c: s.late ? "bad" : "brand", r: 7, label: s.late ? `${s.t}: late` : String(s.t), dy: -15 })),
          wm >= 0 ? p.vline("wm", wm, { c: "accent", label: `watermark ${wm}`, a: "s", dx: 6, dy: 26 }) : null,
        ];
      };
      const late = stream.steps.findIndex((s) => s.late);
      return [
        [`Each event carries the time it happened, and that time picks its window. They arrive out of order: 12 comes before 7. The watermark trails the newest event time by ${DELAY} seconds, so after 12 it says everything up to 7 has probably arrived.`, steps(frame(1), frame(2), frame(3), frame(4))],
        [`Then 16 arrives and the watermark moves to ${stream.steps[4]!.wm}, past the end of the first window. Window 0 to 10 closes and emits ${emittedAt(5)[0]!.count} events.`, frame(5)],
        [`Now an event from second ${ARRIVALS[late]} shows up. Its window has closed, so it is late. Count it and route it to a side output for reconciliation; never drop it silently.`, frame(6)],
        [`25 pushes the watermark to ${stream.steps[6]!.wm} and closes the second window with ${emittedAt(7)[0]!.count} events. 21 still fits the open third window, which flushes with ${stream.flushed[0]!.count} events when the stream ends.`, steps(frame(7), frame(8), frame(8, true))],
      ];
    }),
    scene("Pick the delay", () => {
      const rows = [0, 2, 5, 10].map((d) => {
        const r = runWindows(ARRIVALS, WINDOW, d);
        const first = r.steps.findIndex((s) => s.emitted.some((e) => e.start === 0));
        const count = first >= 0 ? r.steps[first]!.emitted.find((e) => e.start === 0)!.count : r.flushed.find((f) => f.start === 0)!.count;
        return { d, first, count, late: r.late };
      });
      const t = table("dl", ["delay (s)", "window [0, 10) closes", "events in it", "late events"], rows.map((r) => [r.d, r.first >= 0 ? `after arrival #${r.first + 1}` : "at the end", `${r.count} of ${firstWindowSize}`, r.late]), { y: 160, w: [140, 250, 160, 150], rh: 44, size: 17 });
      const r0 = rows[0]!;
      const r3 = rows[3]!;
      return [
        ["How long should the watermark wait? Replay the same eight events with four different delays.", t.draw({ hot: { 2: "brand" } })],
        [`With no delay, window 0 to 10 closes after arrival ${r0.first + 1} holding only ${r0.count} of its ${firstWindowSize} events, and ${r0.late} events are late. A ${r3.d}-second delay waits until arrival ${r3.first + 1} but loses nothing.`, t.draw({ hot: { 0: "bad", 3: "good" } })],
        ["That is the trade: latency against completeness. Measure how late events really are, pick a delay that covers most of them, and use allowed lateness to update results for the stragglers.", [t.draw({ hot: { 0: "bad", 3: "good" }, dim: [1, 2] }), chips("dt", 480, 430, ["short delay: fast, more late data", "long delay: complete, slower", "allowed lateness: update results"], { size: 15, hot: { 0: "bad", 1: "good", 2: "brand" } })]],
      ];
    }),
  ],
  spot: {
    see: ["Counts or sums over time from a stream", "Events that arrive out of order", "Results that must become final"],
    use: "Event-time windows with a watermark and a late-data path",
    how: ["Window by event time, not arrival time", "Watermark = newest event time minus a delay", "Emit when the watermark passes the window end", "Count late events and route them aside"],
  },
  check: {
    q: "The watermark delay is 5 seconds and the newest event time is 16. Which window can close?",
    options: ["[0, 10)", "[10, 20)", "None yet"],
    answer: 0,
    why: "The watermark is 16 - 5 = 11, past 10, so [0, 10) closes. [10, 20) waits until the watermark reaches 20.",
  },
  keep: ["Kafka: partitioned log, groups, replay", "Window by event time", "Watermark delay: latency versus completeness"],
};

/* ---------- Orchestration and quality gates ---------- */

const BATCH: readonly (readonly [id: number, amount: number, hoursOld: number])[] = [[1, 20, 30], [2, 35.5, 28], [2, 35.5, 28], [3, 99, 26], [4, 15, 27]];
const batchIds = BATCH.map((r) => r[0]);
const duplicates = batchIds.length - new Set(batchIds).size;
const newestHours = Math.min(...BATCH.map((r) => r[2]));
const FRESH_HOURS = 24;
const CHECKS = [
  { name: "not_null(id)", sev: "error", ok: batchIds.every((i) => Number.isFinite(i)), detail: "" },
  { name: "unique(id)", sev: "error", ok: duplicates === 0, detail: `${duplicates} duplicate` },
  { name: "range(amount, 0, 10000)", sev: "error", ok: BATCH.every((r) => r[1] >= 0 && r[1] <= 10_000), detail: "" },
  { name: `freshness(${FRESH_HOURS}h)`, sev: "warn", ok: newestHours <= FRESH_HOURS, detail: `${newestHours}h old` },
];
const checkResult = (i: number) => (CHECKS[i]!.ok ? "pass" : `FAIL: ${CHECKS[i]!.detail}`);
const dupRows = BATCH.flatMap((r, i) => (batchIds.indexOf(r[0]) !== i || batchIds.lastIndexOf(r[0]) !== i ? [i] : []));

const qualityGates: Film = {
  slug: "data-quality-orchestration",
  hook: "A batch with a duplicate ID lands at 2 a.m. Does it reach the morning dashboards?",
  map: [
    ["The inspector on the bakery line", "A quality gate", "ShieldCheck"],
    ["Stop for glass, note cold dough", "Errors versus warnings", "TriangleAlert"],
    ["Knowing which shops got the bread", "Lineage", "GitBranch"],
  ],
  scenes: [
    scene("A contract for the batch", () => {
      const batch = table("bt", ["id", "amount", "hours old"], BATCH.map((r) => [...r]), { x: 60, y: 150, w: [70, 100, 110], rh: 36, size: 16, title: "last night's batch" });
      const checks = table("ck", ["check", "severity", "result"], CHECKS.map((c) => [c.name, c.sev, ""]), { x: 400, y: 150, w: [240, 100, 170], rh: 36, size: 16, title: "the contract" });
      const res = (n: number) => Object.fromEntries(range(0, n - 1).map((i) => [`${i},2`, checkResult(i)]));
      const tones = (n: number) => Object.fromEntries(range(0, n - 1).map((i) => [i, (CHECKS[i]!.ok ? "good" : CHECKS[i]!.sev === "error" ? "bad" : "accent") as Tone]));
      return [
        [`A data contract says what downstream users can rely on: ids present and unique, amounts from 0 to 10,000, and data no older than ${FRESH_HOURS} hours. Each check has a severity: error blocks, warn alerts.`, [batch.draw(), checks.draw()]],
        [`Run it on last night's batch. Not null passes. Unique fails: id 2 appears twice, and that is an error-level check.`, [batch.draw({ hot: Object.fromEntries(dupRows.map((i) => [i, "bad" as Tone])) }), checks.draw({ vals: res(2), hot: tones(2) })]],
        [`Range passes. Freshness fails as well: the newest row is ${newestHours} hours old. But freshness is only a warning.`, [batch.draw({ hot: Object.fromEntries(dupRows.map((i) => [i, "bad" as Tone])), cell: { [`${BATCH.findIndex((r) => r[2] === newestHours)},2`]: "accent" } }), checks.draw({ vals: res(4), hot: tones(4) })]],
      ];
    }),
    scene("A gate inside the DAG", () => {
      const g = graph(
        "dg",
        {
          ex: { x: 100, y: 230, label: "extract", sub: "to staging" },
          va: { x: 270, y: 230, label: "validate", sub: "run the contract" },
          tf: { x: 450, y: 230, label: "transform", sub: "build clean tables" },
          pb: { x: 640, y: 230, label: "publish", sub: "swap into production" },
          ds: { x: 830, y: 230, label: "dashboards", sub: "and one model", w: 160 },
          al: { x: 270, y: 390, label: "alert the owner", sub: "one actionable message", icon: "Bell" },
        },
        [["ex", "va"], ["va", "tf"], ["tf", "pb"], ["pb", "ds"], ["va", "al"]],
        { size: 16 },
      );
      return [
        ["An orchestrator such as Airflow or Dagster runs tasks in dependency order, with retries and schedules. Extract lands the batch in staging: success.", g.draw({ hide: ["al"], done: { ex: "good" } })],
        ["Validate runs the contract, and the error-level failure fails the task. Transform and publish are skipped, so yesterday's good table stays published and the dashboards never see the duplicate.", g.draw({ hide: ["al"], done: { ex: "good" }, hot: { va: "bad" }, dim: ["tf", "pb"], sub: { tf: "skipped", pb: "skipped", ds: "yesterday's good data" } })],
        [`The freshness warning alerts on its own. It would not have blocked a clean batch, but the source is ${newestHours - FRESH_HOURS} hours behind and its owner should know.`, g.draw({ done: { ex: "good" }, hot: { va: "bad", al: "accent" }, dim: ["tf", "pb"], sub: { tf: "skipped", pb: "skipped", ds: "yesterday's good data" }, hotEdges: { "va>al": "accent" } })],
      ];
    }),
    scene("Write, audit, publish", () => {
      const g = graph(
        "wp",
        {
          st: { x: 120, y: 200, label: "write", sub: "staging branch" },
          au: { x: 320, y: 200, label: "audit", sub: "run the checks" },
          pu: { x: 520, y: 200, label: "publish", sub: "one atomic commit" },
          tb: { x: 520, y: 340, label: "orders table", icon: "Table" },
          d1: { x: 790, y: 250, label: "revenue dashboard" },
          d2: { x: 790, y: 340, label: "ops dashboard" },
          m1: { x: 790, y: 430, label: "forecast model" },
        },
        [["st", "au"], ["au", "pu"], ["pu", "tb"], ["tb", "d1"], ["tb", "d2"], ["tb", "m1"]],
        { size: 16 },
      );
      return [
        ["Write-audit-publish builds the gate into storage: write to a staging table or branch, audit it, then publish with one atomic commit or swap. Readers never see a half-checked table.", g.draw({ show: ["st", "au", "pu", "tb"], hot: { pu: "good" }, flow: ["st>au", "au>pu", "pu>tb"] })],
        ["Lineage records which tasks read and write which datasets, for example as OpenLineage events. When validate fails, lineage lists the affected dashboards and models, so one alert reaches their owners.", g.draw({ hot: { tb: "bad", d1: "accent", d2: "accent", m1: "accent" }, hotEdges: { "tb>d1": "accent", "tb>d2": "accent", "tb>m1": "accent" } })],
      ];
    }),
  ],
  spot: {
    see: ["Pipelines that feed dashboards or models", "Bad data that reaches users silently", "An unclear blast radius when a task fails"],
    use: "Data contracts as gates inside the DAG, plus lineage",
    how: ["Write checks with severities", "Error fails the task; dependents are skipped", "Warnings alert without blocking", "Write-audit-publish; lineage finds affected assets"],
  },
  check: {
    q: "validate fails on an error-level check. What happens to transform and publish?",
    options: ["They run on the bad batch", "They are skipped, so the published table keeps yesterday's good data", "They retry until validate passes"],
    answer: 1,
    why: "Downstream tasks need a successful upstream. Skipping them keeps the bad batch out of the published table.",
  },
  keep: ["Contracts: schema plus checks with severity", "Errors block; warnings alert", "Lineage shows the blast radius"],
};

/* ---------- Research data management ---------- */

type FieldSpec = { field: string; type: "text" | "date" | "integer" | "choice"; min?: string | number; max?: string | number; choices?: readonly string[]; showIf?: readonly [string, string] };
const DICTIONARY: readonly FieldSpec[] = [
  { field: "record_id", type: "text" },
  { field: "visit_date", type: "date", min: "2025-01-01", max: "2026-12-31" },
  { field: "age_months", type: "integer", min: 0, max: 72 },
  { field: "sex", type: "choice", choices: ["1", "2"] },
  { field: "asthma", type: "choice", choices: ["0", "1"] },
  { field: "asthma_age", type: "integer", min: 0, max: 72, showIf: ["asthma", "1"] },
];
const STUDY_ROWS: readonly (readonly string[])[] = [
  ["1001", "2025-03-14", "38", "1", "0", ""],
  ["1002", "2025-13-02", "41", "2", "1", "24"],
  ["1003", "2025-05-09", "85", "3", "1", ""],
  ["1004", "2025-06-21", "", "1", "0", "12"],
  ["1003", "2025-07-02", "29", "2", "1", "30"],
  ["1006", "2025-08-15", "52", "2", "1", "18"],
];
const validDate = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
};
const valueProblem = (spec: FieldSpec, raw: string): string | null => {
  if (spec.type === "integer") {
    if (!/^-?\d+$/.test(raw)) return `"${raw}" is not an integer`;
    if (Number(raw) < Number(spec.min) || Number(raw) > Number(spec.max)) return `${raw} is outside ${spec.min} to ${spec.max}`;
  } else if (spec.type === "date") {
    if (!validDate(raw)) return `"${raw}" is not a valid date`;
    if (raw < String(spec.min) || raw > String(spec.max)) return `${raw} is outside ${spec.min} to ${spec.max}`;
  } else if (spec.type === "choice" && !spec.choices?.includes(raw)) return `"${raw}" is not one of ${spec.choices?.join(", ")}`;
  return null;
};
type Query = { row: number; col: number; kind: "value" | "rule" | "cross"; text: string };
const studyQueries = (() => {
  const out: Query[] = [];
  const seen = new Map<string, number>();
  STUDY_ROWS.forEach((rec, row) => {
    DICTIONARY.forEach((spec, col) => {
      const raw = rec[col]!.trim();
      const cond = spec.showIf;
      if (cond && rec[DICTIONARY.findIndex((s) => s.field === cond[0])] !== cond[1]) {
        if (raw) out.push({ row, col, kind: "rule", text: `should be empty unless ${cond[0]} = ${cond[1]}` });
        return;
      }
      if (!raw) {
        out.push({ row, col, kind: "rule", text: cond ? `required when ${cond[0]} = ${cond[1]}` : "required value is missing" });
        return;
      }
      const problem = valueProblem(spec, raw);
      if (problem) out.push({ row, col, kind: "value", text: problem });
    });
    const id = rec[0]!;
    if (seen.has(id)) out.push({ row, col: 0, kind: "cross", text: `duplicate of row ${seen.get(id)! + 1}` });
    else seen.set(id, row);
    const [onset, age] = [rec[5]!, rec[2]!];
    if (/^\d+$/.test(onset) && /^\d+$/.test(age) && Number(onset) > Number(age)) out.push({ row, col: 5, kind: "cross", text: `onset ${onset} is after current age ${age}` });
  });
  return out;
})();
const cleanRows = STUDY_ROWS.map((_, i) => i).filter((i) => !studyQueries.some((q) => q.row === i));

const researchData: Film = {
  slug: "research-data-management",
  hook: "A study export has six records. How many can you trust before the analysis starts?",
  map: [
    ["A recipe card with amounts and units", "The data dictionary", "BookOpen"],
    ["Checking the shopping list against it", "Validation queries", "ListChecks"],
    ["Writing down every substitution", "The audit trail", "NotebookPen"],
  ],
  scenes: [
    scene("A data dictionary", () => {
      const valid = (s: FieldSpec) => (s.choices ? s.choices.join(", ") : s.min !== undefined ? `${s.min} to ${s.max}` : "any text");
      const t = table("dd", ["field", "type", "valid values", "required", "show only if"], DICTIONARY.map((s) => [s.field, s.type, valid(s), "yes", s.showIf ? `${s.showIf[0]} = ${s.showIf[1]}` : ""]), { x: 110, y: 150, w: [140, 90, 230, 90, 190], rh: 38, size: 15 });
      return [
        [`A data dictionary defines every field before any data arrive: its type, its valid values, and whether it is required. This one, like a REDCap codebook, has ${DICTIONARY.length} fields.`, t.draw()],
        ["Branching logic says when a field applies. asthma_age, the age at onset, is shown and required only when asthma is 1. Every code is documented: sex is 1 or 2, asthma is 0 or 1.", t.draw({ hot: { 5: "brand" }, cell: { "5,4": "brand", "3,2": "accent", "4,2": "accent" } })],
      ];
    }),
    scene("Validation queries", () => {
      const t = table("rd", DICTIONARY.map((s) => s.field), STUDY_ROWS.map((r) => [...r]), { x: 110, y: 140, w: [110, 130, 120, 70, 80, 120], rh: 36, size: 15 });
      const shown = (kinds: readonly Query["kind"][]) => studyQueries.filter((q) => kinds.includes(q.kind));
      const marks = (kinds: readonly Query["kind"][]): Record<string, Tone> => Object.fromEntries(shown(kinds).map((q) => [`${q.row},${q.col}`, (q.kind === "rule" ? "accent" : "bad") as Tone]));
      const missing = Object.fromEntries(studyQueries.filter((q) => q.kind === "rule" && !STUDY_ROWS[q.row]![q.col]).map((q) => [`${q.row},${q.col}`, "missing"]));
      const count = (n: number, c: Tone): Draw => stat("qn", 840, 250, String(n), "queries for the sites", c);
      return [
        ["Run the checks on every export. Field rules first: 1002 has month 13, an impossible date. 1003 is 85 months old, past the 72-month limit, and sex is coded 3.", [t.draw({ cell: marks(["value"]) }), count(shown(["value"]).length, "bad")]],
        ["Then required and branching rules. 1003 has asthma but no onset age. 1004 is missing its age, and has an onset age although asthma is 0, which often means the asthma answer itself is wrong.", [t.draw({ cell: marks(["value", "rule"]), vals: missing }), count(shown(["value", "rule"]).length, "accent")]],
        [`Last, checks across rows and fields. ID 1003 appears twice, and in the second row, onset at 30 months comes after the current age of 29. ${studyQueries.length} queries in all; ${cleanRows.length} of ${STUDY_ROWS.length} records are clean.`, [t.draw({ cell: marks(["value", "rule", "cross"]), vals: missing, hot: Object.fromEntries(cleanRows.map((i) => [i, "good" as Tone])) }), count(studyQueries.length, "bad")]],
      ];
    }),
    scene("From query to versioned file", () => {
      const g = graph(
        "rm",
        {
          raw: { x: 170, y: 190, label: "raw export", sub: "read-only", icon: "Lock" },
          chk: { x: 480, y: 190, label: "validation script", sub: "same checks, every export" },
          qry: { x: 790, y: 190, label: "query list", sub: "sent to each site" },
          site: { x: 790, y: 350, label: "site answers", sub: "fix, confirm or explain" },
          log: { x: 480, y: 350, label: "audit trail", sub: "who, when and why" },
          rel: { x: 170, y: 350, label: "analysis file v1.1", sub: "versioned, with its code" },
        },
        [["raw", "chk"], ["chk", "qry"], ["qry", "site"], ["site", "log"], ["log", "rel"]],
        { size: 16 },
      );
      return [
        ["Never edit the raw export. A validation script runs the same checks on every export and produces the query list, and each query goes to the site that owns the record.", g.draw({ show: ["raw", "chk", "qry"], hot: { raw: "brand" }, flow: ["raw>chk", "chk>qry"] })],
        ["The site fixes, confirms or explains each value, and every change is logged: who, when and why. Corrections live in code, so the clean file can be rebuilt from the raw one at any time.", g.draw({ hide: ["rel"], hot: { log: "accent" }, flow: ["qry>site", "site>log"] })],
        ["Release versioned analysis files together with the dictionary and the code that made them, and share only what consent and the data-sharing plan allow.", [g.draw({ hot: { rel: "good" }, done: { raw: "good", chk: "good", qry: "good", site: "good", log: "good" } }), chips("rl", 480, 452, ["data dictionary", "cleaning code", "version tag", "consent limits"], { size: 15, tone: "good", hot: [0, 1, 2, 3] })]],
      ];
    }),
  ],
  spot: {
    see: ["Study data collected at several sites", "Fields that depend on other answers", "Analyses that must be reproducible"],
    use: "A data dictionary, validation queries and versioned files",
    how: ["Define type, range, codes and branching per field", "Validate at entry and on every export", "Send queries; log who, when and why", "Release versioned files with their code"],
  },
  check: {
    q: "asthma_age is filled in but asthma = 0. What kind of problem is that?",
    options: ["A range error", "A branching-logic violation", "A duplicate record"],
    answer: 1,
    why: "asthma_age applies only when asthma = 1. A value here often means the parent answer is wrong.",
  },
  keep: ["Dictionary: type, codes, range, branching", "Queries go back to the sites", "Raw stays read-only; outputs are versioned"],
};

export const dataEngineering: Film[] = [cdc, lakehouse, linkage, shuffle, healthStandards, streaming, qualityGates, researchData];
