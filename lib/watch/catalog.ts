/**
 * The animated lessons as pages see them: composed lessons, runtimes, transcripts
 * and small serializable summaries for client components. Server-side only,
 * because it imports every storyboard.
 */
import { categoryOf, type CategoryId, type Role, type Topic } from "@/lib/curriculum";
import { topicHref } from "@/lib/catalog";
import { curriculum } from "@/lib/site";
import { filmFileOf, getFilm, type FilmFile } from "@/content/watch";
import { composeLesson, filmTopic, type FilmTopic } from "./compose";
import { watchHref } from "./href";
import { lastFrame } from "./timeline";
import type { Film, Lesson, Mark, SceneKind } from "./types";

export { watchHref };

const cache = new Map<string, Lesson>();

export function filmFor(t: Topic): Film {
  const film = getFilm(t.slug);
  if (!film) throw new Error(`No animated lesson for ${t.slug}`);
  return film;
}

export function playerTopic(t: Topic): FilmTopic {
  return filmTopic(t, categoryOf(t.domain).label);
}

export function lessonFor(t: Topic): Lesson {
  let lesson = cache.get(t.slug);
  if (!lesson) {
    lesson = composeLesson(playerTopic(t), filmFor(t));
    cache.set(t.slug, lesson);
  }
  return lesson;
}

export type WatchSummary = {
  slug: string;
  title: string;
  hook: string;
  href: string;
  topicHref: string;
  category: CategoryId;
  categoryLabel: string;
  roles: Role[];
  week: number;
  ms: number;
  chapters: number;
  file: FilmFile;
};

export function watchSummary(t: Topic): WatchSummary {
  const lesson = lessonFor(t);
  const category = categoryOf(t.domain);
  return {
    slug: t.slug,
    title: t.title,
    hook: lesson.hook,
    href: watchHref(t.slug),
    topicHref: topicHref(t),
    category: category.id,
    categoryLabel: category.label,
    roles: t.roles,
    week: Number(t.id.slice(1, 3)),
    ms: lesson.ms,
    chapters: lesson.scenes.length,
    file: filmFileOf(t.slug)!,
  };
}

/** Every lesson in roadmap order. */
export const watchList = (): WatchSummary[] => curriculum.topics.map(watchSummary);

export type TranscriptScene = { key: string; kind: SceneKind; title: string; start: number; lines: string[] };

/** What the narrator says, scene by scene. The think pauses have no words and are left out. */
export function transcriptOf(lesson: Lesson): TranscriptScene[] {
  return lesson.scenes.map((s) => ({ key: s.key, kind: s.kind, title: s.title, start: s.start, lines: s.beats.map((b) => b.say).filter(Boolean) }));
}

/** The settled picture at the end of a scene, for posters and slide thumbnails. */
export const sceneFrame = (lesson: Lesson, scene: number): Mark[] => lastFrame(lesson.beats[lesson.scenes[scene]!.firstBeat + lesson.scenes[scene]!.beats.length - 1]!);

/** The next lesson to offer at the end card: the next one in the same category, or the next one in the roadmap. */
export function nextAfter(t: Topic): { slug: string; title: string } | null {
  const all = curriculum.topics;
  const i = all.indexOf(t);
  const cat = categoryOf(t.domain).id;
  const next = all.slice(i + 1).find((x) => categoryOf(x.domain).id === cat) ?? all[i + 1] ?? null;
  return next ? { slug: next.slug, title: next.title } : null;
}

/** "6 min", from milliseconds. */
export const runtimeLabel = (ms: number) => `${Math.max(1, Math.round(ms / 60000))} min`;
