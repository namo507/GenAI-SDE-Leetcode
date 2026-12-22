/**
 * Builds a full lesson from a topic and its storyboard: the storyboard brings
 * the animation, the topic brings the reviewed theory, trade-offs, mistakes
 * and interview answer, so a lesson and its film can never disagree.
 */
import type { Topic } from "@/lib/curriculum";
import { BODY, arrow, box, bullets, cards, chip, chipWidth, circle, clamp, code, flatten, iconAt, line, rect, steps, sweep, text, textHeight } from "./kit";
import { textWidth, wrapText } from "./measure";
import { toBeats } from "./timeline";
import { SCENE_KIND_LABELS, type Beat, type Draw, type Film, type Lesson, type LessonBeat, type LessonScene, type Mark, type SceneKind, type Tone } from "./types";

/** The parts of a topic a film needs. Small enough to pass from the page to the player. */
export type FilmTopic = {
  slug: string;
  title: string;
  category: string;
  objectives: string[];
  eli5: Pick<Topic["eli5"], "analogy" | "analogyLimit">;
  senior: Pick<Topic["senior"], "definition" | "invariants" | "complexity" | "tradeoffs" | "failureModes" | "interviewAnswer">;
  mistake: { language: string; code: string; whyWrong: string; fix: string } | null;
};

export function filmTopic(t: Topic, category: string): FilmTopic {
  const { definition, invariants, complexity, tradeoffs, failureModes, interviewAnswer } = t.senior;
  return {
    slug: t.slug,
    title: t.title,
    category,
    objectives: t.objectives,
    eli5: { analogy: t.eli5.analogy, analogyLimit: t.eli5.analogyLimit },
    senior: { definition, invariants, complexity, tradeoffs, failureModes, interviewAnswer },
    mistake: t.implementation ? t.implementation.incorrect : null,
  };
}

const KIND_TONE: Record<SceneKind, Tone> = { title: "brand", story: "accent", how: "brand", theory: "violet", pattern: "good", tradeoffs: "accent", pitfall: "bad", interview: "sky", check: "violet", recap: "good" };

/** Splits prose into sentences without breaking on decimals, "e.g." or code such as s.start. */
export function sentences(prose: string): string[] {
  const out: string[] = [];
  let from = 0;
  const re = /[.?!](?=\s+[A-Z0-9"'(])/g;
  for (let m = re.exec(prose); m; m = re.exec(prose)) {
    const chunk = prose.slice(from, m.index + 1);
    if (/\b(e\.g|i\.e|vs|etc|approx|No)\.$/.test(chunk)) continue;
    out.push(chunk.trim());
    from = m.index + 1;
  }
  const rest = prose.slice(from).trim();
  if (rest) out.push(rest);
  return out;
}
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
const stop = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const listed = (items: readonly string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`);

/** The largest size at which `height(size)` fits in `room`. */
const fit = (height: (size: number) => number, room: number, from: number, to = 12.5) => {
  let size = from;
  while (size > to && height(size) > room) size -= 0.5;
  return size;
};

function header(kind: SceneKind, title: string): Mark[] {
  const tone = KIND_TONE[kind];
  const size = textWidth(title, 26, 700) > BODY.w ? 22 : 26;
  return flatten([
    rect("eyebrow-b", 48, 30, 22, 5, { fill: tone, stroke: "none", sw: 0, r: 2.5 }),
    text("eyebrow", 78, 32, SCENE_KIND_LABELS[kind].toUpperCase(), { size: 13, wt: 700, c: tone }),
    text("title", 48, 63, title, { size, wt: 700 }),
  ]);
}

function titleScene(t: FilmTopic, film: Film): Beat[] {
  const size = t.title.length > 62 ? 34 : 40;
  const lh = Math.round(size * 1.18);
  const lines = wrapText(t.title, 840, size, 700).length;
  const top = 118;
  const hookY = top + 46 + lines * lh + 18;
  const hookSize = 21;
  const hookH = textHeight(film.hook, 800, hookSize, 400, false, 30);
  const w = chipWidth(t.category, 14);
  const base: Draw = [
    rect("eyebrow-b", 60, 0, 150, 6, { fill: "brand", stroke: "none", sw: 0, r: 0 }),
    chip("cat", 60 + w / 2, top - 22, t.category, { c: "brand" }),
    text("title", 60, top + 40, t.title, { size, wt: 700, w: 840, lh }),
    text("hook", 60, hookY, film.hook, { size: hookSize, c: "muted", w: 800, lh: 30 }),
  ];
  const cardsTop = Math.max(352, hookY + hookH + 6);
  const goals = cards("goal", t.objectives.map((o) => ({ t: o })), { x: 60, y: cardsTop, w: 840, h: 500 - cardsTop, gap: 14, size: 15.5, a: "s" });
  const goalMarks = t.objectives.map((o, i) => {
    const p = goals.pos(i);
    return [rect(`goal.${i}`, p.x, p.y, goals.w, goals.h, { r: 10 }), rect(`goal.${i}b`, p.x, p.y, 5, goals.h, { fill: "brand", stroke: "none", sw: 0, r: 2.5 }), text(`goal.${i}t`, p.x + 20, p.y + goals.h / 2, o, { size: fit((s) => textHeight(o, goals.w - 34, s, 500), goals.h - 14, 16), wt: 500, w: goals.w - 34, va: "mid" })];
  });
  return [
    [film.hook, base],
    [`By the end you will be able to ${listed(t.objectives.map((o) => lower(o.replace(/\.$/, ""))))}.`, [base, goalMarks]],
  ];
}

function storyScene(t: FilmTopic, film: Film): Beat[] {
  const { analogy, analogyLimit } = t.eli5;
  const size = fit((s) => textHeight(analogy, 848, s), 104, 18, 15);
  const quoteH = textHeight(analogy, 848, size);
  const quote = text("quote", 56, 112, analogy, { size, w: 848 });
  const top = 112 + quoteH + 8;
  const rowH = Math.min(62, (424 - top) / 3 - 10);
  const y = (i: number) => top + i * (rowH + 10);
  const left = (i: number) => box(`story.${i}`, 48, y(i), 384, rowH, film.map[i]![0], { icon: film.map[i]![2], a: "s", size: 17 });
  const right = (i: number) => [arrow(`map.${i}`, 442, y(i) + rowH / 2, 518, y(i) + rowH / 2, { c: "accent", sw: 2.5 }), box(`idea.${i}`, 528, y(i), 384, rowH, film.map[i]![1], { c: "accent", a: "s", size: 17 })];
  const all = film.map.map((_, i) => i);
  const limitSize = fit((s) => textHeight(analogyLimit, 660, s), 78, 15, 12.5);
  const limitH = textHeight(analogyLimit, 660, limitSize);
  return [
    [analogy, [quote, all.map(left)]],
    [`Now the translation. ${film.map.map(([story, idea]) => `${story} means ${lower(idea)}.`).join(" ")}`, steps(...all.map((k) => [quote, all.map(left), all.slice(0, k + 1).map(right)]))],
    [
      `Where the picture stops working. ${analogyLimit}`,
      [
        quote,
        all.map((i) => [left(i), right(i)]),
        rect("limit", 48, 512 - limitH - 18, 864, limitH + 18, { c: "accent", look: "dash", r: 10, sw: 1.5 }),
        text("limit-h", 64, 512 - limitH / 2 - 9, "Where it stops", { size: 15, wt: 700, c: "accent" }),
        text("limit-t", 200, 512 - limitH / 2 - 9, analogyLimit, { size: limitSize, w: 690, va: "mid" }),
      ],
    ],
  ];
}

function theoryScene(t: FilmTopic): Beat[] {
  const { definition, invariants, complexity } = t.senior;
  const costSize = fit((s) => textHeight(complexity, 740, s), 44, 15.5, 12.5);
  const costH = Math.max(38, textHeight(complexity, 740, costSize) + 16);
  const room = 508 - costH - 14 - 100;
  const defSize = fit((s) => textHeight(definition, 378, s), room - 58, 20, 13);
  const defH = Math.min(room, textHeight(definition, 380, defSize) + 62);
  const listHeight = (items: readonly string[], s: number) => items.reduce((n, inv) => n + textHeight(inv, 366, s, 600) + 16, -16);
  const listRoom = room - 34;
  // A long list is split into pages instead of shrinking below a readable size.
  const pages: string[][] = [];
  for (const inv of invariants) {
    const last = pages.at(-1);
    if (last && listHeight([...last, inv], 14.5) <= listRoom) last.push(inv);
    else pages.push([inv]);
  }
  const invSize = Math.min(...pages.map((p) => fit((s) => listHeight(p, s), listRoom, 18, 12)));
  const body = Math.max(defH, ...pages.map((p) => listHeight(p, invSize) + 36));
  // Short lessons sit a little lower, so the slide does not feel top-heavy.
  const top = 100 + Math.max(0, (508 - 100 - body - 18 - costH) / 4);
  const costTop = top + body + 18;
  const left: Draw = [
    rect("def", 48, top, 420, defH, { c: "violet", look: "soft", r: 12 }),
    text("def-h", 68, top + 24, "Definition", { size: 14, wt: 700, c: "violet" }),
    text("def-t", 68, top + 46 + defSize * 0.6, definition, { size: defSize, w: 380 }),
  ];
  const lists = pages.map((p, k) => bullets(pages.length > 1 ? `inv${k}` : "inv", p, { x: 488, y: top + 38, w: 420, size: invSize, gap: 16, icon: "CircleCheck", c: "good" }));
  const head = (k: number) => text("inv-h", 492, top + 10, pages.length > 1 ? `What must stay true (${k + 1} of ${pages.length})` : "What must stay true", { size: 14, wt: 700, c: "good" });
  const cost: Draw = [
    rect("cost", 48, costTop, 864, costH, { look: "ghost", r: 10 }),
    text("cost-h", 64, costTop + costH / 2, "Cost", { size: 14, wt: 700, c: "muted" }),
    text("cost-t", 116, costTop + costH / 2, complexity, { size: costSize, w: 780, va: "mid" }),
  ];
  const beats: Beat[] = [[definition, left]];
  pages.forEach((p, k) => p.forEach((inv, i) => beats.push([beats.length === 1 ? `What must stay true: ${lower(inv)}` : inv, [left, head(k), lists[k]!.draw({ show: i + 1, hot: [i] })]])));
  beats.push([`What it costs: ${lower(complexity)}`, [left, head(pages.length - 1), lists.at(-1)!.draw(), cost]]);
  return beats;
}

/** The language of a pattern's code lines, for syntax colors: SQL and R read differently from Python. */
export function codeLanguage(lines: readonly string[]): "python" | "r" | "sql" {
  if (lines.some((l) => /\b(SELECT|OVER|PARTITION BY|JOIN|WHERE|GROUP BY)\b/.test(l))) return "sql";
  if (lines.some((l) => /<-|\bglm\(|\blibrary\(|\bfamily =/.test(l))) return "r";
  return "python";
}

function patternScene(film: Film): Beat[] {
  const { see, use, how, code: asCode } = film.spot;
  const lang = codeLanguage(how);
  const rowH = Math.min(84, (340 - (see.length - 1) * 14) / see.length);
  const y = (i: number) => 142 + i * (rowH + 14);
  const seeMarks = (n: number, hot?: number) => [
    text("see-h", 48, 116, "When you see", { size: 15, wt: 700, c: "muted" }),
    see.slice(0, n).map((s, i) => box(`see.${i}`, 48, y(i), 370, rowH, s, { icon: "Eye", a: "s", size: 16.5, wt: 500, at: "left", ...(hot === i ? { c: "good" as const } : {}) })),
  ];
  const panelH = see.length * rowH + (see.length - 1) * 14;
  const useSize = fit((s) => textHeight(use, 400, s, 700), 58, 21, 16);
  const useH = textHeight(use, 400, useSize, 700);
  const linesTop = 142 + 22 + useH + 14;
  const linesRoom = 142 + panelH - linesTop - 12;
  const longest = Math.max(...how.map((l) => l.length));
  const mono = Math.min(16, 396 / (longest * 0.6), linesRoom / how.length / 1.5);
  const prose = fit((s) => how.reduce((n, l) => n + textHeight(l, 366, s, 600) + 9, -9), linesRoom, 16, 12);
  const howMarks = (n: number): Draw => {
    if (asCode) {
      const lh = Math.min(30, linesRoom / how.length, mono * 1.75);
      return how.slice(0, n).map((l, i) => {
        const indent = l.length - l.trimStart().length;
        return text(`use.${i}`, 494 + indent * mono * 0.6, linesTop + lh / 2 + i * lh, l.trim(), { size: mono, mono: true, code: lang });
      });
    }
    return bullets("use", how, { x: 484, y: linesTop + 10, w: 410, size: prose, gap: 9, numbered: true, c: "good" }).draw({ show: n });
  };
  const panel: Draw = [
    text("use-h", 470, 116, "Reach for", { size: 15, wt: 700, c: "good" }),
    arrow("see-use", 426, 142 + panelH / 2, 462, 142 + panelH / 2, { c: "good", sw: 3 }),
    rect("use", 470, 142, 442, panelH, { c: "good", look: "line", r: 12 }),
    text("use-t", 494, 142 + 22 + useSize * 0.3, use, { size: useSize, wt: 700, w: 400 }),
  ];
  return [
    [`How do you recognize this pattern? Look for these signals. ${see.map(stop).join(" ")}`, steps(...see.map((_, i) => seeMarks(i + 1, i)))],
    [`When you see them, reach for this: ${lower(stop(use))}${asCode ? "" : ` ${how.map(stop).join(" ")}`}`, steps(...how.map((_, i) => [seeMarks(see.length), panel, howMarks(i + 1)]))],
  ];
}

function tradeoffScene(t: FilmTopic): Beat[] {
  const items = t.senior.tradeoffs;
  const gap = 16;
  const w = (BODY.w - gap * (items.length - 1)) / items.length;
  const x = (i: number) => 48 + i * (w + gap);
  const inner = w - 32;
  const nameSize = fit((s) => Math.max(...items.map((o) => textHeight(o.option, inner, s, 700))), 74, 19, 14);
  const nameH = Math.max(...items.map((o) => textHeight(o.option, inner, nameSize, 700)));
  const bodySize = fit((s) => Math.max(...items.map((o) => textHeight(o.choose, inner, s))) + Math.max(...items.map((o) => textHeight(o.cost, inner, s))), 384 - nameH - 122, 18, 12.5);
  const chooseH = Math.max(...items.map((o) => textHeight(o.choose, inner, bodySize)));
  const costH = Math.max(...items.map((o) => textHeight(o.cost, inner, bodySize)));
  const h = nameH + chooseH + costH + 118;
  const top = 104 + Math.max(0, (390 - h) / 3);
  const y1 = top + 24 + nameH + 14;
  const y2 = y1 + 28 + chooseH + 16;
  const card = (i: number, now: number): Draw => {
    const o = items[i]!;
    const dim = i !== now && now >= 0 ? 0.5 : 1;
    return [
      rect(`opt.${i}`, x(i), top, w, h, { r: 12, ...(i === now ? { c: "accent" as const, look: "line" as const } : {}) }),
      text(`opt.${i}n`, x(i) + 16, top + 26, o.option, { size: nameSize, wt: 700, w: inner, o: dim }),
      line(`opt.${i}r`, [x(i) + 16, y1 - 6, x(i) + w - 16, y1 - 6], { c: "hair", sw: 1.5 }),
      iconAt(`opt.${i}i`, "ThumbsUp", x(i) + 24, y1 + 12, 16, "good", dim),
      text(`opt.${i}h`, x(i) + 40, y1 + 12, "Choose it when", { size: 13.5, wt: 700, c: "good", o: dim }),
      text(`opt.${i}c`, x(i) + 16, y1 + 36, o.choose, { size: bodySize, w: inner, o: dim }),
      iconAt(`opt.${i}j`, "Weight", x(i) + 24, y2 + 12, 16, "bad", dim),
      text(`opt.${i}k`, x(i) + 40, y2 + 12, "What it costs", { size: 13.5, wt: 700, c: "bad", o: dim }),
      text(`opt.${i}d`, x(i) + 16, y2 + 36, o.cost, { size: bodySize, w: inner, o: dim }),
    ];
  };
  return items.map((o, i): Beat => [`${i === 0 ? "You always have options. " : ""}${stop(o.option)} Choose it: ${lower(stop(o.choose))} The cost: ${lower(stop(o.cost))}`, items.slice(0, i + 1).map((_, k) => card(k, i))]);
}

function failureCards(t: FilmTopic, id = "fail"): Draw[] {
  const items = t.senior.failureModes;
  const cols = items.length > 4 ? 3 : 2;
  const rows = Math.ceil(items.length / cols);
  const h = Math.min(150, (396 - (rows - 1) * 16) / rows);
  const c = cards(id, items.map((f) => ({ t: f })), { y: 104 + (396 - rows * h - (rows - 1) * 16) / 2, h, cols });
  return items.map((f, i) => {
    const p = c.pos(i);
    return [
      rect(`${id}.${i}`, p.x, p.y, c.w, c.h, { r: 12 }),
      rect(`${id}.${i}b`, p.x, p.y, 5, c.h, { fill: "bad", stroke: "none", sw: 0, r: 2.5 }),
      iconAt(`${id}.${i}i`, "TriangleAlert", p.x + 32, p.y + c.h / 2, 24, "bad"),
      text(`${id}.${i}t`, p.x + 58, p.y + c.h / 2, f, { size: fit((s) => textHeight(f, c.w - 76, s), c.h - 18, 17), w: c.w - 76, va: "mid" }),
    ];
  });
}

function pitfallScene(t: FilmTopic): Beat[] {
  const spoken = listed(t.senior.failureModes.map((f) => lower(f.replace(/\.$/, ""))));
  if (!t.mistake) return [[`Four ways this goes wrong. ${t.senior.failureModes.map(stop).join(" ")}`, steps(...t.senior.failureModes.map((_, i) => failureCards(t).slice(0, i + 1)))]];
  const { code: src, whyWrong, fix: remedy, language } = t.mistake;
  const rows = src.split("\n");
  const longest = Math.max(...rows.map((r) => r.length));
  const title = "Tempting, but wrong";
  // Long snippets sit next to their explanation; short ones sit above it.
  const beside = rows.length > 6;
  const size = beside ? Math.min(15, 430 / (longest * 0.6)) : Math.min(17, 820 / (longest * 0.6), 150 / rows.length / 1.55);
  const panelW = beside ? Math.max(360, longest * size * 0.6 + 44) : BODY.w;
  const panel = code("bad", rows, { x: 48, y: 128, w: panelW, size, lang: language, title, lh: beside ? Math.min(34, 330 / rows.length) : Math.min(29, 156 / rows.length, size * 1.7) });
  const side = beside ? { x: 48 + panelW + 20, w: BODY.w - panelW - 20 } : { x: 48, w: BODY.w };
  const inner = side.w - 74;
  const y1 = beside ? 128 : panel.bottom + 16;
  const whySize = fit((s) => textHeight(whyWrong, inner - 20, s), beside ? 200 : 96, 17, 13);
  const whyH = textHeight(whyWrong, inner - 20, whySize) + 26;
  const y2 = y1 + whyH + 14;
  const fixSize = fit((s) => textHeight(remedy, inner - 20, s), 500 - y2 - 26, 17, 13);
  const fixH = textHeight(remedy, inner - 20, fixSize) + 26;
  const verdict = (id: string, y: number, h: number, value: string, valueSize: number, c: Tone, icon: "CircleX" | "CircleCheck"): Draw => [
    rect(id, side.x, y, side.w, h, { c, look: "soft", r: 10 }),
    iconAt(`${id}-i`, icon, side.x + 26, y + h / 2, 26, c),
    text(`${id}-t`, side.x + 54, y + h / 2, value, { size: valueSize, w: inner, va: "mid" }),
  ];
  const bad: Draw = [panel.draw({ c: "bad" }), verdict("why", y1, whyH, whyWrong, whySize, "bad", "CircleX")];
  const good = verdict("fix", y2, fixH, remedy, fixSize, "good", "CircleCheck");
  return [
    [`Here is the mistake people make. ${whyWrong}`, steps(panel.draw({ c: "bad" }), bad)],
    [`The fix: ${lower(remedy)}`, [bad, good]],
    [`Also watch for these. ${stop(spoken[0]!.toUpperCase() + spoken.slice(1))}`, failureCards(t)],
  ];
}

function interviewScene(t: FilmTopic): Beat[] {
  const all = sentences(t.senior.interviewAnswer);
  const size = fit((s) => all.reduce((n, x) => n + textHeight(x, 760, s, 600) + 16, -16), 330, 21, 14);
  const lh = Math.round(size * 1.38);
  let y = 0;
  const tops = all.map((x) => {
    const at = y;
    y += textHeight(x, 760, size, 600) + 16;
    return at;
  });
  const top = 116 + Math.max(0, (340 - (y - 16)) / 2);
  const at = (n: number): Draw => [
    rect("say", 48, 100, 864, 376, { c: "sky", look: "line", r: 16 }),
    iconAt("say-i", "Mic", 84, 134, 26, "sky"),
    all.slice(0, n).map((x, i) => text(`say.${i}`, 116, top + tops[i]! + lh / 2, x, { size, w: 768, wt: i === n - 1 ? 600 : 400, c: i === n - 1 ? "ink" : "muted" })),
  ];
  return [...all.map((x, i): Beat => [x, at(i + 1)]), ["Now pause, and say it out loud in your own words.", [at(all.length), chip("say-c", BODY.cx, 502, "Your turn: say it in under a minute", { c: "sky", icon: "Timer" })]]];
}

export const THINK_MS = 6000;
function checkScene(film: Film): Beat[] {
  const { q, options, answer, why } = film.check;
  const qSize = fit((s) => textHeight(q, 780, s, 600), 84, 22, 16);
  const qH = textHeight(q, 780, qSize, 600);
  // Leaves room for the countdown ring next to a one-line question.
  const top = Math.max(166, 112 + qH + 14);
  const h = Math.min(58, (400 - top - (options.length - 1) * 12) / options.length);
  const y = (i: number) => top + i * (h + 12);
  const base = (shown: boolean): Draw => [
    text("q", 48, 116, q, { size: qSize, wt: 600, w: 780 }),
    options.map((o, i) => {
      const right = i === answer;
      const c: Tone | undefined = shown ? (right ? "good" : undefined) : undefined;
      const dim = shown && !right ? 0.45 : 1;
      return [
        rect(`o.${i}`, 48, y(i), 864, h, { r: 10, ...(c ? { c } : {}), o: dim }),
        circle(`o.${i}l`, 78, y(i) + h / 2, 15, { c: c ?? "violet", look: shown && right ? "solid" : "soft", label: "ABCD"[i]!, size: 15, o: dim }),
        text(`o.${i}t`, 106, y(i) + h / 2, o, { size: fit((s) => textHeight(o, 780, s, 500), h - 10, 18), w: 780, wt: shown && right ? 600 : 500, va: "mid", o: dim }),
      ];
    }),
  ];
  const ring = (u: number): Draw => [
    { k: "circle", id: "ring", x: 884, y: 128, r: 21, fill: "none", stroke: "hair", sw: 5 },
    line("ring-a", Array.from({ length: 41 }, (_, i) => -Math.PI / 2 + ((1 - u) * 2 * Math.PI * i) / 40).flatMap((a) => [884 + 21 * Math.cos(a), 128 + 21 * Math.sin(a)]), { c: "violet", sw: 5 }),
    text("ring-t", 884, 128, Math.max(1, Math.ceil((1 - u) * (THINK_MS / 1000 - 1))), { size: 16, wt: 700, a: "m", c: "violet" }),
  ];
  const bottom = y(options.length - 1) + h + 16;
  const whySize = fit((s) => textHeight(why, 830, s), 506 - bottom - 20, 17, 12.5);
  const whyH = textHeight(why, 830, whySize) + 20;
  return [
    [`Pause and predict. ${q}`, steps([text("q", 48, 116, q, { size: qSize, wt: 600, w: 780 })], base(false))],
    ["", sweep((u) => [base(false), ring(clamp(u))], 40)],
    [`The answer is ${"ABCD"[answer]}. ${why}`, [base(true), rect("because", 48, bottom, 864, whyH, { c: "good", look: "soft", r: 10 }), text("because-t", 66, bottom + whyH / 2, why, { size: whySize, w: 832, va: "mid" })]],
  ];
}

function recapScene(t: FilmTopic, film: Film): Beat[] {
  const h = Math.min(92, (360 - (film.keep.length - 1) * 14) / film.keep.length);
  const top = 108 + (360 - film.keep.length * h - (film.keep.length - 1) * 14) / 2;
  const row = (i: number): Draw => {
    const y = top + i * (h + 14);
    const keep = film.keep[i]!;
    return [rect(`keep.${i}`, 48, y, 864, h, { r: 12, c: "good", look: "line" }), circle(`keep.${i}n`, 92, y + h / 2, 19, { c: "good", look: "solid", label: i + 1, size: 18 }), text(`keep.${i}t`, 130, y + h / 2, keep, { size: fit((s) => textHeight(keep, 750, s, 600), h - 14, 21, 15), wt: 600, w: 760, va: "mid" })];
  };
  return [[`To recap ${lower(t.title).replace(/:.*$/, "")}. ${film.keep.map(stop).join(" ")}`, steps(...film.keep.map((_, i) => film.keep.slice(0, i + 1).map((_k, j) => row(j))))]];
}

const FIXED_TITLES: Partial<Record<SceneKind, string>> = {
  story: "Think of it like this",
  theory: "The idea, stated precisely",
  pattern: "When should this come to mind?",
  tradeoffs: "Choosing between the options",
  pitfall: "The mistake that looks right",
  interview: "A strong answer, one sentence at a time",
  check: "Try it before you see the answer",
  recap: "What to remember",
};

export function composeLesson(t: FilmTopic, film: Film): Lesson {
  const parts: { kind: SceneKind; title: string; beats: Beat[] }[] = [
    { kind: "title", title: t.title, beats: titleScene(t, film) },
    { kind: "story", title: FIXED_TITLES.story!, beats: storyScene(t, film) },
    ...film.scenes.map((s) => ({ kind: "how" as const, title: s.title, beats: s.beats() })),
    { kind: "theory", title: FIXED_TITLES.theory!, beats: theoryScene(t) },
    { kind: "pattern", title: FIXED_TITLES.pattern!, beats: patternScene(film) },
    { kind: "tradeoffs", title: FIXED_TITLES.tradeoffs!, beats: tradeoffScene(t) },
    { kind: "pitfall", title: FIXED_TITLES.pitfall!, beats: pitfallScene(t) },
    { kind: "interview", title: FIXED_TITLES.interview!, beats: interviewScene(t) },
    { kind: "check", title: FIXED_TITLES.check!, beats: checkScene(film) },
    { kind: "recap", title: FIXED_TITLES.recap!, beats: recapScene(t, film) },
  ];
  return assemble(t.slug, t.title, film.hook, parts);
}

export function assemble(slug: string, title: string, hook: string, parts: readonly { kind: SceneKind; title: string; beats: Beat[] }[]): Lesson {
  let clock = 0;
  const all: LessonBeat[] = [];
  const scenes: LessonScene[] = parts.map((p, i) => {
    const shared = p.kind === "title" ? [] : header(p.kind, p.title);
    const start = clock;
    const firstBeat = all.length;
    const beats = toBeats(p.beats, shared).map((b): LessonBeat => {
      const timed: LessonBeat = b.say ? { ...b, start: clock } : { ...b, ms: THINK_MS, think: true, start: clock };
      clock += timed.ms;
      return timed;
    });
    all.push(...beats);
    return { key: `${i + 1}`, kind: p.kind, title: p.title, start, ms: clock - start, firstBeat, beats };
  });
  return { slug, title, hook, scenes, beats: all, ms: clock };
}
