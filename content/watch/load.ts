/**
 * Loads one file of storyboards on demand, so a lesson page only downloads the
 * animation code for its own film. Films hold functions, which is why they are
 * loaded here instead of being passed from the server as props.
 */
import type { Film } from "@/lib/watch/types";
import type { FilmFile } from "./index";

const LOADERS: Record<FilmFile, () => Promise<readonly Film[]>> = {
  foundations: () => import("./foundations").then((m) => m.foundations),
  "dsa-a": () => import("./dsa-a").then((m) => m.dsaA),
  "dsa-b": () => import("./dsa-b").then((m) => m.dsaB),
  "stats-a": () => import("./stats-a").then((m) => m.statsA),
  "stats-b": () => import("./stats-b").then((m) => m.statsB),
  "stats-c": () => import("./stats-c").then((m) => m.statsC),
  sql: () => import("./sql").then((m) => m.sql),
  analytics: () => import("./analytics").then((m) => m.analytics),
  "ml-a": () => import("./ml-a").then((m) => m.mlA),
  "ml-b": () => import("./ml-b").then((m) => m.mlB),
  "ml-c": () => import("./ml-c").then((m) => m.mlC),
  "deep-learning": () => import("./deep-learning").then((m) => m.deepLearning),
  "genai-a": () => import("./genai-a").then((m) => m.genaiA),
  "genai-b": () => import("./genai-b").then((m) => m.genaiB),
  "system-design": () => import("./system-design").then((m) => m.systemDesign),
  "data-engineering": () => import("./data-engineering").then((m) => m.dataEngineering),
  cloud: () => import("./cloud").then((m) => m.cloud),
  career: () => import("./career").then((m) => m.career),
};

export async function loadFilm(file: FilmFile, slug: string): Promise<Film> {
  const film = (await LOADERS[file]()).find((f) => f.slug === slug);
  if (!film) throw new Error(`No animated lesson for ${slug}`);
  return film;
}
