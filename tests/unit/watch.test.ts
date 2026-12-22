import { describe, expect, it } from "vitest";
import { curriculum } from "@/content";
import { FILM_FILES, filmFileOf, films, getFilm, type FilmFile } from "@/content/watch";
import { loadFilm } from "@/content/watch/load";
import { categoryOf } from "@/lib/curriculum";
import { defaultProgress, ProgressSchema } from "@/lib/progress/schema";
import { codeLanguage, composeLesson, filmTopic } from "@/lib/watch/compose";
import { lessonProblems } from "@/lib/watch/inspect";
import { textWidth } from "@/lib/watch/measure";
import { pickVoices, speakable, speechBudgetMs } from "@/lib/watch/speech";
import { beatIndexAt, pictureAt, sceneIndexOf, settleMs } from "@/lib/watch/timeline";

const lessons = curriculum.topics.map((t) => ({ topic: t, film: getFilm(t.slug)!, lesson: composeLesson(filmTopic(t, categoryOf(t.domain).label), getFilm(t.slug)!) }));

describe("animated lesson registry", () => {
  it("has exactly one film for every topic and none for unknown topics", () => {
    const slugs = films.map((f) => f.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(slugs)).toEqual(new Set(curriculum.topics.map((t) => t.slug)));
    for (const t of curriculum.topics) expect(filmFileOf(t.slug), t.slug).toBeDefined();
  });

  it("loads every film file on demand with the same storyboards", async () => {
    for (const [file, list] of Object.entries(FILM_FILES) as [FilmFile, readonly { slug: string }[]][]) {
      for (const { slug } of list) expect((await loadFilm(file, slug)).slug).toBe(slug);
    }
    await expect(loadFilm("career", "not-a-topic")).rejects.toThrow(/No animated lesson/);
  });
});

describe("film scripts", () => {
  it("give every film a three-part map, two to four worked scenes, a fair checkpoint and three takeaways", () => {
    for (const f of films) {
      expect(f.map, f.slug).toHaveLength(3);
      expect(f.keep, f.slug).toHaveLength(3);
      expect(f.scenes.length, f.slug).toBeGreaterThanOrEqual(2);
      expect(f.scenes.length, f.slug).toBeLessThanOrEqual(4);
      expect(f.check.options, f.slug).toHaveLength(3);
      expect(f.check.answer, f.slug).toBeGreaterThanOrEqual(0);
      expect(f.check.answer, f.slug).toBeLessThan(3);
      expect(new Set(f.check.options).size, f.slug).toBe(3);
      expect(f.spot.see.length, f.slug).toBeGreaterThan(0);
      expect(f.spot.how.length, f.slug).toBeGreaterThan(0);
    }
  });

  it("compose into the fixed chapter order with every frame inside the stage", () => {
    for (const { topic, film, lesson } of lessons) {
      const kinds = ["title", "story", ...film.scenes.map(() => "how"), "theory", "pattern", "tradeoffs", "pitfall", "interview", "check", "recap"];
      expect(lesson.scenes.map((s) => s.kind), topic.slug).toEqual(kinds);
      expect(lessonProblems(lesson), topic.slug).toEqual([]);
    }
  });

  it("keep slides and narration free of em dashes and placeholder text", () => {
    for (const { topic, lesson } of lessons) {
      const body = JSON.stringify(lesson);
      expect(body.includes("\u2014"), topic.slug).toBe(false);
      expect(/lorem ipsum/i.test(body) || /\b(TODO|TBD)\b/.test(body), topic.slug).toBe(false);
    }
  });
});

describe("lesson timeline", () => {
  const { lesson } = lessons[0]!;

  it("lays beats end to end so the runtime is their sum", () => {
    let clock = 0;
    for (const b of lesson.beats) {
      expect(b.start).toBe(clock);
      expect(b.ms).toBeGreaterThan(0);
      clock += b.ms;
    }
    expect(lesson.ms).toBe(clock);
  });

  it("finds the beat and chapter for any moment", () => {
    expect(beatIndexAt(lesson, 0)).toBe(0);
    expect(beatIndexAt(lesson, lesson.ms - 1)).toBe(lesson.beats.length - 1);
    for (const [i, s] of lesson.scenes.entries()) {
      expect(beatIndexAt(lesson, s.start)).toBe(s.firstBeat);
      expect(sceneIndexOf(lesson, s.firstBeat)).toBe(i);
    }
  });

  it("settles each beat on its last picture and never animates with reduced motion", () => {
    for (const b of lesson.beats) {
      const settled = pictureAt(lesson, b.start + settleMs(b) + 1);
      expect(settled.moving).toBe(false);
      expect(settled.marks).toBe(b.frames[b.frames.length - 1]);
      expect(pictureAt(lesson, b.start + 1, true).moving).toBe(false);
    }
  });
});

describe("narration and measurement", () => {
  it("spells out symbols and abbreviations for the speech engine", () => {
    expect(speakable("p95 fell from 120 ms to 80ms, 5% of USD 1,200 \u2192 O(n log n), e.g. caching vs. sharding")).toBe(
      "p 95 fell from 120 milliseconds to 80 milliseconds, 5 percent of 1,200 dollars to O of n log n, for example caching versus sharding",
    );
    expect(speakable("\u22123 \u2264 x \u2265 2 \u2248 4 \u00d7 2 \u00f7 1, i.e. fine")).toBe("minus 3 at most x at least 2 about 4 times 2 divided by 1, that is fine");
  });

  it("gives speech a longer budget at slower rates", () => {
    const line = "Every window keeps its sum, so each step costs one add and one subtract.";
    expect(speechBudgetMs(line, 0.75)).toBeGreaterThan(speechBudgetMs(line, 1.5));
    expect(speechBudgetMs("", 1)).toBe(4000);
  });

  it("starts with a natural on-device voice, whatever the browser calls default", () => {
    const voice = (name: string, lang: string, extra: Partial<SpeechSynthesisVoice> = {}) => ({ name, lang, voiceURI: name, localService: true, default: false, ...extra }) as SpeechSynthesisVoice;
    const names = (voices: SpeechSynthesisVoice[]) => pickVoices(voices).map((v) => v.name);
    // Safari: every voice is local and default, some come in two sizes, and joke voices sort first by name.
    const safari = [
      voice("Albert", "en-US", { default: true, voiceURI: "com.apple.speech.synthesis.voice.Albert" }),
      voice("Daniel", "en-GB", { default: true, voiceURI: "com.apple.voice.compact.en-GB.Daniel" }),
      voice("Samantha", "en-US", { default: true, voiceURI: "com.apple.voice.super-compact.en-US.Samantha" }),
      voice("Samantha", "en-US", { default: true, voiceURI: "com.apple.voice.compact.en-US.Samantha" }),
      voice("Thomas", "fr-FR", { default: true }),
    ];
    expect(names(safari)).toEqual(["Samantha", "Daniel", "Albert"]);
    expect(pickVoices(safari)[0]?.voiceURI).toBe("com.apple.voice.compact.en-US.Samantha");
    expect(names([...safari, voice("Zoe", "en-US", { default: true, voiceURI: "com.apple.voice.premium.en-US.Zoe" })])[0]).toBe("Zoe");
    // Chrome: one default, and remote voices only when the device has none.
    const remote = voice("Google US English", "en-US", { localService: false });
    expect(names([remote, voice("Samantha", "en-US"), voice("Daniel", "en-GB", { default: true })])).toEqual(["Daniel", "Samantha", "Google US English"]);
    expect(names([remote, voice("Fred", "en-US")])).toEqual(["Fred", "Google US English"]);
  });

  it("measures digits at one tabular width, as the stage draws them", () => {
    expect(textWidth("1111", 20)).toBeCloseTo(textWidth("8888", 20));
    expect(textWidth("1111", 20, 600)).toBeCloseTo(textWidth("0000", 20, 600));
    expect(textWidth("1", 1000)).toBeCloseTo(648);
  });

  it("labels pattern code by language", () => {
    expect(codeLanguage(["SELECT user_id,", "  SUM(amount) OVER (PARTITION BY user_id)"])).toBe("sql");
    expect(codeLanguage(["fit <- glm(y ~ x, family = binomial)"])).toBe("r");
    expect(codeLanguage(["def window(xs, k):", "    return sum(xs[:k])"])).toBe("python");
  });
});

describe("watch progress", () => {
  it("reads an export saved before animated lessons existed", () => {
    const old = structuredClone(defaultProgress("2026-01-05")) as unknown as { watched?: unknown; settings: Record<string, unknown> };
    delete old.watched;
    delete old.settings.narration;
    delete old.settings.lessonSpeed;
    delete old.settings.autoplayNext;
    const parsed = ProgressSchema.parse(old);
    expect(parsed.watched).toEqual({});
    expect(parsed.settings).toMatchObject({ narration: true, lessonSpeed: 1, autoplayNext: true });
  });

  it("rejects a lesson speed outside the player's range", () => {
    const p = defaultProgress("2026-01-05");
    expect(ProgressSchema.safeParse({ ...p, settings: { ...p.settings, lessonSpeed: 3 } }).success).toBe(false);
    expect(ProgressSchema.safeParse({ ...p, watched: { "sliding-window": { position: 1000, duration: 9000, done: false, updatedAt: "2026-01-05T10:00:00.000Z" } } }).success).toBe(true);
  });
});
