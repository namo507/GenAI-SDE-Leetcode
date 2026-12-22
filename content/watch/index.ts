/**
 * Every storyboard, grouped by the file it lives in. Pages and tests import this
 * eagerly; the player loads a single file on demand through ./load.
 */
import type { Film } from "@/lib/watch/types";
import { analytics } from "./analytics";
import { career } from "./career";
import { cloud } from "./cloud";
import { dataEngineering } from "./data-engineering";
import { deepLearning } from "./deep-learning";
import { dsaA } from "./dsa-a";
import { dsaB } from "./dsa-b";
import { foundations } from "./foundations";
import { genaiA } from "./genai-a";
import { genaiB } from "./genai-b";
import { mlA } from "./ml-a";
import { mlB } from "./ml-b";
import { mlC } from "./ml-c";
import { sql } from "./sql";
import { statsA } from "./stats-a";
import { statsB } from "./stats-b";
import { statsC } from "./stats-c";
import { systemDesign } from "./system-design";

export const FILM_FILES = {
  foundations,
  "dsa-a": dsaA,
  "dsa-b": dsaB,
  "stats-a": statsA,
  "stats-b": statsB,
  "stats-c": statsC,
  sql,
  analytics,
  "ml-a": mlA,
  "ml-b": mlB,
  "ml-c": mlC,
  "deep-learning": deepLearning,
  "genai-a": genaiA,
  "genai-b": genaiB,
  "system-design": systemDesign,
  "data-engineering": dataEngineering,
  cloud,
  career,
} satisfies Record<string, readonly Film[]>;

export type FilmFile = keyof typeof FILM_FILES;

export const films: readonly Film[] = Object.values(FILM_FILES).flat();

const fileOf = new Map<string, FilmFile>(Object.entries(FILM_FILES).flatMap(([file, list]) => list.map((f) => [f.slug, file as FilmFile] as const)));

export const getFilm = (slug: string): Film | undefined => films.find((f) => f.slug === slug);
/** The file a film lives in, which is what the player needs to load it. */
export const filmFileOf = (slug: string): FilmFile | undefined => fileOf.get(slug);
