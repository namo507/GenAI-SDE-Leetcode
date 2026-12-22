"use client";

import { memo, useMemo } from "react";
import { Printer } from "lucide-react";
import { lastFrame, minutesLabel } from "@/lib/watch/timeline";
import { SCENE_KIND_LABELS, type Lesson } from "@/lib/watch/types";
import { Stage } from "./Stage";

/**
 * The lesson as a slide deck: one slide per chapter, its settled picture and the
 * narration as speaker notes. Printing the page prints this deck as a handout.
 */
export const SlideDeck = memo(function SlideDeck({ lesson, title, onJump }: { lesson: Lesson | null; title: string; onJump: (scene: number) => void }) {
  const slides = useMemo(
    () =>
      lesson?.scenes.map((s) => ({
        key: s.key,
        title: s.title,
        kind: s.kind,
        start: s.start,
        marks: lastFrame(s.beats[s.beats.length - 1]!),
        notes: s.beats.map((b) => b.say).filter(Boolean),
      })) ?? [],
    [lesson],
  );
  return (
    <section className="tp-handout grid gap-4" aria-labelledby="deck-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="grid gap-1">
          <h2 id="deck-title" className="t-heading">
            Slides and speaker notes
          </h2>
          <p className="t-body-sm tp-muted tp-handout__hint">Each chapter as a slide, with what the narrator says. Select a slide to play from there, or print the deck as a handout.</p>
          <p className="t-caption tp-handout__print-title">{title}</p>
        </div>
        <button type="button" className="tp-btn tp-btn--secondary tp-btn--sm tp-handout__hint" onClick={() => window.print()} disabled={!lesson}>
          <Printer className="tp-icon" aria-hidden />
          Print handout
        </button>
      </div>
      {slides.length === 0 ? (
        <p className="t-body-sm tp-muted">Loading the slides.</p>
      ) : (
        <ol className="tp-deck">
          {slides.map((s, i) => (
            <li key={s.key} className="tp-deck__slide">
              <button type="button" className="tp-deck__thumb" onClick={() => onJump(i)} aria-label={`Play from chapter ${i + 1}: ${s.title}`}>
                <Stage marks={s.marks} />
              </button>
              <div className="grid gap-1">
                <p className="t-caption tp-muted">
                  {i + 1}. {SCENE_KIND_LABELS[s.kind]} · {minutesLabel(s.start)}
                </p>
                <h3 className="t-subheading">{s.title}</h3>
                <div className="tp-deck__print-notes">
                  {s.notes.map((line, k) => (
                    <p key={k} className="t-body-sm">
                      {line}
                    </p>
                  ))}
                </div>
                <details className="tp-deck__notes">
                  <summary className="cursor-pointer t-label">Speaker notes</summary>
                  <div className="grid gap-2 pt-2">
                    {s.notes.map((line, k) => (
                      <p key={k} className="t-body-sm">
                        {line}
                      </p>
                    ))}
                  </div>
                </details>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
});
