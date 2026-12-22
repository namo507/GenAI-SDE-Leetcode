/**
 * The drawing kit for animated lessons. Builders return marks with stable ids,
 * so describing the same object twice in different states is all it takes to
 * animate it: the player moves, recolors, adds and removes marks in between.
 *
 * The stage is 960 x 540. A film draws inside BODY; the title sits above it
 * and `note` puts the takeaway below it.
 */
import type { IconName } from "./icon-names";
import { textWidth, wrapText } from "./measure";
import type { Beat, CircleMark, Draw, IconMark, LineMark, Mark, Paint, Picture, PulseMark, RectMark, SceneSpec, TextMark, Tone } from "./types";

export const W = 960;
export const H = 540;
export const BODY = { x: 48, y: 100, w: 864, h: 350, right: 912, bottom: 450, cx: 480, cy: 275 } as const;
export const MIN_TEXT = 12;

export function flatten(draw: Draw, out: Mark[] = []): Mark[] {
  if (!draw) return out;
  if (Array.isArray(draw)) draw.forEach((d) => flatten(d, out));
  else out.push(draw);
  return out;
}

export const scene = (title: string, beats: () => Beat[]): SceneSpec => ({ title, beats });
/** Several pictures shown one after another while the line is spoken. */
export const steps = (...frames: Draw[]): Picture => ({ steps: frames });
/** A continuous movement: `draw` is sampled for u from 0 to 1. */
export const sweep = (draw: (u: number) => Draw, samples = 28): Picture => ({ sweep: draw, samples });

/** Which items are highlighted: a list (all in the default tone) or a map from item to tone. */
export type Sel<K extends string | number = number> = readonly K[] | Partial<Record<K, Tone>>;
export function toneOf<K extends string | number>(sel: Sel<K> | undefined, key: K, fallback: Tone = "brand"): Tone | undefined {
  if (!sel) return undefined;
  if (Array.isArray(sel)) return sel.includes(key) ? fallback : undefined;
  return (sel as Partial<Record<K, Tone>>)[key];
}
export const soft = (tone: Tone): Paint => `${tone}~`;
export const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** Rounded for display without trailing zeros: 0.30 -> "0.3". */
export const num = (v: number, digits = 2) => String(Number(v.toFixed(digits)));
export const fixed = (v: number, digits = 2) => v.toFixed(digits);
/** A small seeded generator, so random-looking pictures are identical on every render. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Standard normal draws from a seeded uniform generator. */
export const gaussian = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const normalPdf = (x: number, mean = 0, sd = 1) => Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));

/* ---------- Text ---------- */

export type TextOpt = {
  size?: number;
  wt?: 400 | 500 | 600 | 700;
  /** Anchor: start, middle or end. */
  a?: "s" | "m" | "e";
  c?: Paint;
  mono?: boolean;
  code?: string;
  /** Wrap to this width. */
  w?: number;
  lh?: number;
  /** "mid" centers the whole block on y; "top" (default) centers the first line on y. */
  va?: "top" | "mid";
  o?: number;
};
const ANCHOR = { s: "start", m: "middle", e: "end" } as const;

/** Text at (x, y), where y is the middle of the first line. Wraps when `w` is given. */
export function text(id: string, x: number, y: number, value: string | number, opt: TextOpt = {}): TextMark[] {
  const { size = 17, wt = 400, a = "s", c = "ink", mono = false, code, w, va = "top", o } = opt;
  const lh = opt.lh ?? Math.round(size * 1.38);
  const str = String(value);
  const lines = w ? wrapText(str, w, size, wt, mono) : str.split("\n");
  const first = va === "mid" ? y - ((lines.length - 1) * lh) / 2 : y;
  return lines.map((line, i) => ({
    k: "text",
    id: lines.length === 1 ? id : `${id}.${i}`,
    x,
    y: first + i * lh + size * 0.36,
    text: line,
    size,
    weight: wt,
    anchor: ANCHOR[a],
    fill: c,
    ...(mono ? { mono } : {}),
    ...(code ? { code } : {}),
    ...(o === undefined ? {} : { o }),
  }));
}
/** Height of a wrapped block, for stacking things under it. */
export const textHeight = (value: string, w: number, size = 17, wt: 400 | 500 | 600 | 700 = 400, mono = false, lh = Math.round(size * 1.38)) => wrapText(value, w, size, wt, mono).length * lh;

/** One line made of differently colored parts, for formulas and sentences with a highlighted word. */
export function rich(id: string, x: number, y: number, parts: readonly (string | readonly [string, Paint?, (400 | 500 | 600 | 700)?])[], opt: TextOpt = {}): TextMark[] {
  const { size = 20, wt = 500, a = "m", mono = false, c = "ink", o } = opt;
  const segs = parts.map((p) => (typeof p === "string" ? { s: p, c, wt } : { s: p[0], c: p[1] ?? c, wt: p[2] ?? wt }));
  const widths = segs.map((s) => textWidth(s.s, size, s.wt, mono));
  const total = widths.reduce((n, v) => n + v, 0);
  let at = a === "m" ? x - total / 2 : a === "e" ? x - total : x;
  return segs.flatMap((s, i) => {
    const left = at;
    at += widths[i]!;
    // Leading spaces are dropped by SVG, so move the start instead.
    const lead = textWidth(s.s.slice(0, s.s.length - s.s.trimStart().length), size, s.wt, mono);
    if (!s.s.trim()) return [];
    return text(`${id}.${i}`, left + lead, y, s.s.trim(), { size, wt: s.wt, c: s.c, mono, ...(o === undefined ? {} : { o }) });
  });
}

/* ---------- Shapes ---------- */

export type Look = "line" | "soft" | "solid" | "dash" | "ghost";
export type BoxOpt = {
  c?: Tone;
  look?: Look;
  sub?: string;
  size?: number;
  subSize?: number;
  wt?: 400 | 500 | 600 | 700;
  icon?: IconName;
  /** Icon position; tall boxes default to "top". */
  at?: "top" | "left";
  a?: "m" | "s";
  r?: number;
  o?: number;
  mono?: boolean;
  /** Label at the top of the box instead of centered, for boxes that contain other things. */
  head?: boolean;
};

export function rect(id: string, x: number, y: number, w: number, h: number, opt: { c?: Tone; look?: Look; r?: number; o?: number; fo?: number; sw?: number; fill?: Paint; stroke?: Paint } = {}): RectMark {
  const { c, look = c ? "soft" : "line", r = 10, o, fo, sw } = opt;
  const base = { k: "rect" as const, id, x, y, w: Math.max(0, w), h: Math.max(0, h), r: Math.min(r, Math.max(0, w) / 2, Math.max(0, h) / 2), ...(o === undefined ? {} : { o }), ...(fo === undefined ? {} : { fo }) };
  const tone: Tone = c ?? "ink";
  const styles: Record<Look, Pick<RectMark, "fill" | "stroke" | "sw" | "dash">> = {
    line: { fill: "surface", stroke: c ?? "line", sw: c ? 2 : 1.25 },
    soft: { fill: c ? soft(c) : "sunken", stroke: c ?? "hair", sw: c ? 1.75 : 1.25 },
    solid: { fill: tone, stroke: tone, sw: 1.5 },
    dash: { fill: "none", stroke: c ?? "line", sw: 1.75, dash: "6 5" },
    ghost: { fill: "sunken", stroke: "none", sw: 0 },
  };
  const s = styles[look];
  return { ...base, ...s, ...(sw === undefined ? {} : { sw }), ...(opt.fill ? { fill: opt.fill } : {}), ...(opt.stroke ? { stroke: opt.stroke } : {}) };
}

/** A labeled box. (x, y) is its top-left corner. Text wraps and shrinks to stay inside. */
export function box(id: string, x: number, y: number, w: number, h: number, label = "", opt: BoxOpt = {}): Draw[] {
  const { c, look = c ? "soft" : "line", sub, icon, wt = 600, a = "m", o, mono, r = 10 } = opt;
  const at = opt.at ?? (h >= 92 ? "top" : "left");
  const onSolid = look === "solid";
  const ink: Paint = onSolid ? "bg" : "ink";
  const subInk: Paint = onSolid ? "bg" : "muted";
  const marks: Draw[] = [rect(`${id}`, x, y, w, h, { look, r, ...(c ? { c } : {}), ...(o === undefined ? {} : { o }) })];
  const iconSize = icon ? (at === "top" ? 26 : 20) : 0;
  const padX = 12;
  const inner = w - padX * 2 - (icon && at === "left" ? iconSize + 9 : 0);
  let size = opt.size ?? 16;
  let subSize = opt.subSize ?? Math.min(14, size - 2);
  const room = h - 12 - (icon && at === "top" ? iconSize + 8 : 0);
  const measure = () => (label ? textHeight(label, inner, size, wt, mono, Math.round(size * 1.25)) : 0) + (sub ? textHeight(sub, inner, subSize, 400, false, Math.round(subSize * 1.32)) + (label ? 3 : 0) : 0);
  while (measure() > room && size > MIN_TEXT) {
    size -= 0.5;
    subSize = Math.max(MIN_TEXT, Math.min(subSize, size - 0.5));
  }
  const labelLh = Math.round(size * 1.25);
  const subLh = Math.round(subSize * 1.32);
  const labelH = label ? textHeight(label, inner, size, wt, mono, labelLh) : 0;
  const subH = sub ? textHeight(sub, inner, subSize, 400, false, subLh) : 0;
  const gap = label && sub ? 3 : 0;
  const block = (icon && at === "top" ? iconSize + 8 : 0) + labelH + gap + subH;
  let top = opt.head ? y + 11 : y + (h - block) / 2;
  const left = x + padX + (icon && at === "left" ? iconSize + 9 : 0);
  const tx = a === "m" ? (icon && at === "left" ? left + inner / 2 : x + w / 2) : left;
  const op = o === undefined ? {} : { o };
  if (icon) {
    if (at === "top") {
      marks.push(iconAt(`${id}-i`, icon, a === "m" ? x + w / 2 : x + padX + iconSize / 2, top + iconSize / 2, iconSize, onSolid ? "bg" : (c ?? "brand"), o));
      top += iconSize + 8;
    } else {
      // With a centered label the icon hugs the text instead of the box edge.
      const widest = Math.max(...(label ? wrapText(label, inner, size, wt, mono).map((l) => textWidth(l, size, wt, mono)) : [0]), ...(sub ? wrapText(sub, inner, subSize).map((l) => textWidth(l, subSize)) : [0]));
      const ix = a === "m" ? tx - widest / 2 - 9 - iconSize / 2 : x + padX + iconSize / 2;
      marks.push(iconAt(`${id}-i`, icon, Math.max(x + padX + iconSize / 2, ix), y + h / 2, iconSize, onSolid ? "bg" : (c ?? "brand"), o));
    }
  }
  if (label) marks.push(text(`${id}-t`, tx, top + labelLh / 2, label, { size, wt, a, c: ink, w: inner, lh: labelLh, ...(mono ? { mono } : {}), ...op }));
  if (sub) marks.push(text(`${id}-s`, tx, top + labelH + gap + subLh / 2, sub, { size: subSize, a, c: subInk, w: inner, lh: subLh, ...op }));
  return marks;
}

export const iconAt = (id: string, name: IconName, cx: number, cy: number, size = 24, c: Paint = "brand", o?: number): IconMark => ({ k: "icon", id, name, x: cx - size / 2, y: cy - size / 2, size, fill: c, ...(o === undefined ? {} : { o }) });

export function circle(id: string, x: number, y: number, r: number, opt: { c?: Tone; look?: Look; label?: string | number; size?: number; sub?: string; o?: number; sw?: number; fo?: number } = {}): Draw[] {
  const { c, look = c ? "soft" : "line", label, sub, o, sw, fo } = opt;
  const tone: Tone = c ?? "ink";
  const op = o === undefined ? {} : { o };
  const mark: CircleMark = {
    k: "circle",
    id,
    x,
    y,
    r: Math.max(0, r),
    fill: look === "solid" ? tone : look === "line" ? "surface" : look === "dash" ? "none" : c ? soft(c) : "sunken",
    stroke: look === "ghost" ? "none" : (c ?? "line"),
    sw: sw ?? (c ? 2 : 1.25),
    ...(fo === undefined ? {} : { fo }),
    ...op,
  };
  return [
    mark,
    label === undefined || label === "" ? null : text(`${id}-t`, x, y, label, { size: opt.size ?? Math.min(18, r * 0.8), wt: 600, a: "m", c: look === "solid" ? "bg" : "ink", ...op }),
    sub ? text(`${id}-s`, x, y + r + 14, sub, { size: 13, a: "m", c: "muted", ...op }) : null,
  ];
}
/** A plain filled dot. */
export const dot = (id: string, x: number, y: number, r = 5, c: Tone = "brand", o?: number, fo?: number): CircleMark => ({ k: "circle", id, x, y, r, fill: c, stroke: "none", sw: 0, ...(o === undefined ? {} : { o }), ...(fo === undefined ? {} : { fo }) });

export type LineOpt = { c?: Paint; sw?: number; dash?: boolean | string; arrow?: boolean | "both"; smooth?: boolean; o?: number; label?: string; lc?: Paint; ls?: number; ldy?: number; ldx?: number };
/** A polyline through the points, with an optional label at its middle. */
export function line(id: string, pts: number[], opt: LineOpt = {}): Draw[] {
  const { c = "line", sw = 2, dash, arrow, smooth, o, label, lc = "muted", ls = 14, ldy = -11, ldx = 0 } = opt;
  const mark: LineMark = {
    k: "line",
    id,
    pts,
    stroke: c,
    sw,
    ...(dash ? { dash: typeof dash === "string" ? dash : "6 5" } : {}),
    ...(arrow ? { arrow: arrow === "both" ? ("both" as const) : ("end" as const) } : {}),
    ...(smooth ? { smooth } : {}),
    ...(o === undefined ? {} : { o }),
  };
  const [mx, my] = pointAlong(pts, 0.5);
  return [mark, label ? text(`${id}-l`, mx + ldx, my + ldy, label, { size: ls, a: "m", c: lc, wt: 500, ...(o === undefined ? {} : { o }) }) : null];
}
export const arrow = (id: string, x1: number, y1: number, x2: number, y2: number, opt: LineOpt = {}) => line(id, [x1, y1, x2, y2], { arrow: true, ...opt });

/** The point a fraction of the way along a polyline. */
export function pointAlong(pts: readonly number[], u: number): [number, number] {
  const seg: number[] = [];
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const d = Math.hypot(pts[i]! - pts[i - 2]!, pts[i + 1]! - pts[i - 1]!);
    seg.push(d);
    total += d;
  }
  if (!total) return [pts[0] ?? 0, pts[1] ?? 0];
  let left = clamp(u) * total;
  for (let i = 0; i < seg.length; i++) {
    if (left <= seg[i]! || i === seg.length - 1) {
      const f = seg[i] ? clamp(left / seg[i]!) : 0;
      return [lerp(pts[i * 2]!, pts[i * 2 + 2]!, f), lerp(pts[i * 2 + 1]!, pts[i * 2 + 3]!, f)];
    }
    left -= seg[i]!;
  }
  return [pts[pts.length - 2]!, pts[pts.length - 1]!];
}
/** Points on a curve that leaves the straight line by `bend` pixels at its middle. */
export function bow(x1: number, y1: number, x2: number, y2: number, bend: number, n = 20): number[] {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const cx = (x1 + x2) / 2 - ((y2 - y1) / d) * bend * 2;
  const cy = (y1 + y2) / 2 + ((x2 - x1) / d) * bend * 2;
  return range(0, n).flatMap((i) => {
    const t = i / n;
    const a = (1 - t) ** 2;
    const b = 2 * t * (1 - t);
    return [a * x1 + b * cx + t * t * x2, a * y1 + b * cy + t * t * y2];
  });
}
export const pulse = (id: string, pts: number[], c: Tone = "brand", count = 2, ms = 1800): PulseMark => ({ k: "pulse", id, pts, fill: c, count, ms });

/** A pill sized to its text, centered on (cx, cy). */
export function chip(id: string, cx: number, cy: number, label: string, opt: { c?: Tone; look?: Look; size?: number; icon?: IconName; mono?: boolean; o?: number; w?: number } = {}): Draw[] {
  const { c, size = 14, icon, mono, o } = opt;
  const look = opt.look ?? (c ? "soft" : "line");
  const tw = textWidth(label, size, 600, mono);
  const w = opt.w ?? tw + 24 + (icon ? size + 7 : 0);
  const h = size + 14;
  const op = o === undefined ? {} : { o };
  const left = cx - (tw + (icon ? size + 7 : 0)) / 2;
  return [
    rect(id, cx - w / 2, cy - h / 2, w, h, { look, r: h / 2, ...(c ? { c } : {}), ...op }),
    icon ? iconAt(`${id}-i`, icon, left + size / 2, cy, size + 2, look === "solid" ? "bg" : (c ?? "brand"), o) : null,
    text(`${id}-t`, left + (icon ? size + 7 : 0), cy, label, { size, wt: 600, c: look === "solid" ? "bg" : "ink", ...(mono ? { mono } : {}), ...op }),
  ];
}
export const chipWidth = (label: string, size = 14, icon = false, mono = false) => textWidth(label, size, 600, mono) + 24 + (icon ? size + 7 : 0);

/** A row of pills laid out left to right and centered on cx. */
export function chips(id: string, cx: number, cy: number, labels: readonly string[], opt: { hot?: Sel; dim?: Sel; show?: number; size?: number; gap?: number; mono?: boolean; tone?: Tone; look?: Look } = {}): Draw[] {
  const { size = 14, gap = 8, mono = false, show = labels.length } = opt;
  const widths = labels.map((l) => chipWidth(l, size, false, mono));
  let x = cx - (widths.reduce((n, w) => n + w, 0) + gap * (labels.length - 1)) / 2;
  return labels.map((l, i) => {
    const w = widths[i]!;
    const at = x + w / 2;
    x += w + gap;
    if (i >= show) return null;
    const c = toneOf(opt.hot, i, opt.tone);
    return chip(`${id}.${i}`, at, cy, l, { size, mono, w, ...(c ? { c } : {}), ...(opt.look ? { look: opt.look } : {}), ...(toneOf(opt.dim, i) ? { o: 0.35 } : {}) });
  });
}

/** The takeaway line under the picture. One id for the whole film, so it changes in place. */
export function note(value: string, c: Tone = "brand", y = 478): Draw[] {
  const size = textWidth(value, 17, 600) > 820 ? 15 : 17;
  const w = Math.min(864, textWidth(value, size, 600) + 44);
  return [rect("note", BODY.cx - w / 2, y - 18, w, 36, { c, look: "soft", r: 18, stroke: "none", sw: 0 }), text("note-t", BODY.cx, y, value, { size, wt: 600, a: "m" })];
}

/** A big number with a caption under it. */
export function stat(id: string, cx: number, y: number, value: string, label: string, c: Paint = "ink", size = 34, w = 200): Draw[] {
  return [text(`${id}-v`, cx, y, value, { size, wt: 700, a: "m", c }), text(`${id}-l`, cx, y + size * 0.62 + 12, label, { size: 14, a: "m", c: "muted", w })];
}

/** A horizontal brace between x1 and x2 with a label. `up` puts the label above. */
export function brace(id: string, x1: number, x2: number, y: number, label: string, opt: { c?: Tone; up?: boolean; size?: number } = {}): Draw[] {
  const { c = "brand", up = false, size = 14 } = opt;
  const d = up ? 1 : -1;
  return [line(id, [x1, y + 7 * d, x1, y, x2, y, x2, y + 7 * d], { c, sw: 2 }), text(`${id}-t`, (x1 + x2) / 2, y - 13 * d, label, { size, wt: 600, a: "m", c })];
}

/* ---------- Arrays ---------- */

export type CellsOpt = { x?: number; y?: number; cell?: number; h?: number; gap?: number; size?: number; mono?: boolean; title?: string; index?: boolean; base?: number };
export type CellsDraw = {
  hot?: Sel;
  tone?: Tone;
  dim?: Sel;
  gone?: readonly number[];
  vals?: readonly (string | number)[];
  /** order[position] = original index; cells keep their identity and slide to the new position. */
  order?: readonly number[];
  show?: number;
  index?: boolean;
  look?: Look;
  o?: number;
};

/** A row of cells: arrays, strings, tokens, buffers. */
export function cells(id: string, values: readonly (string | number)[], opt: CellsOpt = {}) {
  const { cell = 52, gap = 6, size = 19, mono = false, title, base = 0 } = opt;
  const h = opt.h ?? cell;
  const width = values.length * cell + (values.length - 1) * gap;
  const x0 = opt.x ?? BODY.cx - width / 2;
  const y0 = opt.y ?? BODY.cy - h / 2;
  const left = (i: number) => x0 + i * (cell + gap);
  const at = (i: number) => left(i) + cell / 2;
  return {
    x: at,
    left,
    right: (i: number) => left(i) + cell,
    y: y0,
    mid: y0 + h / 2,
    bottom: y0 + h,
    cell,
    width,
    x0,
    draw(d: CellsDraw = {}): Draw[] {
      const order = d.order ?? values.map((_, i) => i);
      const show = d.show ?? values.length;
      const withIndex = d.index ?? opt.index ?? false;
      return [
        title ? text(`${id}-title`, x0, y0 - 18, title, { size: 14, wt: 600, c: "muted" }) : null,
        withIndex ? values.map((_, pos) => (pos < show ? text(`${id}-ix${pos}`, at(pos), y0 + h + 13, pos + base, { size: 13, a: "m", c: "muted", mono: true }) : null)) : null,
        order.map((orig, pos) => {
          if (pos >= show || d.gone?.includes(orig)) return null;
          const c = toneOf(d.hot, orig, d.tone);
          const o = toneOf(d.dim, orig) ? 0.3 : d.o;
          const look: Look = d.look ?? (c ? "soft" : "line");
          return [
            rect(`${id}.${orig}`, left(pos), y0, cell, h, { look, r: 8, ...(c ? { c } : {}), ...(o === undefined ? {} : { o }) }),
            text(`${id}.${orig}t`, at(pos), y0 + h / 2, (d.vals ?? values)[orig] ?? "", { size, wt: 600, a: "m", c: look === "solid" ? "bg" : "ink", ...(mono ? { mono } : {}), ...(o === undefined ? {} : { o }) }),
          ];
        }),
      ];
    },
    /** A frame around positions l to r, with a label above. */
    window(l: number, r: number, label = "", c: Tone = "brand", key = "win"): Draw[] {
      if (r < l) return [];
      const pad = 7;
      return [
        rect(`${id}-${key}`, left(l) - pad, y0 - pad, left(r) + cell - left(l) + pad * 2, h + pad * 2, { c, look: "dash", r: 13, sw: 2.75 }),
        label ? text(`${id}-${key}t`, (left(l) + left(r) + cell) / 2, y0 - pad - 15, label, { size: 15, wt: 600, a: "m", c }) : null,
      ];
    },
    /** A labeled pointer under (or above) a position. Give pointers that share a cell a `dx` so they sit side by side. */
    pointer(i: number, label: string, c: Tone = "brand", opts: { above?: boolean; lane?: number; key?: string; len?: number; dx?: number } = {}): Draw[] {
      const { above = false, lane = 0, len = 24, dx = 0 } = opts;
      const key = opts.key ?? label;
      const offset = (opt.index && !above ? 22 : 0) + 8;
      const tip = above ? y0 - offset : y0 + h + offset;
      const tail = above ? tip - len - lane * 24 : tip + len + lane * 24;
      return [arrow(`${id}-p-${key}`, at(i) + dx, tail, at(i) + dx, tip, { c, sw: 2.5 }), text(`${id}-pt-${key}`, at(i) + dx, above ? tail - 12 : tail + 12, label, { size: 15, wt: 600, a: "m", c })];
    },
  };
}

/* ---------- Tables ---------- */

export type TableOpt = { x?: number; y?: number; w: readonly number[] | number; rh?: number; size?: number; title?: string; c?: Tone };
export type TableDraw = {
  /** Original row indices in display order: filter, sort and reveal rows by changing this list. */
  rows?: readonly number[];
  hot?: Sel;
  tone?: Tone;
  dim?: Sel;
  cols?: Partial<Record<number, Tone>>;
  cell?: Record<string, Tone>;
  /** Replacement cell text by "row,col". */
  vals?: Record<string, string | number>;
  hideCols?: readonly number[];
  head?: boolean;
  o?: number;
};

export function table(id: string, cols: readonly string[], rows: readonly (readonly (string | number | null)[])[], opt: TableOpt) {
  const { rh = 32, size = 15, title } = opt;
  const widths = typeof opt.w === "number" ? cols.map(() => (opt.w as number) / cols.length) : [...opt.w];
  const total = widths.reduce((n, w) => n + w, 0);
  const x0 = opt.x ?? BODY.cx - total / 2;
  const y0 = opt.y ?? BODY.y + 30;
  const cx = (c: number) => x0 + widths.slice(0, c).reduce((n, w) => n + w, 0);
  const numeric = cols.map((_, c) => rows.length > 0 && rows.every((r) => r[c] === null || typeof r[c] === "number"));
  const rowY = (pos: number) => y0 + rh * (pos + 1);
  const place = (c: number): { x: number; a: "s" | "e" } => (numeric[c] ? { x: cx(c) + widths[c]! - 12, a: "e" } : { x: cx(c) + 12, a: "s" });
  return {
    x: x0,
    y: y0,
    w: total,
    right: x0 + total,
    rh,
    rowY,
    /** Vertical middle of the row at a display position. */
    mid: (pos: number) => rowY(pos) + rh / 2,
    colX: cx,
    colMid: (c: number) => cx(c) + widths[c]! / 2,
    bottom: (n = rows.length) => rowY(n),
    draw(d: TableDraw = {}): Draw[] {
      const order = d.rows ?? rows.map((_, i) => i);
      const hidden = new Set(d.hideCols ?? []);
      const base = d.o === undefined ? {} : { o: d.o };
      return [
        title ? text(`${id}-title`, x0, y0 - 16, title, { size: 15, wt: 600, c: opt.c ?? "ink", ...base }) : null,
        d.head === false
          ? null
          : [
              rect(`${id}-h`, x0, y0, total, rh, { look: "ghost", r: 6, ...base }),
              cols.map((label, c) => {
                if (hidden.has(c)) return null;
                const p = place(c);
                const tone = d.cols?.[c];
                return [
                  tone ? rect(`${id}-hc${c}`, cx(c) + 2, y0 + 2, widths[c]! - 4, rh - 4, { c: tone, look: "soft", r: 5, stroke: "none", sw: 0 }) : null,
                  text(`${id}-h${c}`, p.x, y0 + rh / 2, label, { size: size - 1, wt: 600, a: p.a, c: tone ?? "muted", ...base }),
                ];
              }),
            ],
        order.map((r, pos) => {
          const row = rows[r];
          if (!row) return null;
          const tone = toneOf(d.hot, r, d.tone);
          const o = toneOf(d.dim, r) ? 0.28 : d.o;
          const op = o === undefined ? {} : { o };
          const y = rowY(pos);
          return [
            rect(`${id}.${r}`, x0, y + 1, total, rh - 2, { r: 6, fill: tone ? soft(tone) : "surface", stroke: tone ?? "hair", sw: tone ? 1.75 : 1, ...op }),
            row.map((v, c) => {
              if (hidden.has(c)) return null;
              const p = place(c);
              const key = `${r},${c}`;
              const shown = d.vals?.[key] ?? v;
              const cellTone = d.cell?.[key];
              const colTone = d.cols?.[c];
              return [
                cellTone ? rect(`${id}.${r}.${c}b`, cx(c) + 3, y + 4, widths[c]! - 6, rh - 8, { c: cellTone, look: "soft", r: 5, ...op }) : null,
                text(`${id}.${r}.${c}`, p.x, y + rh / 2, shown === null ? "NULL" : String(shown), {
                  size,
                  a: p.a,
                  wt: cellTone || colTone ? 600 : 400,
                  c: shown === null ? "bad" : (colTone ?? "ink"),
                  ...op,
                }),
              ];
            }),
          ];
        }),
      ];
    },
  };
}

/* ---------- Matrices and heatmaps ---------- */

export type MatrixOpt = { x?: number; y?: number; cw?: number; ch?: number; gap?: number; size?: number; rows?: readonly string[]; cols?: readonly string[]; title?: string; tone?: Tone };
export type MatrixDraw = {
  vals?: readonly (readonly (string | number | null)[])[];
  /** Shade by value: returns 0 to 1. */
  heat?: (v: number, r: number, c: number) => number;
  hot?: Record<string, Tone>;
  dim?: (r: number, c: number) => boolean;
  show?: (r: number, c: number) => boolean;
  text?: boolean | ((r: number, c: number) => boolean);
  tone?: Tone;
  fmt?: (v: string | number) => string;
};

export function matrix(id: string, values: readonly (readonly (string | number | null)[])[], opt: MatrixOpt = {}) {
  const nr = values.length;
  const nc = values[0]?.length ?? 0;
  const { cw = 46, gap = 3, size = 14, tone = "brand" } = opt;
  const ch = opt.ch ?? cw;
  const width = nc * cw + (nc - 1) * gap;
  const height = nr * ch + (nr - 1) * gap;
  const x0 = opt.x ?? BODY.cx - width / 2;
  const y0 = opt.y ?? BODY.cy - height / 2;
  const left = (c: number) => x0 + c * (cw + gap);
  const top = (r: number) => y0 + r * (ch + gap);
  return {
    x: x0,
    y: y0,
    w: width,
    h: height,
    left,
    top,
    cx: (c: number) => left(c) + cw / 2,
    cy: (r: number) => top(r) + ch / 2,
    right: x0 + width,
    bottom: y0 + height,
    draw(d: MatrixDraw = {}): Draw[] {
      const vals = d.vals ?? values;
      const shade = d.tone ?? tone;
      return [
        opt.title ? text(`${id}-title`, x0 + width / 2, y0 - (opt.cols ? 36 : 18), opt.title, { size: 15, wt: 600, a: "m" }) : null,
        opt.cols?.map((l, c) => text(`${id}-c${c}`, left(c) + cw / 2, y0 - 13, l, { size: 13, a: "m", c: "muted", wt: 500 })),
        opt.rows?.map((l, r) => text(`${id}-r${r}`, x0 - 10, top(r) + ch / 2, l, { size: 13, a: "e", c: "muted", wt: 500 })),
        vals.map((row, r) =>
          row.map((v, c) => {
            if (d.show && !d.show(r, c)) return null;
            const key = `${r},${c}`;
            const hot = d.hot?.[key];
            const level = d.heat && typeof v === "number" ? clamp(d.heat(v, r, c)) : null;
            const o = d.dim?.(r, c) ? 0.25 : undefined;
            const op = o === undefined ? {} : { o };
            const showText = typeof d.text === "function" ? d.text(r, c) : d.text !== false;
            return [
              level === null
                ? rect(`${id}.${r}.${c}`, left(c), top(r), cw, ch, { r: 5, fill: hot ? soft(hot) : "surface", stroke: hot ?? "hair", sw: hot ? 2 : 1.25, ...op })
                : [
                    rect(`${id}.${r}.${c}`, left(c), top(r), cw, ch, { r: 5, fill: "surface", stroke: hot ?? "hair", sw: hot ? 2.5 : 1, ...op }),
                    rect(`${id}.${r}.${c}f`, left(c) + 1, top(r) + 1, cw - 2, ch - 2, { r: 4, fill: shade, stroke: "none", sw: 0, fo: 0.06 + 0.9 * level, ...op }),
                  ],
              v === null || !showText
                ? null
                : text(`${id}.${r}.${c}t`, left(c) + cw / 2, top(r) + ch / 2, d.fmt ? d.fmt(v) : v, { size, a: "m", wt: 600, c: level !== null && level > 0.5 ? "bg" : "ink", ...op }),
            ];
          }),
        ),
      ];
    },
  };
}

/* ---------- Charts ---------- */

export type PlotOpt = { x?: number; y?: number; w?: number; h?: number; xd: readonly [number, number]; yd: readonly [number, number]; xl?: string; yl?: string; id?: string; title?: string };
const SAMPLES = 72;

/** Axes plus curves, bars, points and bands in data coordinates. */
export function plot(opt: PlotOpt) {
  const { x = 110, y = BODY.y + 14, w = 740, h = 300, xd, yd, id = "ax" } = opt;
  const px = (v: number) => x + ((v - xd[0]) / (xd[1] - xd[0])) * w;
  const py = (v: number) => y + h - ((v - yd[0]) / (yd[1] - yd[0])) * h;
  const sample = (f: (v: number) => number, from: number, to: number, n = SAMPLES) =>
    range(0, n).flatMap((i) => {
      const v = lerp(from, to, i / n);
      return [px(v), py(clamp(f(v), yd[0], yd[1]))];
    });
  return {
    x,
    y,
    w,
    h,
    px,
    py,
    bottom: y + h,
    right: x + w,
    axes(d: { xt?: readonly (number | readonly [number, string])[]; yt?: readonly (number | readonly [number, string])[]; grid?: boolean; o?: number } = {}): Draw[] {
      const tick = (t: number | readonly [number, string]): readonly [number, string] => (typeof t === "number" ? [t, num(t, 3)] : t);
      return [
        opt.title ? text(`${id}-title`, x, y - 14, opt.title, { size: 15, wt: 600 }) : null,
        d.yt?.map(tick).map(([v, l], i) => [
          d.grid === false ? null : line(`${id}-g${i}`, [x, py(v), x + w, py(v)], { c: "hair", sw: 1 }),
          l ? text(`${id}-y${i}`, x - 9, py(v), l, { size: 13, a: "e", c: "muted" }) : null,
        ]),
        line(`${id}-x`, [x, y + h, x + w, y + h], { c: "line", sw: 1.5 }),
        line(`${id}-yy`, [x, y, x, y + h], { c: "line", sw: 1.5 }),
        d.xt?.map(tick).map(([v, l], i) => text(`${id}-x${i}`, px(v), y + h + 15, l, { size: 13, a: "m", c: "muted" })),
        opt.xl ? text(`${id}-xl`, x + w, y + h + (d.xt ? 34 : 16), opt.xl, { size: 14, a: "e", c: "muted", wt: 500 }) : null,
        opt.yl ? text(`${id}-yl`, x - 4, y - 14, opt.yl, { size: 14, a: opt.title ? "e" : "s", c: "muted", wt: 500 }) : null,
      ];
    },
    fn(key: string, f: (v: number) => number, d: { c?: Paint; sw?: number; dash?: boolean; from?: number; to?: number; o?: number; label?: string; at?: number; dy?: number; dx?: number; la?: "s" | "m" | "e" } = {}): Draw[] {
      const from = d.from ?? xd[0];
      const to = d.to ?? xd[1];
      const at = d.at ?? to;
      const c = d.c ?? "brand";
      return [
        line(`${id}-${key}`, sample(f, from, to), { c, sw: d.sw ?? 3, ...(d.dash ? { dash: true } : {}), ...(d.o === undefined ? {} : { o: d.o }) }),
        d.label ? text(`${id}-${key}l`, px(at) + (d.dx ?? 0), py(clamp(f(at), yd[0], yd[1])) + (d.dy ?? -16), d.label, { size: 15, wt: 600, a: d.la ?? "m", c, ...(d.o === undefined ? {} : { o: d.o }) }) : null,
      ];
    },
    /** A line through data points. */
    series(key: string, data: readonly (readonly [number, number])[], d: { c?: Paint; sw?: number; dash?: boolean; dots?: boolean; smooth?: boolean; label?: string; o?: number; dy?: number; dx?: number } = {}): Draw[] {
      const c = d.c ?? "brand";
      const lastPoint = data[data.length - 1];
      const op = d.o === undefined ? {} : { o: d.o };
      return [
        data.length > 1 ? line(`${id}-${key}`, data.flatMap(([a, b]) => [px(a), py(b)]), { c, sw: d.sw ?? 3, ...(d.dash ? { dash: true } : {}), ...(d.smooth ? { smooth: true } : {}), ...op }) : null,
        d.dots ? data.map(([a, b], i) => ({ ...dot(`${id}-${key}d${i}`, px(a), py(b), 4.5), fill: c, ...op })) : null,
        d.label && lastPoint ? text(`${id}-${key}l`, px(lastPoint[0]) + (d.dx ?? 0), py(lastPoint[1]) + (d.dy ?? -16), d.label, { size: 15, wt: 600, a: "m", c, ...op }) : null,
      ];
    },
    /** Shaded area between a curve and the baseline (or a second curve). */
    area(key: string, f: (v: number) => number, from: number, to: number, d: { c?: Tone; fo?: number; g?: (v: number) => number } = {}): Draw {
      const top = sample(f, from, to, 40);
      const under = d.g ? sample(d.g, from, to, 40) : [px(from), py(yd[0]), px(to), py(yd[0])];
      const back: number[] = [];
      for (let i = under.length - 2; i >= 0; i -= 2) back.push(under[i]!, under[i + 1]!);
      return { k: "line", id: `${id}-${key}`, pts: [...top, ...back], stroke: "none", sw: 0, closed: true, fill: d.c ?? "brand", fo: d.fo ?? 0.22 };
    },
    bar(key: string, x1: number, x2: number, v: number, d: { c?: Tone; fo?: number; label?: string; look?: Look; o?: number; from?: number } = {}): Draw[] {
      const y1 = py(Math.max(v, d.from ?? yd[0]));
      const y2 = py(Math.min(v, d.from ?? yd[0]));
      const op = d.o === undefined ? {} : { o: d.o };
      return [
        rect(`${id}-${key}`, px(x1), y1, px(x2) - px(x1), y2 - y1, { c: d.c ?? "brand", look: d.look ?? "solid", r: 3, ...(d.fo === undefined ? {} : { fo: d.fo }), ...op }),
        d.label ? text(`${id}-${key}l`, (px(x1) + px(x2)) / 2, y1 - 11, d.label, { size: 14, wt: 600, a: "m", ...op }) : null,
      ];
    },
    dot(key: string, vx: number, vy: number, d: { c?: Tone; r?: number; label?: string; dx?: number; dy?: number; a?: "s" | "m" | "e"; o?: number; size?: number } = {}): Draw[] {
      const c = d.c ?? "brand";
      const op = d.o === undefined ? {} : { o: d.o };
      return [
        { ...dot(`${id}-${key}`, px(vx), py(vy), d.r ?? 6, c), stroke: "surface", sw: 1.5, ...op },
        d.label ? text(`${id}-${key}l`, px(vx) + (d.dx ?? 0), py(vy) + (d.dy ?? -18), d.label, { size: d.size ?? 14, wt: 600, a: d.a ?? "m", c, ...op }) : null,
      ];
    },
    vline(key: string, v: number, d: { c?: Paint; label?: string; dash?: boolean; dy?: number; dx?: number; a?: "s" | "m" | "e"; to?: number; from?: number; sw?: number } = {}): Draw[] {
      const c = d.c ?? "accent";
      return [
        line(`${id}-${key}`, [px(v), py(d.from ?? yd[0]), px(v), py(d.to ?? yd[1])], { c, sw: d.sw ?? 2, ...(d.dash === false ? {} : { dash: true }) }),
        d.label ? text(`${id}-${key}l`, px(v) + (d.dx ?? 0), py(d.to ?? yd[1]) - 12 + (d.dy ?? 0), d.label, { size: 14, wt: 600, a: d.a ?? "m", c }) : null,
      ];
    },
    hline(key: string, v: number, d: { c?: Paint; label?: string; dash?: boolean; dy?: number; a?: "s" | "e"; sw?: number; from?: number; to?: number } = {}): Draw[] {
      const c = d.c ?? "accent";
      const a = d.a ?? "e";
      const x1 = px(d.from ?? xd[0]);
      const x2 = px(d.to ?? xd[1]);
      return [
        line(`${id}-${key}`, [x1, py(v), x2, py(v)], { c, sw: d.sw ?? 2, ...(d.dash === false ? {} : { dash: true }) }),
        d.label ? text(`${id}-${key}l`, a === "e" ? x2 - 4 : x1 + 8, py(v) + (d.dy ?? -12), d.label, { size: 14, wt: 600, a, c }) : null,
      ];
    },
  };
}

export type BarsOpt = { x?: number; y?: number; w?: number; h?: number; max: number; min?: number; labels: readonly string[]; gap?: number; horizontal?: boolean; labelW?: number; fmt?: (v: number) => string; size?: number; title?: string };
/** Labeled bars. Vertical by default; `horizontal` puts labels on the left. */
export function bars(id: string, opt: BarsOpt) {
  const { x = 120, y = BODY.y + 20, w = 720, h = 290, max, min = 0, labels, gap = 0.3, horizontal = false, labelW = 130, fmt = (v: number) => num(v), size = 14, title } = opt;
  const n = labels.length;
  const len = horizontal ? w - labelW : h;
  const scale = (v: number) => (clamp(v, min, max) - min) / (max - min || 1);
  const slot = (horizontal ? h : w) / n;
  const thick = slot * (1 - gap);
  const start = (i: number) => (horizontal ? y : x) + slot * i + (slot - thick) / 2;
  return {
    x,
    y,
    w,
    h,
    slot,
    /** Center of a bar across its thickness. */
    mid: (i: number) => start(i) + thick / 2,
    /** Position of a value along the bar direction. */
    at: (v: number) => (horizontal ? x + labelW + scale(v) * len : y + h - scale(v) * len),
    draw(values: readonly (number | null)[], d: { hot?: Sel; tone?: Tone; c?: Tone; dim?: Sel; text?: readonly string[]; show?: number; soft?: boolean; labels?: readonly string[] } = {}): Draw[] {
      return [
        title ? text(`${id}-title`, x, y - (horizontal ? 16 : 34), title, { size: 15, wt: 600 }) : null,
        horizontal ? line(`${id}-ax`, [x + labelW, y, x + labelW, y + h], { c: "line", sw: 1.5 }) : line(`${id}-ax`, [x, y + h, x + w, y + h], { c: "line", sw: 1.5 }),
        values.map((v, i) => {
          if (v === null || i >= (d.show ?? n)) return null;
          const c = toneOf(d.hot, i, d.tone) ?? d.c ?? "brand";
          const o = toneOf(d.dim, i) ? 0.3 : undefined;
          const op = o === undefined ? {} : { o };
          const size2 = scale(v) * len;
          const look: Look = d.soft && !toneOf(d.hot, i, d.tone) ? "soft" : "solid";
          const label = d.text?.[i] ?? fmt(v);
          return horizontal
            ? [
                rect(`${id}.${i}`, x + labelW, start(i), size2, thick, { c, look, r: 4, ...op }),
                text(`${id}.${i}v`, x + labelW + size2 + 9, start(i) + thick / 2, label, { size, wt: 600, ...op }),
              ]
            : [rect(`${id}.${i}`, start(i), y + h - size2, thick, size2, { c, look, r: 4, ...op }), text(`${id}.${i}v`, start(i) + thick / 2, y + h - size2 - 12, label, { size, wt: 600, a: "m", ...op })];
        }),
        (d.labels ?? labels).map((l, i) =>
          horizontal
            ? text(`${id}.${i}l`, x + labelW - 10, start(i) + thick / 2, l, { size, a: "e", c: "ink", w: labelW - 10, va: "mid", lh: Math.round(size * 1.2) })
            : text(`${id}.${i}l`, start(i) + thick / 2, y + h + 16, l, { size, a: "m", c: "ink", w: slot - 4, lh: Math.round(size * 1.2) }),
        ),
      ];
    },
  };
}

/* ---------- Graphs and trees ---------- */

export type NodeSpec = { x: number; y: number; label?: string; sub?: string; icon?: IconName; w?: number; h?: number; r?: number; tone?: Tone };
export type EdgeSpec = readonly [from: string, to: string, label?: string, bend?: number];
export type GraphOpt = { round?: boolean; size?: number; r?: number; directed?: boolean; h?: number };
export type GraphDraw = {
  hot?: Sel<string>;
  done?: Sel<string>;
  dim?: Sel<string>;
  hide?: readonly string[];
  show?: readonly string[];
  /** Edges as "from>to". */
  hotEdges?: Sel<string>;
  dimEdges?: Sel<string>;
  hideEdges?: readonly string[];
  flow?: readonly string[];
  sub?: Partial<Record<string, string>>;
  label?: Partial<Record<string, string>>;
  edgeLabel?: Partial<Record<string, string>>;
  tone?: Tone;
  flowTone?: Tone;
};

/** Nodes and edges: call graphs, networks, pipelines, trees. */
export function graph(id: string, nodes: Record<string, NodeSpec>, edges: readonly EdgeSpec[], opt: GraphOpt = {}) {
  const { round = false, size = 15, directed = true } = opt;
  const dims = (key: string) => {
    const n = nodes[key]!;
    const label = n.label ?? key;
    if (round) return { w: (n.r ?? opt.r ?? 24) * 2, h: (n.r ?? opt.r ?? 24) * 2 };
    const lines = label.split("\n");
    const wide = Math.max(...lines.map((l) => textWidth(l, size, 600)), n.sub ? textWidth(n.sub, 13) : 0);
    return { w: n.w ?? Math.max(56, wide + 28 + (n.icon ? 29 : 0)), h: n.h ?? opt.h ?? (n.sub ? 54 : 26 + lines.length * 18) };
  };
  /** Where a ray from the node's center toward (tx, ty) leaves the node. */
  const border = (key: string, tx: number, ty: number): [number, number] => {
    const n = nodes[key]!;
    const { w, h } = dims(key);
    const dx = tx - n.x;
    const dy = ty - n.y;
    const d = Math.hypot(dx, dy) || 1;
    if (round) return [n.x + (dx / d) * (w / 2 + 3), n.y + (dy / d) * (h / 2 + 3)];
    const s = Math.min((w / 2 + 3) / (Math.abs(dx) || 1e-6), (h / 2 + 3) / (Math.abs(dy) || 1e-6));
    return [n.x + dx * Math.min(1, s), n.y + dy * Math.min(1, s)];
  };
  const route = (from: string, to: string, bend = 0): number[] => {
    const a = nodes[from]!;
    const b = nodes[to]!;
    if (!bend) {
      const [x1, y1] = border(from, b.x, b.y);
      const [x2, y2] = border(to, a.x, a.y);
      return [x1, y1, x2, y2];
    }
    const mid = bow(a.x, a.y, b.x, b.y, bend, 2);
    const [x1, y1] = border(from, mid[2]!, mid[3]!);
    const [x2, y2] = border(to, mid[2]!, mid[3]!);
    return bow(x1, y1, x2, y2, bend * 0.8);
  };
  return {
    nodes,
    route,
    edge: (from: string, to: string) => route(from, to, edges.find((e) => e[0] === from && e[1] === to)?.[3]),
    draw(d: GraphDraw = {}): Draw[] {
      const visible = (key: string) => (!d.show || d.show.includes(key)) && !d.hide?.includes(key);
      return [
        edges.map(([from, to, label, bend]) => {
          const key = `${from}>${to}`;
          if (!visible(from) || !visible(to) || d.hideEdges?.includes(key)) return null;
          const tone = toneOf(d.hotEdges, key, d.tone);
          const o = toneOf(d.dimEdges, key) ? 0.22 : undefined;
          const pts = route(from, to, bend);
          const shown = d.edgeLabel?.[key] ?? label;
          const [mx, my] = pointAlong(pts, 0.5);
          const op = o === undefined ? {} : { o };
          const tw = shown ? textWidth(shown, 13, 600) + 10 : 0;
          return [
            line(`${id}-${key}`, pts, { c: tone ?? "line", sw: tone ? 3 : 1.75, ...(directed ? { arrow: true } : {}), ...op }),
            shown ? [rect(`${id}-${key}b`, mx - tw / 2, my - 10, tw, 20, { r: 6, fill: "bg", stroke: "none", sw: 0, ...op }), text(`${id}-${key}t`, mx, my, shown, { size: 13, wt: 600, a: "m", c: tone ?? "muted", ...op })] : null,
            d.flow?.includes(key) ? pulse(`${id}-${key}p`, pts, d.flowTone ?? tone ?? "brand") : null,
          ];
        }),
        Object.entries(nodes).map(([key, n]) => {
          if (!visible(key)) return null;
          const hot = toneOf(d.hot, key, d.tone);
          const done = toneOf(d.done, key, "good");
          const tone = hot ?? done ?? n.tone;
          const o = toneOf(d.dim, key) ? 0.28 : undefined;
          const op = o === undefined ? {} : { o };
          const label = d.label?.[key] ?? n.label ?? key;
          const sub = d.sub?.[key] ?? n.sub;
          const { w, h } = dims(key);
          if (round) return circle(`${id}.${key}`, n.x, n.y, w / 2, { label, size, ...(tone ? { c: tone } : {}), ...(sub ? { sub } : {}), ...(hot ? { sw: 3 } : {}), ...op });
          return box(`${id}.${key}`, n.x - w / 2, n.y - h / 2, w, h, label, { size, r: 10, ...(tone ? { c: tone } : {}), ...(sub ? { sub, subSize: 13 } : {}), ...(n.icon ? { icon: n.icon, at: h >= 92 ? "top" : "left" } : {}), ...op });
        }),
      ];
    },
  };
}

export type TreeSpec = { id: string; label?: string; sub?: string; kids?: (TreeSpec | null)[] };
/** Lays out a tree top-down. A null child keeps its space, so left and right children stay on their side. */
export function treeLayout(root: TreeSpec, opt: { x?: number; y?: number; w?: number; dy?: number } = {}): { nodes: Record<string, NodeSpec>; edges: EdgeSpec[] } {
  const { x = BODY.x, y = BODY.y + 30, w = BODY.w, dy = 78 } = opt;
  const nodes: Record<string, NodeSpec> = {};
  const edges: EdgeSpec[] = [];
  const leaves = (t: TreeSpec | null): number => (!t || !t.kids?.length ? 1 : t.kids.reduce((n, k) => n + leaves(k), 0));
  const visit = (t: TreeSpec, left: number, width: number, depth: number) => {
    nodes[t.id] = { x: left + width / 2, y: y + depth * dy, ...(t.label === undefined ? {} : { label: t.label }), ...(t.sub ? { sub: t.sub } : {}) };
    const total = leaves(t);
    let at = left;
    for (const kid of t.kids ?? []) {
      const kw = (width * leaves(kid)) / total;
      if (kid) {
        edges.push([t.id, kid.id]);
        visit(kid, at, kw, depth + 1);
      }
      at += kw;
    }
  };
  visit(root, x, w, 0);
  return { nodes, edges };
}

/* ---------- Cards, lists, code ---------- */

export type CardSpec = { t: string; s?: string; icon?: IconName; c?: Tone };
/** Evenly spaced cards, revealed or highlighted per beat. */
export function cards(id: string, items: readonly CardSpec[], opt: { x?: number; y?: number; w?: number; h?: number; cols?: number; gap?: number; size?: number; subSize?: number; a?: "m" | "s"; at?: "top" | "left" } = {}) {
  const { x = BODY.x, y = BODY.y + 40, w = BODY.w, h = 170, cols = items.length, gap = 16, size = 17, subSize = 14, a = "m" } = opt;
  const cw = (w - gap * (cols - 1)) / cols;
  const pos = (i: number) => ({ x: x + (i % cols) * (cw + gap), y: y + Math.floor(i / cols) * (h + gap) });
  return {
    w: cw,
    h,
    pos,
    mid: (i: number) => pos(i).x + cw / 2,
    bottom: y + Math.ceil(items.length / cols) * (h + gap) - gap,
    draw(d: { show?: number; hot?: Sel; dim?: Sel; tone?: Tone; sub?: Partial<Record<number, string>> } = {}): Draw[] {
      return items.map((it, i) => {
        if (i >= (d.show ?? items.length)) return null;
        const p = pos(i);
        const c = toneOf(d.hot, i, d.tone) ?? it.c;
        const sub = d.sub?.[i] ?? it.s;
        return box(`${id}.${i}`, p.x, p.y, cw, h, it.t, {
          size,
          subSize,
          a,
          ...(c ? { c } : {}),
          ...(sub ? { sub } : {}),
          ...(it.icon ? { icon: it.icon, at: opt.at ?? (h >= 92 ? "top" : "left") } : {}),
          ...(toneOf(d.dim, i) ? { o: 0.3 } : {}),
        });
      });
    },
  };
}

/** Lines of text with a marker, revealed one at a time. */
export function bullets(id: string, items: readonly string[], opt: { x?: number; y?: number; w?: number; size?: number; gap?: number; icon?: IconName; c?: Tone; numbered?: boolean } = {}) {
  const { x = BODY.x + 20, y = BODY.y + 40, w = BODY.w - 60, size = 18, gap = 16, icon = "CircleCheck", c = "brand", numbered = false } = opt;
  const lh = Math.round(size * 1.38);
  let at = y;
  const tops = items.map((t) => {
    const top = at;
    at += textHeight(t, w - 38, size, 400, false, lh) + gap;
    return top;
  });
  return {
    bottom: at - gap,
    draw(d: { show?: number; hot?: Sel; dim?: Sel } = {}): Draw[] {
      return items.map((t, i) => {
        if (i >= (d.show ?? items.length)) return null;
        const o = toneOf(d.dim, i) ? 0.35 : undefined;
        const op = o === undefined ? {} : { o };
        const hot = toneOf(d.hot, i, c);
        return [
          numbered ? circle(`${id}.${i}n`, x + 12, tops[i]!, 13, { c, look: hot ? "solid" : "soft", label: i + 1, size: 14, ...op }) : iconAt(`${id}.${i}i`, icon, x + 12, tops[i]!, 22, hot ?? c, o),
          text(`${id}.${i}`, x + 38, tops[i]!, t, { size, w: w - 38, lh, wt: hot ? 600 : 400, ...op }),
        ];
      });
    },
  };
}

/** A code panel with a moving highlight band. */
export function code(id: string, lines: readonly string[], opt: { x?: number; y?: number; w?: number; size?: number; lang?: string; title?: string; lh?: number } = {}) {
  const { lang = "python", title } = opt;
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const w = opt.w ?? Math.min(BODY.w, Math.max(320, longest * 16 * 0.6 + 44));
  const x = opt.x ?? BODY.cx - w / 2;
  const size = Math.min(opt.size ?? 16, (w - 36) / (longest * 0.6));
  const lh = opt.lh ?? Math.round(size * 1.65);
  const h = lines.length * lh + 24;
  const y = opt.y ?? BODY.cy - h / 2;
  const row = (i: number) => y + 12 + i * lh + lh / 2;
  return {
    x,
    y,
    w,
    h,
    bottom: y + h,
    right: x + w,
    row,
    draw(d: { hot?: Sel; tone?: Tone; show?: number; dim?: Sel; c?: Tone; strike?: readonly number[] } = {}): Draw[] {
      const hotRows = lines.map((_, i) => ({ i, tone: toneOf(d.hot, i, d.tone) })).filter((r): r is { i: number; tone: Tone } => Boolean(r.tone));
      return [
        rect(`${id}`, x, y, w, h, { r: 10, fill: "sunken", stroke: d.c ?? "hair", sw: d.c ? 2 : 1.25 }),
        title ? text(`${id}-title`, x + 2, y - 15, title, { size: 14, wt: 600, c: d.c ?? "muted" }) : null,
        hotRows.map((r, n) => rect(`${id}-hl${n}`, x + 5, y + 12 + r.i * lh, w - 10, lh, { c: r.tone, look: "soft", r: 5, stroke: "none", sw: 0 })),
        lines.map((l, i) => {
          if (i >= (d.show ?? lines.length) || !l.trim()) return null;
          const indent = l.length - l.trimStart().length;
          const o = toneOf(d.dim, i) ? 0.35 : undefined;
          return [
            text(`${id}.${i}`, x + 18 + indent * size * 0.6, row(i), l.trim(), { size, mono: true, code: lang, ...(o === undefined ? {} : { o }) }),
            d.strike?.includes(i) ? line(`${id}-st${i}`, [x + 14 + indent * size * 0.6, row(i), x + 22 + l.length * size * 0.6, row(i)], { c: "bad", sw: 2 }) : null,
          ];
        }),
      ];
    },
  };
}

/** Items piled from the bottom up; the last one is the top of the stack. */
export function stack(id: string, opt: { x: number; base?: number; w?: number; h?: number; gap?: number; title?: string; size?: number }) {
  const { x, base = BODY.bottom - 6, w = 200, h = 40, gap = 5, title, size = 16 } = opt;
  const y = (i: number) => base - (i + 1) * h - i * gap;
  return {
    x,
    y,
    mid: (i: number) => y(i) + h / 2,
    draw(items: readonly (string | readonly [label: string, sub?: string, key?: string])[], d: { hot?: Sel; tone?: Tone; dim?: Sel } = {}): Draw[] {
      return [
        line(`${id}-base`, [x - 8, base + 3, x + w + 8, base + 3], { c: "line", sw: 2.5 }),
        title ? text(`${id}-title`, x + w / 2, base + 20, title, { size: 14, a: "m", c: "muted", wt: 600 }) : null,
        items.map((it, i) => {
          const [label, sub, key] = typeof it === "string" ? [it] : it;
          const c = toneOf(d.hot, i, d.tone);
          return box(`${id}.${key ?? i}`, x, y(i), w, h, label, { size, ...(sub ? { sub, subSize: 12.5 } : {}), ...(c ? { c } : {}), ...(toneOf(d.dim, i) ? { o: 0.35 } : {}) });
        }),
      ];
    },
  };
}

/* ---------- Time ---------- */

/** Horizontal lanes over a shared time axis: requests, sessions, windows, schedules. */
export function lanes(id: string, opt: { t: readonly [number, number]; lanes: readonly string[]; x?: number; y?: number; w?: number; lh?: number; labelW?: number; size?: number }) {
  const { t, y = BODY.y + 30, lh = 58, labelW = 120, size = 14 } = opt;
  const x = opt.x ?? BODY.x + labelW;
  const w = opt.w ?? BODY.right - x;
  const px = (v: number) => x + ((v - t[0]) / (t[1] - t[0])) * w;
  const mid = (lane: number) => y + lane * lh + lh / 2;
  const bottom = y + opt.lanes.length * lh;
  return {
    px,
    mid,
    bottom,
    x,
    w,
    base(ticks: readonly (number | readonly [number, string])[] = []): Draw[] {
      return [
        opt.lanes.map((l, i) => [text(`${id}-l${i}`, x - 14, mid(i), l, { size, wt: 600, a: "e", w: labelW - 14, va: "mid", lh: 18 }), line(`${id}-r${i}`, [x, mid(i), x + w, mid(i)], { c: "hair", sw: 1.5 })]),
        ticks.length ? line(`${id}-axis`, [x, bottom, x + w, bottom], { c: "line", sw: 1.5 }) : null,
        ticks.map((v, i) => {
          const [at, label] = typeof v === "number" ? [v, num(v)] : v;
          return [line(`${id}-k${i}`, [px(at), bottom, px(at), bottom + 5], { c: "line", sw: 1.5 }), text(`${id}-kt${i}`, px(at), bottom + 17, label, { size: 13, a: "m", c: "muted" })];
        }),
      ];
    },
    span(key: string, lane: number, from: number, to: number, label = "", d: { c?: Tone; look?: Look; h?: number; o?: number; size?: number; dy?: number } = {}): Draw[] {
      const h = d.h ?? Math.min(36, lh - 16);
      return box(`${id}-s${key}`, px(from), mid(lane) - h / 2 + (d.dy ?? 0), Math.max(2, px(to) - px(from)), h, label, { size: d.size ?? 14, r: 7, c: d.c ?? "brand", look: d.look ?? "soft", ...(d.o === undefined ? {} : { o: d.o }) });
    },
    event(key: string, lane: number, at: number, label = "", d: { c?: Tone; dy?: number; r?: number; o?: number; size?: number; look?: Look } = {}): Draw[] {
      const op = d.o === undefined ? {} : { o: d.o };
      return [circle(`${id}-e${key}`, px(at), mid(lane), d.r ?? 8, { c: d.c ?? "brand", look: d.look ?? "solid", ...op }), label ? text(`${id}-et${key}`, px(at), mid(lane) + (d.dy ?? -20), label, { size: d.size ?? 13, a: "m", wt: 600, ...op }) : null];
    },
    cursor(at: number, label = "", c: Tone = "accent", key = "cur"): Draw[] {
      return [line(`${id}-${key}`, [px(at), y - 6, px(at), bottom], { c, sw: 2.5 }), label ? text(`${id}-${key}t`, px(at), y - 18, label, { size: 14, a: "m", wt: 600, c }) : null];
    },
    message(key: string, from: readonly [lane: number, at: number], to: readonly [lane: number, at: number], label = "", d: { c?: Tone; dash?: boolean; o?: number } = {}): Draw[] {
      const y1 = mid(from[0]);
      const y2 = mid(to[0]);
      const dir = Math.sign(y2 - y1);
      return line(`${id}-m${key}`, [px(from[1]), y1 + dir * 10, px(to[1]), y2 - dir * 10], { c: d.c ?? "brand", arrow: true, sw: 2.25, ...(d.dash ? { dash: true } : {}), ...(label ? { label, lc: d.c ?? "brand", ldy: 0, ldx: 8 + textWidth(label, 14, 500) / 2 } : {}), ...(d.o === undefined ? {} : { o: d.o }) });
    },
  };
}

/* ---------- Crowds of dots ---------- */

/** A population of dots, for sampling, rates, classes and clusters. Dots keep their identity when they move. */
export function crowd(id: string, n: number, opt: { x?: number; y?: number; cols: number; gap?: number; r?: number }) {
  const { cols, gap = 22, r = 7 } = opt;
  const x = opt.x ?? BODY.cx - ((cols - 1) * gap) / 2;
  const y = opt.y ?? BODY.y + 40;
  const home = (i: number): [number, number] => [x + (i % cols) * gap, y + Math.floor(i / cols) * gap];
  return {
    home,
    draw(d: { tone?: (i: number) => Tone; at?: (i: number) => readonly [number, number]; show?: (i: number) => boolean; o?: (i: number) => number; r?: number; hollow?: (i: number) => boolean } = {}): Draw[] {
      return range(0, n - 1).map((i) => {
        if (d.show && !d.show(i)) return null;
        const [cx, cy] = d.at?.(i) ?? home(i);
        const c = d.tone?.(i) ?? "muted";
        const o = d.o?.(i);
        const base = dot(`${id}.${i}`, cx, cy, d.r ?? r, c, o);
        return d.hollow?.(i) ? { ...base, fill: "surface" as const, stroke: c, sw: 2 } : base;
      });
    },
  };
}

/** A container that fills up: budgets, buckets, utilization. */
export function tank(id: string, x: number, y: number, w: number, h: number, level: number, opt: { c?: Tone; label?: string; value?: string; horizontal?: boolean } = {}): Draw[] {
  const { c = "brand", label, value, horizontal } = opt;
  const v = clamp(level);
  const fill = horizontal ? rect(`${id}-f`, x + 3, y + 3, (w - 6) * v, h - 6, { c, look: "solid", r: 5, fo: 0.85 }) : rect(`${id}-f`, x + 3, y + 3 + (h - 6) * (1 - v), w - 6, (h - 6) * v, { c, look: "solid", r: 5, fo: 0.85 });
  return [
    rect(id, x, y, w, h, { r: 8, stroke: "line", fill: "surface", sw: 1.75 }),
    fill,
    label ? text(`${id}-l`, x + w / 2, y + h + 17, label, { size: 14, a: "m", wt: 600, w: Math.max(w + 40, 120) }) : null,
    value ? text(`${id}-v`, horizontal ? x + w + 12 : x + w / 2, horizontal ? y + h / 2 : y - 15, value, { size: 16, a: horizontal ? "s" : "m", wt: 700 }) : null,
  ];
}
