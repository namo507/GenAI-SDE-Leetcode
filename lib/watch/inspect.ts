/**
 * Layout checks for storyboards, run by unit tests and `npm run validate`.
 * A slide with clipped, tiny or overlapping text fails the build instead of
 * reaching a learner.
 */
import { H, MIN_TEXT, W, flatten } from "./kit";
import { textWidth } from "./measure";
import type { Lesson, LessonBeat, Mark, RectMark, TextMark } from "./types";

type Bounds = { x1: number; y1: number; x2: number; y2: number };

export function textBounds(m: TextMark): Bounds {
  const w = textWidth(m.text, m.size, m.weight, m.mono);
  const x1 = m.anchor === "start" ? m.x : m.anchor === "middle" ? m.x - w / 2 : m.x - w;
  return { x1, y1: m.y - m.size * 0.74, x2: x1 + w, y2: m.y + m.size * 0.2 };
}

const finite = (m: Mark) => Object.values(m).every((v) => (typeof v === "number" ? Number.isFinite(v) : Array.isArray(v) ? v.every((x) => typeof x !== "number" || Number.isFinite(x)) : true));
const seen = (m: Mark) => (m.o ?? 1) > 0.05;

/** Everything wrong with one picture, in plain words. */
export function pictureProblems(marks: readonly Mark[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const texts: { m: TextMark; b: Bounds }[] = [];
  const rects: RectMark[] = [];
  for (const m of marks) {
    if (ids.has(m.id)) out.push(`duplicate id ${m.id}`);
    ids.add(m.id);
    if (!finite(m)) out.push(`${m.id} has a value that is not a number`);
    if (!seen(m)) continue;
    if (m.k === "text") {
      const b = textBounds(m);
      if (m.text.trim()) texts.push({ m, b });
      if (m.size < MIN_TEXT - 0.01) out.push(`${m.id} "${m.text.slice(0, 30)}" is only ${m.size.toFixed(1)}px`);
      if (b.x1 < 6 || b.x2 > W - 6 || b.y1 < 6 || b.y2 > H - 4) out.push(`${m.id} "${m.text.slice(0, 40)}" leaves the stage (${Math.round(b.x1)}..${Math.round(b.x2)}, ${Math.round(b.y1)}..${Math.round(b.y2)})`);
    }
    if (m.k === "rect") {
      rects.push(m);
      if (m.x < -2 || m.y < -2 || m.x + m.w > W + 2 || m.y + m.h > H + 2) out.push(`${m.id} (box) leaves the stage`);
    }
    if (m.k === "circle" && (m.x - m.r < -2 || m.x + m.r > W + 2 || m.y - m.r < -2 || m.y + m.r > H + 2)) out.push(`${m.id} (circle) leaves the stage`);
    if (m.k === "line") for (let i = 0; i < m.pts.length; i += 2) if (m.pts[i]! < -2 || m.pts[i]! > W + 2 || m.pts[i + 1]! < -2 || m.pts[i + 1]! > H + 2) { out.push(`${m.id} (line) leaves the stage`); break; }
  }
  for (let i = 0; i < texts.length; i++) {
    const a = texts[i]!;
    for (let j = i + 1; j < texts.length; j++) {
      const c = texts[j]!;
      const dx = Math.min(a.b.x2, c.b.x2) - Math.max(a.b.x1, c.b.x1);
      const dy = Math.min(a.b.y2, c.b.y2) - Math.max(a.b.y1, c.b.y1);
      if (dx > 3 && dy > 3) out.push(`text overlaps: "${a.m.text.slice(0, 28)}" (${a.m.id}) and "${c.m.text.slice(0, 28)}" (${c.m.id})`);
    }
    // The smallest box around the middle of the text is its container; the text must fit across it.
    const mx = (a.b.x1 + a.b.x2) / 2;
    const my = (a.b.y1 + a.b.y2) / 2;
    let home: RectMark | null = null;
    for (const r of rects) if (r.w > 20 && r.h > 14 && mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h && (!home || r.w * r.h < home.w * home.h)) home = r;
    if (home && (a.b.x1 < home.x - 1 || a.b.x2 > home.x + home.w + 1)) out.push(`"${a.m.text.slice(0, 34)}" (${a.m.id}) is wider than its box ${home.id}`);
    if (home && (a.b.y1 < home.y - 2 || a.b.y2 > home.y + home.h + 2)) out.push(`"${a.m.text.slice(0, 34)}" (${a.m.id}) is taller than its box ${home.id}`);
  }
  return out;
}

const samples = (b: LessonBeat): Mark[][] => (b.mode === "steps" ? b.frames : [b.frames[0]!, b.frames[Math.floor(b.frames.length / 2)]!, b.frames[b.frames.length - 1]!]);

export function lessonProblems(lesson: Lesson): string[] {
  const out = new Set<string>();
  for (const s of lesson.scenes) {
    s.beats.forEach((b, bi) => {
      if (!b.think && b.say.trim().length < 12) out.add(`scene ${s.key} beat ${bi + 1}: narration is too short to explain anything`);
      if (b.say.includes("—")) out.add(`scene ${s.key} beat ${bi + 1}: em dash in the narration`);
      for (const f of samples(b)) for (const p of pictureProblems(flatten(f as Mark[]))) out.add(`scene ${s.key} (${s.title}) beat ${bi + 1}: ${p}`);
    });
  }
  return [...out];
}
