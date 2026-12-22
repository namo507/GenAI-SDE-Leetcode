/**
 * Contracts for the animated lessons.
 *
 * A film is a storyboard for one topic. Every beat pairs one spoken line with
 * the picture that explains it. Pictures are plain data (marks with stable
 * ids), so the same storyboard can be played, scrubbed, printed as slides and
 * checked by unit tests without a browser.
 */
import type { IconName } from "./icon-names";

export const TONES = ["ink", "muted", "brand", "accent", "good", "bad", "violet", "sky"] as const;
export type Tone = (typeof TONES)[number];
/** A tone, its soft fill ("brand~"), or a neutral from the design system. Resolved to CSS by the stage. */
export type Paint = Tone | `${Tone}~` | "line" | "hair" | "surface" | "sunken" | "bg" | "none";
/** Two paints blended while a mark changes color. */
export type PaintMix = readonly [from: Paint, to: Paint, amount: number];

type Common = {
  /** Object constancy: a mark that keeps its id moves and recolors instead of being replaced. */
  id: string;
  /** Opacity, 0 to 1. */
  o?: number;
};

export type RectMark = Common & { k: "rect"; x: number; y: number; w: number; h: number; r: number; fill: Paint | PaintMix; fo?: number; stroke?: Paint | PaintMix; sw?: number; dash?: string };
export type CircleMark = Common & { k: "circle"; x: number; y: number; r: number; fill: Paint | PaintMix; fo?: number; stroke?: Paint | PaintMix; sw?: number };
export type TextMark = Common & {
  k: "text";
  x: number;
  /** Baseline of the line. */
  y: number;
  text: string;
  size: number;
  weight: 400 | 500 | 600 | 700;
  anchor: "start" | "middle" | "end";
  fill: Paint | PaintMix;
  mono?: boolean;
  /** Language for syntax colors. */
  code?: string;
};
export type LineMark = Common & {
  k: "line";
  /** Flat list of x, y pairs. */
  pts: number[];
  stroke: Paint | PaintMix;
  sw: number;
  dash?: string;
  arrow?: "end" | "both";
  /** Round the corners into a curve. */
  smooth?: boolean;
  closed?: boolean;
  fill?: Paint | PaintMix;
  fo?: number;
  /** 0 to 1: how much of the line has been drawn. Set by the player while a line enters. */
  drawn?: number;
};
export type IconMark = Common & { k: "icon"; x: number; y: number; size: number; name: IconName; fill: Paint | PaintMix };
/** Dots that travel along a path while the film plays: "data is moving". */
export type PulseMark = Common & { k: "pulse"; pts: number[]; fill: Paint | PaintMix; count: number; ms: number };

export type Mark = RectMark | CircleMark | TextMark | LineMark | IconMark | PulseMark;
/** Builders return nested lists and may skip parts with false or null. */
export type Draw = Mark | Draw[] | null | undefined | false;

/** What a beat shows: one picture, several in a row, or a continuous movement sampled over time. */
export type Picture = Draw | { steps: Draw[] } | { sweep: (u: number) => Draw; samples?: number };
export type Beat = readonly [say: string, show: Picture];

export type SceneSpec = { title: string; beats: () => Beat[] };

/** Three story elements and what each one stands for. */
export type StoryPair = readonly [story: string, idea: string, icon: IconName];

export type Film = {
  /** Topic slug. */
  slug: string;
  /** The question the film answers. */
  hook: string;
  map: readonly StoryPair[];
  scenes: readonly SceneSpec[];
  /** The reusable pattern: how to recognize it and what to do. */
  spot: { see: readonly string[]; use: string; how: readonly string[]; /** Show `how` as code. */ code?: boolean };
  check: { q: string; options: readonly string[]; answer: number; why: string };
  /** Short lines worth remembering. */
  keep: readonly string[];
};

export const SCENE_KINDS = ["title", "story", "how", "theory", "pattern", "tradeoffs", "pitfall", "interview", "check", "recap"] as const;
export type SceneKind = (typeof SCENE_KINDS)[number];
export const SCENE_KIND_LABELS: Record<SceneKind, string> = {
  title: "The question",
  story: "Picture it",
  how: "How it works",
  theory: "The theory",
  pattern: "Spot the pattern",
  tradeoffs: "Trade-offs",
  pitfall: "Watch out",
  interview: "Say it in an interview",
  check: "Check yourself",
  recap: "Recap",
};

export type LessonBeat = {
  say: string;
  frames: Mark[][];
  mode: "steps" | "sweep";
  /** Milliseconds at normal speed, and where the beat starts in the lesson. */
  ms: number;
  start: number;
  /** A deliberate pause for the learner to think, with no narration of its own. */
  think?: boolean;
};
export type LessonScene = { key: string; kind: SceneKind; title: string; start: number; ms: number; firstBeat: number; beats: LessonBeat[] };
export type Lesson = { slug: string; title: string; hook: string; scenes: LessonScene[]; beats: LessonBeat[]; ms: number };
