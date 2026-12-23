import { Baby } from "lucide-react";
import type { CatalogTopic } from "@/lib/catalog";
import type { CodeProblem, PracticeSet, SqlDrill } from "@/lib/content-types";
import { CodeBlock } from "@/components/ui/CodeBlock";

type AtlasItem = {
  id: string;
  title: string;
  prompt: string;
  kind: "python" | "sql";
  difficulty: "beginner" | "intermediate" | "advanced";
  snippet: string;
  explanation: string;
  steps: string[];
  diagram: string;
  optimalNote: string;
  companies: string[];
  topicTitles: string[];
  week: number;
  day: number;
};

const HARDNESS_LABEL: Record<AtlasItem["difficulty"], string> = {
  beginner: "Easy",
  intermediate: "Medium",
  advanced: "Hard",
};

const HARDNESS_ORDER: Record<AtlasItem["difficulty"], number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

const TOP_COMPANIES = ["Amazon", "Google", "Meta", "Microsoft", "Uber", "Airbnb", "Apple", "Netflix"] as const;

const unique = <T,>(values: T[]) => [...new Set(values)];

function earliestTopicPoint(topicIds: string[], topicsById: Map<string, CatalogTopic>): { week: number; day: number } {
  let best = { week: Number.POSITIVE_INFINITY, day: Number.POSITIVE_INFINITY };
  for (const id of topicIds) {
    const topic = topicsById.get(id);
    if (!topic) continue;
    if (topic.week < best.week || (topic.week === best.week && topic.day < best.day)) {
      best = { week: topic.week, day: topic.day };
    }
  }
  return Number.isFinite(best.week) ? best : { week: 99, day: 99 };
}

function topicTitles(topicIds: string[], topicsById: Map<string, CatalogTopic>): string[] {
  return unique(topicIds.map((id) => topicsById.get(id)?.title).filter((value): value is string => Boolean(value))).sort((a, b) => a.localeCompare(b));
}

function companiesForCode(problem: CodeProblem): string[] {
  const pattern = problem.pattern.toLowerCase();
  const tags: string[] = [];

  if (pattern.includes("hash")) tags.push("Amazon", "Meta", "Google");
  if (pattern.includes("two pointers") || pattern.includes("sliding")) tags.push("Amazon", "Meta", "Microsoft");
  if (pattern.includes("stack") || pattern.includes("monotonic")) tags.push("Amazon", "Meta", "Apple");
  if (pattern.includes("heap") || pattern.includes("priority")) tags.push("Google", "Uber", "Amazon");
  if (pattern.includes("interval")) tags.push("Google", "Meta", "Airbnb");
  if (pattern.includes("binary search")) tags.push("Google", "Microsoft", "Meta");
  if (pattern.includes("graph") || pattern.includes("bfs") || pattern.includes("dfs") || pattern.includes("union-find")) tags.push("Google", "Meta", "Amazon");
  if (pattern.includes("tree") || pattern.includes("trie")) tags.push("Google", "Amazon", "Meta");
  if (pattern.includes("dynamic programming") || pattern.includes("dp")) tags.push("Google", "Apple", "Amazon");
  if (pattern.includes("greedy")) tags.push("Meta", "Google", "Amazon");

  return unique([...tags, "Amazon", "Google", "Meta"]).slice(0, 4);
}

function companiesForSql(drill: SqlDrill): string[] {
  const text = `${drill.title} ${drill.solution}`.toLowerCase();
  const tags: string[] = [];

  if (text.includes("join")) tags.push("Amazon", "Meta", "Walmart");
  if (text.includes("over (") || text.includes("window") || text.includes("row_number") || text.includes("rank(")) tags.push("Uber", "Airbnb", "Google");
  if (text.includes("cohort") || text.includes("retention") || text.includes("funnel")) tags.push("Netflix", "Spotify", "Airbnb");
  if (text.includes("count(distinct") || text.includes("group by")) tags.push("Meta", "Google", "Amazon");
  if (text.includes("exists") || text.includes("not exists")) tags.push("Microsoft", "Google");

  return unique([...tags, "Amazon", "Google", "Meta"]).slice(0, 4);
}

function codeDiagram(pattern: string): string {
  const p = pattern.toLowerCase();
  if (p.includes("hash")) {
    return [
      "[numbers line]",
      "     |",
      "look at one number x",
      "     |",
      "need = target - x",
      "     |",
      "[tiny notebook map]",
      "   /         \\",
      "found        not found",
      " |              |",
      "answer      store x -> index",
    ].join("\n");
  }
  if (p.includes("two pointers")) {
    return ["left -> [ sorted numbers ] <- right", "  move one pointer each step", "          |", "      match target"].join("\n");
  }
  if (p.includes("sliding")) {
    return ["[window start ... window end]", "      move right to grow", "      move left to shrink", "      keep best answer"].join("\n");
  }
  if (p.includes("stack")) {
    return ["top -> [ newest item ]", "       [ older item ]", "push when needed", "pop when rule breaks"].join("\n");
  }
  if (p.includes("heap")) {
    return ["[all candidates]", "      |", " keep tiny best-k basket (heap)", "      |", " read answer from basket"].join("\n");
  }
  if (p.includes("binary search")) {
    return ["low ----- mid ----- high", "pick half to keep", "throw away the other half", "repeat until done"].join("\n");
  }
  if (p.includes("graph") || p.includes("bfs") || p.includes("dfs")) {
    return ["[start node] -> [neighbors] -> [next neighbors]", "mark visited", "never revisit", "stop when goal reached"].join("\n");
  }
  if (p.includes("dynamic programming") || p.includes("dp")) {
    return ["small answer 1", "small answer 2", "small answer 3", "   | combine them", "big final answer"].join("\n");
  }
  return ["[input]", "  |", "repeat one simple rule", "  |", "[answer]"].join("\n");
}

function sqlDiagram(solution: string): string {
  const text = solution.toLowerCase();
  if (text.includes("over (") || text.includes("row_number") || text.includes("rank(")) {
    return ["[table rows]", "   |", "split by group (PARTITION)", "   |", "sort inside group (ORDER)", "   |", "compute running/rank value", "   |", "[final rows]"].join("\n");
  }
  if (text.includes("join") && text.includes("group by")) {
    return ["[table A] + [table B]", "      | join on key", "      |", " group same keys", "      |", " count/sum each group", "      |", "[result table]"].join("\n");
  }
  if (text.includes("group by")) {
    return ["[many rows]", "   |", "put same keys in one bucket", "   |", "count/sum each bucket", "   |", "[one row per bucket]"].join("\n");
  }
  return ["[table rows]", "   | filter", "   | sort", "   |", "[answer rows]"].join("\n");
}

function codeSteps(pattern: string): string[] {
  const p = pattern.toLowerCase();
  if (p.includes("hash")) return ["Walk through numbers once.", "Use a notebook map to remember what you already saw.", "If the needed partner is in the map, return the answer right away."];
  if (p.includes("two pointers")) return ["Start one finger on the left and one on the right.", "Move only one finger each turn based on the rule.", "Stop when the two fingers find the answer."];
  if (p.includes("sliding")) return ["Grow a window to include new items.", "Shrink the window when the rule breaks.", "Save the best window you saw."];
  if (p.includes("stack")) return ["Push useful items on a pile.", "Pop items when they are no longer useful.", "The top of the pile gives the next decision."];
  if (p.includes("dynamic programming") || p.includes("dp")) return ["Solve tiny versions first.", "Reuse those tiny answers.", "Build the final answer from reused pieces."];
  return ["Read one item at a time.", "Apply one small rule each step.", "Keep updating the best answer."];
}

function sqlSteps(solution: string): string[] {
  const text = solution.toLowerCase();
  if (text.includes("over (") || text.includes("row_number") || text.includes("rank(")) {
    return ["Split rows into groups that belong together.", "Order rows inside each group.", "Use a window function to compute rank or running totals cleanly."];
  }
  if (text.includes("join")) {
    return ["Match rows from related tables using keys.", "Keep only the rows needed for the question.", "Aggregate once at the target grain to avoid double counting."];
  }
  if (text.includes("group by")) {
    return ["Pick the key for one output row.", "Group rows by that key.", "Use SUM/COUNT to produce the final metric."];
  }
  return ["Filter rows to the important ones.", "Order or shape rows as needed.", "Return only the requested columns."];
}

function sqlExplanation(drill: SqlDrill): string {
  const text = drill.solution.toLowerCase();
  if (text.includes("over (") || text.includes("row_number") || text.includes("rank(")) {
    return "Think of each user as their own toy box. We sort toys in each box and then put a sticker like #1, #2, #3 so we can pick the one we want.";
  }
  if (text.includes("join")) {
    return "We have cards in different piles. We snap matching cards together by key, then count or add only the joined cards we need.";
  }
  if (text.includes("group by")) {
    return "Put same-looking things in the same basket, then count or add each basket to get one simple answer row per basket.";
  }
  return "We look through the table, keep only the rows we need, then show the final rows in the requested order.";
}

function sqlOptimalNote(solution: string): string {
  const text = solution.toLowerCase();
  if (text.includes("over (")) return "Uses window functions to compute ranking/running metrics in a single pass over grouped data.";
  if (text.includes("not exists")) return "Uses an anti-join pattern (`NOT EXISTS`) to avoid fan-out and handle missing matches safely.";
  if (text.includes("distinct")) return "Uses deduplication (`DISTINCT`) where needed to prevent accidental double counting.";
  if (text.includes("group by")) return "Aggregates at the right grain before final ordering, which keeps the query efficient and correct.";
  return "Uses direct filtering and projection without unnecessary subqueries.";
}

function buildAtlasItems(topics: CatalogTopic[], sets: PracticeSet[]): AtlasItem[] {
  const topicsById = new Map(topics.map((topic) => [topic.id, topic]));
  const codeSet = sets.find((set) => set.id === "coding");
  const sqlSet = sets.find((set) => set.id === "sql");
  const codeProblems = (codeSet?.items ?? []).filter((item): item is CodeProblem => item.kind === "code");
  const sqlDrills = (sqlSet?.items ?? []).filter((item): item is SqlDrill => item.kind === "sql");

  const codingItems: AtlasItem[] = codeProblems.map((problem) => {
    const point = earliestTopicPoint(problem.topicIds, topicsById);
    return {
      id: problem.id,
      title: problem.title,
      prompt: problem.prompt,
      kind: "python",
      difficulty: problem.difficulty,
      snippet: problem.python.solution,
      explanation: problem.eli5,
      steps: codeSteps(problem.pattern),
      diagram: codeDiagram(problem.pattern),
      optimalNote: problem.complexity,
      companies: companiesForCode(problem),
      topicTitles: topicTitles(problem.topicIds, topicsById),
      week: point.week,
      day: point.day,
    };
  });

  const sqlItems: AtlasItem[] = sqlDrills.map((drill) => {
    const point = earliestTopicPoint(drill.topicIds, topicsById);
    return {
      id: drill.id,
      title: drill.title,
      prompt: drill.prompt,
      kind: "sql",
      difficulty: drill.difficulty,
      snippet: drill.solution,
      explanation: sqlExplanation(drill),
      steps: sqlSteps(drill.solution),
      diagram: sqlDiagram(drill.solution),
      optimalNote: sqlOptimalNote(drill.solution),
      companies: companiesForSql(drill),
      topicTitles: topicTitles(drill.topicIds, topicsById),
      week: point.week,
      day: point.day,
    };
  });

  return [...codingItems, ...sqlItems].sort((a, b) => {
    if (a.week !== b.week) return a.week - b.week;
    if (a.day !== b.day) return a.day - b.day;
    if (HARDNESS_ORDER[a.difficulty] !== HARDNESS_ORDER[b.difficulty]) return HARDNESS_ORDER[a.difficulty] - HARDNESS_ORDER[b.difficulty];
    if (a.kind !== b.kind) return a.kind === "python" ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

function byCompany(items: AtlasItem[]) {
  return TOP_COMPANIES.map((company) => {
    const matches = items.filter((item) => item.companies.includes(company));
    return { company, matches };
  }).filter((entry) => entry.matches.length > 0);
}

function byHardness(items: AtlasItem[]) {
  return (Object.keys(HARDNESS_LABEL) as AtlasItem["difficulty"][]).map((difficulty) => ({
    difficulty,
    matches: items.filter((item) => item.difficulty === difficulty),
  }));
}

function byTopic(items: AtlasItem[]) {
  const index = new Map<string, AtlasItem[]>();
  for (const item of items) {
    for (const topic of item.topicTitles) {
      const current = index.get(topic) ?? [];
      current.push(item);
      index.set(topic, current);
    }
  }
  return [...index.entries()]
    .map(([topic, matches]) => ({ topic, matches }))
    .sort((a, b) => b.matches.length - a.matches.length || a.topic.localeCompare(b.topic));
}

export function LeetCodeAtlasSection({ topics, sets }: { topics: CatalogTopic[]; sets: PracticeSet[] }) {
  const items = buildAtlasItems(topics, sets);
  const codingCount = items.filter((item) => item.kind === "python").length;
  const sqlCount = items.filter((item) => item.kind === "sql").length;
  const topicGroups = byTopic(items).slice(0, 14);
  const companyGroups = byCompany(items);
  const hardnessGroups = byHardness(items);

  return (
    <section id="leetcode-atlas" aria-labelledby="leetcode-atlas-title" className="grid gap-6">
      <div className="grid gap-3">
        <h2 id="leetcode-atlas-title" className="t-heading">
          LeetCode Solution Atlas
        </h2>
        <p className="prose-measure t-body tp-muted">
          Every solved coding and SQL interview drill in one place, ordered by when you learn it (week/day), grouped by company patterns, hardness, and topics. Each card includes an easy snippet and a
          kid-friendly diagram breakdown.
        </p>
        <p className="t-body-sm tp-muted">
          {items.length} solved problems total: {codingCount} Python snippets + {sqlCount} SQL optimal queries.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <article className="tp-card grid gap-3">
          <h3 className="t-subheading">By company</h3>
          <ul className="grid gap-2">
            {companyGroups.map(({ company, matches }) => (
              <li key={company} className="flex items-center justify-between gap-2">
                <a className="tp-link t-body-sm" href={`#atlas-company-${company.toLowerCase()}`}>
                  {company}
                </a>
                <span className="tp-chip">{matches.length}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="tp-card grid gap-3">
          <h3 className="t-subheading">By hardness</h3>
          <ul className="grid gap-2">
            {hardnessGroups.map(({ difficulty, matches }) => (
              <li key={difficulty} className="flex items-center justify-between gap-2">
                <a className="tp-link t-body-sm" href={`#atlas-hardness-${difficulty}`}>
                  {HARDNESS_LABEL[difficulty]}
                </a>
                <span className="tp-chip">{matches.length}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="tp-card grid gap-3">
          <h3 className="t-subheading">Top topics</h3>
          <ul className="grid gap-2">
            {topicGroups.map(({ topic, matches }) => (
              <li key={topic} className="flex items-center justify-between gap-2">
                <a className="tp-link t-body-sm" href={`#atlas-topic-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                  {topic}
                </a>
                <span className="tp-chip">{matches.length}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <section aria-labelledby="atlas-categories" className="grid gap-4">
        <h3 id="atlas-categories" className="t-subheading">
          Category quick jump
        </h3>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="tp-card grid gap-3">
            {companyGroups.map(({ company, matches }) => (
              <details key={company} id={`atlas-company-${company.toLowerCase()}`}>
                <summary className="cursor-pointer t-label">
                  {company} ({matches.length})
                </summary>
                <ul className="mt-2 grid list-disc gap-1 pl-5 t-body-sm">
                  {matches.map((item) => (
                    <li key={`${company}-${item.id}`}>
                      <a className="tp-link" href={`#atlas-item-${item.id}`}>
                        Week {item.week}, Day {item.day}: {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>

          <div className="tp-card grid gap-3">
            {hardnessGroups.map(({ difficulty, matches }) => (
              <details key={difficulty} id={`atlas-hardness-${difficulty}`}>
                <summary className="cursor-pointer t-label">
                  {HARDNESS_LABEL[difficulty]} ({matches.length})
                </summary>
                <ul className="mt-2 grid list-disc gap-1 pl-5 t-body-sm">
                  {matches.map((item) => (
                    <li key={`${difficulty}-${item.id}`}>
                      <a className="tp-link" href={`#atlas-item-${item.id}`}>
                        Week {item.week}, Day {item.day}: {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>

          <div className="tp-card grid gap-3">
            {topicGroups.map(({ topic, matches }) => (
              <details key={topic} id={`atlas-topic-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
                <summary className="cursor-pointer t-label">
                  {topic} ({matches.length})
                </summary>
                <ul className="mt-2 grid list-disc gap-1 pl-5 t-body-sm">
                  {matches.map((item) => (
                    <li key={`${topic}-${item.id}`}>
                      <a className="tp-link" href={`#atlas-item-${item.id}`}>
                        Week {item.week}, Day {item.day}: {item.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="atlas-chronological" className="grid gap-4">
        <h3 id="atlas-chronological" className="t-subheading">
          Chronological learning order (Week → Day)
        </h3>
        <ol className="grid gap-4">
          {items.map((item) => (
            <li key={item.id}>
              <article id={`atlas-item-${item.id}`} className="tp-card grid gap-4">
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tp-chip">Week {item.week}, Day {item.day}</span>
                    <span className="tp-chip">{item.kind === "python" ? "Python problem" : "SQL query"}</span>
                    <span className="tp-chip">{HARDNESS_LABEL[item.difficulty]}</span>
                    {item.companies.map((company) => (
                      <span key={`${item.id}-${company}`} className="tp-chip">
                        {company}
                      </span>
                    ))}
                  </div>
                  <h4 className="t-subheading">{item.title}</h4>
                  <p className="prose-measure t-body">{item.prompt}</p>
                  <p className="t-caption tp-muted">Topics: {item.topicTitles.join(", ")}</p>
                </div>

                <div className="grid gap-3">
                  <CodeBlock
                    code={item.snippet}
                    language={item.kind === "python" ? "python" : "sql"}
                    label={item.kind === "python" ? "Easiest Python snippet" : "Most optimal SQL query"}
                  />
                  <div className="tp-callout tp-callout--note">
                    <Baby className="tp-icon" aria-hidden />
                    <div>
                      <p className="tp-callout__title">Explain like I&apos;m 5</p>
                      <p className="tp-callout__body">{item.explanation}</p>
                    </div>
                  </div>
                  <div className="rounded-[var(--radius-lg)] border border-border bg-surface-sunken p-4">
                    <p className="t-label">Picture diagram</p>
                    <pre className="mt-2 whitespace-pre-wrap font-mono text-[13px] leading-5">{item.diagram}</pre>
                  </div>
                  <div className="grid gap-1">
                    <p className="t-label">Tiny step-by-step plan</p>
                    <ol className="grid list-decimal gap-1 pl-5 t-body-sm">
                      {item.steps.map((step) => (
                        <li key={`${item.id}-${step}`}>{step}</li>
                      ))}
                    </ol>
                  </div>
                  <p className="t-body-sm">
                    <span className="font-semibold">Why this is optimal:</span> {item.optimalNote}
                  </p>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>
    </section>
  );
}
