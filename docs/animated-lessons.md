# Animated lessons

Every one of the 124 topics has a narrated, animated lesson at `/watch/[slug]`. A lesson plays like a short explainer video, but it is drawn live in the browser from a storyboard, so it stays sharp at any size, follows the site theme, can be paused on any beat, and is fully readable as text.

- `/watch` is the library: continue watching, the next lesson in the roadmap, search, and filters by category, role and status, with "Play all" per category.
- `/watch/[slug]` is the player, plus chapters, a checkpoint question, slides with speaker notes, a printable handout, the full transcript and links to the written lesson, practice and experiments.
- `/watch/patterns` is the pattern finder: for every topic, the signals in a problem that should bring it to mind, the tool to reach for and the steps or code to apply it.

Today the films add up to about 13 hours across 1,483 chapters and 4,359 narrated beats. Run `npm run validate` for the current counts.

## What a lesson contains

`lib/watch/compose.ts` builds every lesson in the same chapter order. Only the worked scenes are written by hand for each topic; the other chapters are drawn from the topic's own content, so the film and the written lesson never disagree.

| Chapter | Source |
| --- | --- |
| Title and the question the film answers | `film.hook` |
| Think of it like this: the analogy, and where it stops working | `film.map`, `topic.eli5` |
| Two to four worked scenes with real numbers | `film.scenes` |
| The idea, stated precisely | `topic.senior` definition, invariants and complexity |
| When should this come to mind? | `film.spot` (also feeds the pattern finder) |
| Choosing between the options | `topic.senior.tradeoffs` |
| The mistake that looks right | the topic's incorrect implementation, or its failure modes |
| A strong answer, one sentence at a time | `topic.senior.interviewAnswer` |
| Try it before you see the answer | `film.check`, with a pause to think |
| What to remember | `film.keep` |

## Files

| Path | Role |
| --- | --- |
| `content/watch/*.ts` | The storyboards, grouped by subject (18 files). `content/watch/index.ts` is the registry; `content/watch/load.ts` loads one file on demand for the player |
| `lib/watch/types.ts` | `Film`, `SceneSpec`, `Beat`, marks and the composed `Lesson` |
| `lib/watch/kit.ts` | Drawing builders on a 960 × 540 stage: `text`, `rich`, `box`, `chip`, `cells`, `table`, `matrix`, `bars`, `plot`, `graph`, `cards`, `bullets`, `code`, `lanes`, `crowd` and more |
| `lib/watch/compose.ts` | Turns a topic and its film into a lesson with fixed chapters |
| `lib/watch/timeline.ts` | Beat timing, the picture at any moment, morphing between pictures and reduced-motion frames |
| `lib/watch/measure.ts` | Text measurement without a DOM, using the site's Inter metrics and tabular digits |
| `lib/watch/inspect.ts` | The stage lint described below |
| `lib/watch/speech.ts` | Spoken forms of symbols and abbreviations, voice choice and the speech time budget |
| `lib/watch/catalog.ts` | Server-side summaries, transcripts, poster frames and "up next" |
| `components/watch/` | `Stage` (SVG renderer, works on the server), `WatchLesson` (player), `SlideDeck`, `FilmCheck`, `FilmPoster`, `WatchLibrary`, `PatternFinder` |
| `design-system/watch.css` | Stage, player, deck, poster and print styles |

## Writing a film

A film is a plain object. Each worked scene returns beats: one sentence or two of narration and the picture that goes with it.

```ts
const slidingWindow: Film = {
  slug: "sliding-window",
  hook: "How do you find the longest stretch without a repeat while reading the string only once?",
  map: [
    ["The cardboard tube", "The window from start to i", "ScanLine"],
    ["Pulling the left edge past a repeat", "start = last[ch] + 1", "ArrowRight"],
    ["The longest tube so far", "The best length", "Trophy"],
  ],
  scenes: [
    scene("Stretch right, jump left", () => {
      const a = cells("s", [..."pwwkew"], { y: 190, cell: 76, gap: 10, size: 28, index: true });
      return [
        ["The right edge moves one letter at a time.", steps(a.draw({ hot: [0] }), a.draw({ hot: [0, 1] }))],
        ["The next letter is w again, so the window now contains a repeat.", a.draw({ hot: [0, 1, 2], dim: [] })],
      ];
    }),
    // two to four scenes in all
  ],
  spot: { see: ["contiguous run", "longest or shortest"], use: "A sliding window", how: ["grow the right edge", "shrink the left edge while invalid"] },
  check: { q: "…", options: ["…", "…", "…"], answer: 1, why: "…" },
  keep: ["…", "…", "…"],
};
```

- A picture is a drawing (marks and arrays of marks), `steps(a, b, c)` for pictures shown in turn during one beat, or `sweep((u) => drawing)` for continuous motion. Marks with the same `id` glide from one picture to the next.
- A beat with empty narration is a pause to think; it lasts six seconds.
- Narration runs at about 2.6 words a second, so a beat lasts as long as its sentence plus a short tail. Write for the ear: short sentences, real numbers, and say what the picture shows.
- Keep numbers honest. Work examples through so every number on screen follows from the ones before it; a reviewer should be able to recompute each slide.
- Write captions to be read. `speakable()` turns `p95`, `O(n log n)`, `USD 40`, `%`, `ms` and math symbols into words for the voice only.
- Use the shared builders instead of raw coordinates where you can; they size chips, wrap text and place labels with the same metrics the lint uses.
- Icons come from `lib/watch/icon-names.ts`. Add a lucide icon name there and in `components/watch/icons.ts` before using it.
- House style applies: no em dashes, they/them for people, and no placeholder text.

Register a new film by adding it to its subject file's exported array. `content/watch/index.ts` picks it up; a new subject file also needs an entry in `FILM_FILES` and in `content/watch/load.ts`.

## Quality gates

- **Stage lint** (`lib/watch/inspect.ts`), run for every beat by `npm run validate` and the unit tests. It fails a lesson when text leaves the stage, is smaller than 12 px, overlaps other text, or is wider or taller than the box it sits in; when a box, circle or line leaves the stage; when a value is not a number; when two marks share an id; and when narration is too short to explain anything or contains an em dash. It samples the start, middle and end of moving beats and every picture of stepped beats.
- **Registry and shape** (`tests/unit/watch.test.ts`): exactly one film per topic, every film file loads on demand, three map pairs, three takeaways, two to four worked scenes, a checkpoint with three distinct options and a valid answer, the fixed chapter order, timeline arithmetic, reduced-motion frames, spoken forms and tabular digit widths.
- **Browser checks** (`tests/e2e/watch.spec.ts` and the shared route list): library filters, play, pause, chapter and beat navigation, saved position, slide jumps, the checkpoint attempt, the transcript and the pattern finder, plus axe WCAG 2.2 AA in light and dark and the responsive sweep on `/watch`, two players and `/watch/patterns`.

To review a film by eye, open it, pause, and step with the arrow keys: each beat settles on its final picture when paused.

## Player behavior

- **Narration** uses the browser's Web Speech voices. English voices that run on the device are preferred, so narration works offline and is not sent anywhere; when the device has none, other English voices are used, and when there is no speech engine the lesson plays to captions alone. While a sentence is still being spoken the picture holds on its last frame, and a watchdog moves on if the voice never starts or runs far past its time budget.
- **Captions** highlight the current word, from the voice's word events when it sends them and from the clock otherwise.
- **Keyboard**: Space or K plays and pauses, Left and Right step through beats, Shift with an arrow changes chapter, Home restarts, C toggles captions, M the voice and F full screen. The position slider announces the time and chapter.
- **Reduced motion** (from the OS or Settings) shows each picture without morphing, and the end card does not count down to the next lesson.
- **Progress**: the position is saved every few seconds and on pause in `progress.watched`, so lessons resume where you left them, show progress in the library, are marked in the topics list and count in Settings. "Watched" stays set once a lesson is finished. Checkpoint answers are recorded as drill attempts on the topic, so they feed mastery and calibration.
- **Settings**: narration on or off, lesson speed (0.75x to 1.5x) and the countdown to the next lesson. Exports from before these settings existed still import.
- **Printing** a lesson page prints the slide deck with its speaker notes as a handout.

## Performance

The player downloads only its own subject file of storyboards, through `content/watch/load.ts`. The title frame is rendered as static SVG at build time, so a lesson page shows its picture before any script runs; the slides appear once the storyboard file has loaded. Topic pages also carry a build-time frame from the first worked scene. Library posters are drawn only as they scroll into view.
