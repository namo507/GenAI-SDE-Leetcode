import { Fragment, memo } from "react";
import { tokenize } from "@/components/ui/CodeBlock";
import { H, W, clamp, pointAlong } from "@/lib/watch/kit";
import type { LineMark, Mark, Paint, PaintMix, TextMark } from "@/lib/watch/types";
import { STAGE_ICONS } from "./icons";

const PAINT: Record<Paint, string> = {
  ink: "var(--ink)",
  muted: "var(--ink-muted)",
  brand: "var(--brand)",
  accent: "var(--accent)",
  good: "var(--positive)",
  bad: "var(--critical)",
  violet: "var(--track-ai)",
  sky: "var(--track-platform)",
  "ink~": "var(--surface-sunken)",
  "muted~": "var(--surface-sunken)",
  "brand~": "var(--brand-soft)",
  "accent~": "var(--accent-soft)",
  "good~": "var(--positive-soft)",
  "bad~": "var(--critical-soft)",
  "violet~": "var(--stage-violet-soft)",
  "sky~": "var(--stage-sky-soft)",
  line: "var(--border-strong)",
  hair: "var(--border)",
  surface: "var(--surface)",
  sunken: "var(--surface-sunken)",
  bg: "var(--bg)",
  none: "transparent",
};
const css = (p: Paint | PaintMix | undefined): string => (p === undefined ? "none" : typeof p === "string" ? (p === "none" ? "none" : PAINT[p]) : `color-mix(in srgb, ${PAINT[p[1]]} ${(p[2] * 100).toFixed(1)}%, ${PAINT[p[0]]})`);
const n1 = (v: number) => Math.round(v * 10) / 10;
const SYNTAX = { keyword: "var(--syntax-keyword)", string: "var(--syntax-string)", number: "var(--syntax-number)", comment: "var(--syntax-comment)", function: "var(--syntax-function)" } as const;

/** A polyline as a path; `smooth` rounds it through its points (Catmull-Rom). */
function pathOf(p: readonly number[], smooth: boolean, closed: boolean): string {
  if (p.length < 4) return "";
  let d = `M${n1(p[0]!)} ${n1(p[1]!)}`;
  for (let i = 2; i < p.length; i += 2) {
    if (!smooth) {
      d += `L${n1(p[i]!)} ${n1(p[i + 1]!)}`;
      continue;
    }
    const x0 = p[i - 4] ?? p[i - 2]!;
    const y0 = p[i - 3] ?? p[i - 1]!;
    const x3 = p[i + 2] ?? p[i]!;
    const y3 = p[i + 3] ?? p[i + 1]!;
    d += `C${n1(p[i - 2]! + (p[i]! - x0) / 6)} ${n1(p[i - 1]! + (p[i + 1]! - y0) / 6)} ${n1(p[i]! - (x3 - p[i - 2]!) / 6)} ${n1(p[i + 1]! - (y3 - p[i - 1]!) / 6)} ${n1(p[i]!)} ${n1(p[i + 1]!)}`;
  }
  return closed ? `${d}Z` : d;
}

/** The arrowhead at the end of a line, and the line shortened so it does not poke through. */
function head(pts: readonly number[], sw: number, reverse = false): { tip: string; pts: number[] } | null {
  const p = reverse ? flip(pts) : [...pts];
  const n = p.length;
  if (n < 4) return null;
  const tx = p[n - 2]!;
  const ty = p[n - 1]!;
  const size = 6 + sw * 2;
  // Aim along the last stretch of the line, not only its final segment, so curves get a true direction.
  let k = n - 4;
  while (k > 0 && Math.hypot(tx - p[k]!, ty - p[k + 1]!) < size) k -= 2;
  const a = Math.atan2(ty - p[k + 1]!, tx - p[k]!);
  const at = (back: number, side: number) => `${n1(tx - back * Math.cos(a) + side * Math.sin(a))} ${n1(ty - back * Math.sin(a) - side * Math.cos(a))}`;
  p[n - 2] = tx - size * 0.7 * Math.cos(a);
  p[n - 1] = ty - size * 0.7 * Math.sin(a);
  return { tip: `M${n1(tx)} ${n1(ty)}L${at(size, size * 0.52)}L${at(size, -size * 0.52)}Z`, pts: reverse ? flip(p) : p };
}
function flip(p: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i]!, p[i + 1]!);
  return out;
}

function Line({ m }: { m: LineMark }) {
  const drawn = m.drawn ?? 1;
  let pts = m.pts;
  const tips: string[] = [];
  if (m.arrow) {
    const end = head(pts, m.sw);
    if (end) {
      pts = end.pts;
      tips.push(end.tip);
    }
    if (m.arrow === "both") {
      const start = head(pts, m.sw, true);
      if (start) {
        pts = start.pts;
        tips.push(start.tip);
      }
    }
  }
  const stroke = css(m.stroke);
  return (
    <g opacity={m.o}>
      <path
        d={pathOf(pts, Boolean(m.smooth), Boolean(m.closed))}
        fill={m.fill ? css(m.fill) : "none"}
        fillOpacity={m.fill ? m.fo : undefined}
        stroke={m.sw ? stroke : "none"}
        strokeWidth={m.sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        {...(drawn < 1 ? { pathLength: 1, strokeDasharray: `${drawn.toFixed(3)} 1` } : m.dash ? { strokeDasharray: m.dash } : {})}
      />
      {tips.map((d, i) => (
        <path key={i} d={d} fill={stroke} opacity={clamp((drawn - 0.85) / 0.15)} />
      ))}
    </g>
  );
}

function Words({ m }: { m: TextMark }) {
  return (
    <text x={n1(m.x)} y={n1(m.y)} fontSize={n1(m.size)} fontWeight={m.weight} textAnchor={m.anchor} fill={css(m.fill)} opacity={m.o} className={m.mono ? "tp-stage__mono" : undefined} xmlSpace="preserve">
      {m.code
        ? tokenize(m.text, m.code).map((t, i) =>
            t.type === "plain" ? (
              <Fragment key={i}>{t.text}</Fragment>
            ) : (
              <tspan key={i} style={{ fill: SYNTAX[t.type] }}>
                {t.text}
              </tspan>
            ),
          )
        : m.text}
    </text>
  );
}

function Shape({ m, clock }: { m: Mark; clock: number | null }) {
  switch (m.k) {
    case "rect":
      return <rect x={n1(m.x)} y={n1(m.y)} width={n1(Math.max(0, m.w))} height={n1(Math.max(0, m.h))} rx={n1(m.r)} fill={css(m.fill)} fillOpacity={m.fo} stroke={css(m.stroke)} strokeWidth={m.sw} strokeDasharray={m.dash} opacity={m.o} />;
    case "circle":
      return <circle cx={n1(m.x)} cy={n1(m.y)} r={n1(Math.max(0, m.r))} fill={css(m.fill)} fillOpacity={m.fo} stroke={css(m.stroke)} strokeWidth={m.sw} opacity={m.o} />;
    case "text":
      return <Words m={m} />;
    case "line":
      return <Line m={m} />;
    case "icon": {
      const Icon = STAGE_ICONS[m.name];
      return (
        <g opacity={m.o}>
          <Icon x={n1(m.x)} y={n1(m.y)} size={n1(m.size)} color={css(m.fill)} aria-hidden />
        </g>
      );
    }
    case "pulse":
      if (clock === null) return null;
      return (
        <g opacity={m.o}>
          {Array.from({ length: m.count }, (_, i) => {
            const u = (clock / m.ms + i / m.count) % 1;
            const [x, y] = pointAlong(m.pts, u);
            return <circle key={i} cx={n1(x)} cy={n1(y)} r={5} fill={css(m.fill)} stroke="var(--surface)" strokeWidth={1.5} opacity={clamp(Math.min(u, 1 - u) * 8)} />;
          })}
        </g>
      );
  }
}

/** One picture. Pure SVG, so it renders the same on the server, in tests, in print and at any size. */
export const Stage = memo(function Stage({ marks, clock = null, label, className }: { marks: readonly Mark[]; clock?: number | null; label?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`tp-stage ${className ?? ""}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      {marks.map((m) => (
        <Shape key={m.id} m={m} clock={m.k === "pulse" ? clock : null} />
      ))}
    </svg>
  );
});
