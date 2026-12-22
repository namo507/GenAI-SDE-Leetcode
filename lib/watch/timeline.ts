/**
 * Turns a composed lesson into the picture at any moment. Everything is a pure
 * function of time, which is what makes pausing, scrubbing, slow motion and
 * browser-free tests possible.
 */
import { clamp, flatten, lerp } from "./kit";
import type { Beat, Lesson, LessonBeat, LineMark, Mark, Paint, PaintMix, Picture, TextMark } from "./types";

/** How long marks take to move into place, at normal speed. */
export const MOVE_MS = 1100;
const WORDS_PER_SECOND = 2.6;
const MIN_BEAT_MS = 2600;
/** Quiet time after the last word, so the picture can sink in. */
const TAIL_MS = 650;

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** A beat lasts as long as it takes to say its line, and never less than its pictures need. */
export function beatMs(say: string, frames: number, mode: LessonBeat["mode"]): number {
  const spoken = (wordCount(say) / WORDS_PER_SECOND) * 1000 + TAIL_MS;
  const shown = mode === "sweep" ? 3800 : frames > 1 ? frames * 950 + 500 : 0;
  return Math.round(Math.max(MIN_BEAT_MS, spoken, shown));
}

export function resolvePicture(show: Picture): { frames: Mark[][]; mode: LessonBeat["mode"] } {
  if (show && typeof show === "object" && !Array.isArray(show)) {
    if ("steps" in show) return { frames: show.steps.map((f) => flatten(f)), mode: "steps" };
    if ("sweep" in show) {
      const n = show.samples ?? 28;
      return { frames: Array.from({ length: n }, (_, i) => flatten(show.sweep(i / (n - 1)))), mode: "sweep" };
    }
  }
  return { frames: [flatten(show)], mode: "steps" };
}

/** Adds the marks every frame of a scene shares (its title) and works out timing. */
export function toBeats(beats: readonly Beat[], shared: Mark[]): Omit<LessonBeat, "start">[] {
  return beats.map(([say, show]) => {
    const { frames, mode } = resolvePicture(show);
    return { say, frames: frames.map((f) => [...shared, ...f]), mode, ms: beatMs(say, frames.length, mode) };
  });
}

const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const easeOut = (u: number) => 1 - (1 - u) ** 3;

const samePaint = (a: Paint | PaintMix | undefined, b: Paint | PaintMix | undefined) => a === b;
const mix = (a: Paint | PaintMix | undefined, b: Paint | PaintMix | undefined, v: number): Paint | PaintMix => {
  const from = typeof a === "string" ? a : "none";
  const to = typeof b === "string" ? b : "none";
  return samePaint(from, to) || v >= 1 ? to : [from, to, v];
};

/** Re-samples a polyline to n points spaced evenly along its length, so any shape can morph into any other. */
export function resample(pts: readonly number[], n: number): number[] {
  const count = pts.length / 2;
  if (count === n) return [...pts];
  const at: number[] = [0];
  for (let i = 1; i < count; i++) at.push(at[i - 1]! + Math.hypot(pts[i * 2]! - pts[i * 2 - 2]!, pts[i * 2 + 1]! - pts[i * 2 - 1]!));
  const total = at[at.length - 1]!;
  const out: number[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const want = (total * k) / (n - 1);
    while (j < count - 2 && at[j + 1]! < want) j++;
    const span = at[j + 1]! - at[j]! || 1;
    const f = clamp((want - at[j]!) / span);
    out.push(lerp(pts[j * 2]!, pts[j * 2 + 2] ?? pts[j * 2]!, f), lerp(pts[j * 2 + 1]!, pts[j * 2 + 3] ?? pts[j * 2 + 1]!, f));
  }
  return out;
}

const NUMERIC = /^([^\d]*?)(-?\d[\d,]*(?:\.\d+)?)([^\d]*)$/;
/** Counts from one number to another when both strings have the same shape ("$1,200" to "$3,400"). */
export function countBetween(a: string, b: string, v: number): string | null {
  const ma = NUMERIC.exec(a);
  const mb = NUMERIC.exec(b);
  if (!ma || !mb || ma[1] !== mb[1] || ma[3] !== mb[3]) return null;
  const decimals = Math.max(ma[2]!.split(".")[1]?.length ?? 0, mb[2]!.split(".")[1]?.length ?? 0);
  const value = lerp(Number(ma[2]!.replaceAll(",", "")), Number(mb[2]!.replaceAll(",", "")), v);
  const body = value.toFixed(decimals);
  const grouped = ma[2]!.includes(",") || mb[2]!.includes(",") ? Number(body).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : body;
  return `${ma[1]}${grouped}${ma[3]}`;
}

/** One mark part of the way from a to b (same id and kind). */
function between(a: Mark, b: Mark, v: number, whole: number): Mark[] {
  const o = lerp(a.o ?? 1, b.o ?? 1, v);
  switch (b.k) {
    case "rect": {
      const p = a as typeof b;
      return [{ ...b, x: lerp(p.x, b.x, v), y: lerp(p.y, b.y, v), w: lerp(p.w, b.w, v), h: lerp(p.h, b.h, v), r: lerp(p.r, b.r, v), fill: mix(p.fill, b.fill, v), stroke: mix(p.stroke, b.stroke, v), sw: lerp(p.sw ?? 0, b.sw ?? 0, v), fo: lerp(p.fo ?? 1, b.fo ?? 1, v), o }];
    }
    case "circle": {
      const p = a as typeof b;
      return [{ ...b, x: lerp(p.x, b.x, v), y: lerp(p.y, b.y, v), r: lerp(p.r, b.r, v), fill: mix(p.fill, b.fill, v), stroke: mix(p.stroke, b.stroke, v), sw: lerp(p.sw ?? 0, b.sw ?? 0, v), fo: lerp(p.fo ?? 1, b.fo ?? 1, v), o }];
    }
    case "icon": {
      const p = a as typeof b;
      const place = { x: lerp(p.x, b.x, v), y: lerp(p.y, b.y, v), size: lerp(p.size, b.size, v), fill: mix(p.fill, b.fill, v) };
      if (p.name === b.name) return [{ ...b, ...place, o }];
      return whole < 0.5 ? [{ ...p, ...place, o: (p.o ?? 1) * (1 - whole * 2) }] : [{ ...b, ...place, o: (b.o ?? 1) * (whole * 2 - 1) }];
    }
    case "text": {
      const p = a as TextMark;
      const place = { x: lerp(p.x, b.x, v), y: lerp(p.y, b.y, v), size: lerp(p.size, b.size, v), fill: mix(p.fill, b.fill, v) };
      if (p.text === b.text && p.anchor === b.anchor) return [{ ...b, ...place, o }];
      const counted = p.anchor === b.anchor ? countBetween(p.text, b.text, v) : null;
      if (counted !== null) return [{ ...b, ...place, text: counted, o }];
      // Different words: fade the old line out before the new one fades in, so they never overlap.
      return whole < 0.45 ? [{ ...p, o: (p.o ?? 1) * (1 - whole / 0.45) }] : [{ ...b, o: (b.o ?? 1) * ((whole - 0.45) / 0.55) }];
    }
    case "line": {
      const p = a as LineMark;
      const n = Math.max(p.pts.length, b.pts.length) / 2;
      const from = p.pts.length === b.pts.length ? p.pts : resample(p.pts, n);
      const to = p.pts.length === b.pts.length ? b.pts : resample(b.pts, n);
      return [{ ...b, pts: to.map((q, i) => lerp(from[i]!, q, v)), stroke: mix(p.stroke, b.stroke, v), sw: lerp(p.sw, b.sw, v), ...(b.fill || p.fill ? { fill: mix(p.fill, b.fill, v) } : {}), fo: lerp(p.fo ?? 1, b.fo ?? 1, v), o }];
    }
    case "pulse":
      return [v < 1 ? { ...b, o: v * (b.o ?? 1) } : b];
  }
}

/** How a mark looks while it enters: rises and fades in, or is drawn on if it is a line. */
function entering(m: Mark, u: number): Mark {
  const v = easeOut(clamp(u));
  const o = (m.o ?? 1) * v;
  if (v >= 1) return m;
  switch (m.k) {
    case "line":
      return m.closed || m.dash ? { ...m, o } : { ...m, drawn: easeInOut(clamp(u)), o: (m.o ?? 1) * clamp(u * 6) };
    case "circle":
      return { ...m, r: m.r * (0.55 + 0.45 * v), o };
    case "pulse":
      return { ...m, o };
    default:
      return { ...m, y: m.y + 9 * (1 - v), o };
  }
}

/**
 * The picture at `u` (0 to 1) between two frames. Leaving marks fade first,
 * shared marks move, then new marks arrive one after another in drawing order.
 */
export function blend(from: Mark[], to: Mark[], u: number): Mark[] {
  if (u >= 1) return to;
  const before = new Map(from.map((m) => [m.id, m]));
  const after = new Set(to.map((m) => m.id));
  const out: Mark[] = [];
  const leave = clamp(u / 0.28);
  if (leave < 1) for (const m of from) if (!after.has(m.id)) out.push({ ...m, o: (m.o ?? 1) * (1 - leave) });
  const fresh = to.filter((m) => before.get(m.id)?.k !== m.k);
  const moves = to.length > fresh.length;
  const base = moves ? 0.32 : 0.12;
  const span = Math.min(0.42, fresh.length * 0.03);
  const order = new Map(fresh.map((m, i) => [m.id, base + (fresh.length > 1 ? (i / (fresh.length - 1)) * span : 0)]));
  const whole = clamp((u - 0.08) / 0.62);
  const v = easeInOut(whole);
  for (const m of to) {
    const p = before.get(m.id);
    if (p && p.k === m.k) out.push(...between(p, m, v, whole));
    else {
      const local = (u - order.get(m.id)!) / (1 - base - span || 1);
      if (local > 0) out.push(entering(m, local));
    }
  }
  return out;
}

/** Straight interpolation for continuous movements, where every frame has the same marks. */
function glide(from: Mark[], to: Mark[], v: number): Mark[] {
  const before = new Map(from.map((m) => [m.id, m]));
  return to.flatMap((m) => {
    const p = before.get(m.id);
    if (!p || p.k !== m.k) return [m];
    // Words cannot be interpolated: hold the current label until the next sample takes over.
    if (m.k === "text" && p.k === "text" && p.text !== m.text && countBetween(p.text, m.text, v) === null) return between({ ...p, text: m.text }, m, v, v).map((x) => (x.k === "text" ? { ...x, text: v < 0.5 ? p.text : m.text } : x));
    return between(p, m, v, v);
  });
}

export function beatIndexAt(lesson: Lesson, t: number): number {
  const { beats } = lesson;
  let lo = 0;
  let hi = beats.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (beats[mid]!.start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function sceneIndexOf(lesson: Lesson, beat: number): number {
  let i = 0;
  while (i < lesson.scenes.length - 1 && lesson.scenes[i + 1]!.firstBeat <= beat) i++;
  return i;
}

/** Milliseconds into a beat when its last picture has settled. */
export function settleMs(b: LessonBeat): number {
  if (b.mode === "sweep") return Math.min(b.ms - 200, b.ms * 0.86);
  const n = b.frames.length;
  return n === 1 ? Math.min(MOVE_MS, b.ms) : frameStart(b, n - 1) + frameMove(b);
}
const frameGap = (b: LessonBeat) => (b.ms - 700) / b.frames.length;
const frameStart = (b: LessonBeat, i: number) => i * frameGap(b);
const frameMove = (b: LessonBeat) => Math.min(MOVE_MS, frameGap(b) * 0.85);

/** The settled picture at the end of a beat. */
export const lastFrame = (b: LessonBeat): Mark[] => b.frames[b.frames.length - 1]!;

/** The picture at time t. With reduced motion, marks jump straight to where they belong. */
export function pictureAt(lesson: Lesson, t: number, reduced = false): { marks: Mark[]; moving: boolean } {
  const i = beatIndexAt(lesson, t);
  const b = lesson.beats[i]!;
  const local = t - b.start;
  if (reduced) {
    const n = b.mode === "sweep" ? b.frames.length - 1 : Math.min(b.frames.length - 1, Math.floor(local / frameGap(b)));
    return { marks: b.frames[Math.max(0, n)]!, moving: false };
  }
  const previous = i > 0 ? lastFrame(lesson.beats[i - 1]!) : [];
  if (b.mode === "sweep") {
    const intro = Math.min(MOVE_MS * 0.8, b.ms * 0.2);
    if (local < intro) return { marks: blend(previous, b.frames[0]!, local / intro), moving: true };
    const end = settleMs(b);
    const u = clamp((local - intro) / (end - intro));
    if (u >= 1) return { marks: lastFrame(b), moving: false };
    const at = easeSweep(u) * (b.frames.length - 1);
    const f = Math.min(b.frames.length - 2, Math.floor(at));
    return { marks: glide(b.frames[f]!, b.frames[f + 1]!, at - f), moving: true };
  }
  const n = b.frames.length === 1 ? 0 : Math.min(b.frames.length - 1, Math.floor(local / frameGap(b)));
  const u = (local - (n === 0 ? 0 : frameStart(b, n))) / (b.frames.length === 1 ? Math.min(MOVE_MS, b.ms) : frameMove(b));
  const to = b.frames[n]!;
  if (u >= 1) return { marks: to, moving: false };
  return { marks: blend(n === 0 ? previous : b.frames[n - 1]!, to, Math.max(0, u)), moving: true };
}
/** Gentle start and stop with an even middle, so continuous motion does not rush. */
const easeSweep = (u: number) => {
  const k = 0.12;
  const s = 1 / (1 - k);
  if (u < k) return (s * u * u) / (2 * k);
  if (u > 1 - k) return 1 - (s * (1 - u) ** 2) / (2 * k);
  return s * (u - k / 2);
};

export const minutesLabel = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
