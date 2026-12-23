"use client";

import { memo, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import type { Film } from "@/lib/watch/types";
import { actions } from "@/lib/progress/store";
import { ConfidencePicker, confidenceLabel } from "@/components/practice/Confidence";

/** The lesson's checkpoint question, answered for real and recorded like any other practice attempt. */
export const FilmCheck = memo(function FilmCheck({ check, slug, topicId }: { check: Film["check"]; slug: string; topicId: string }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = choice === check.answer;
  const submit = () => {
    if (choice === null || confidence === null) return;
    actions.recordAttempt({ itemId: `watch-${slug}`, topicId, source: "drill", confidence, correct: choice === check.answer });
    setChecked(true);
  };
  const reset = () => {
    setChoice(null);
    setConfidence(null);
    setChecked(false);
  };
  const ready = choice !== null && confidence !== null;
  return (
    <section className="tp-card grid content-start gap-4" aria-labelledby="film-check">
      <div className="grid gap-1">
        <p className="t-label tp-muted">Check yourself</p>
        <h2 id="film-check" className="t-subheading">
          {check.q}
        </h2>
      </div>
      <fieldset className="grid gap-2" disabled={checked}>
        <legend className="tp-sr-only">Choose an answer</legend>
        {check.options.map((option, i) => (
          <label key={option} className={`tp-option${checked && i === check.answer ? " tp-option--right" : ""}${checked && i === choice && !correct ? " tp-option--wrong" : ""}`}>
            <input type="radio" name={`check-${slug}`} checked={choice === i} onChange={() => setChoice(i)} />
            <span className="t-body-sm">{option}</span>
          </label>
        ))}
      </fieldset>
      {!checked ? (
        <>
          <ConfidencePicker value={confidence} onChange={setConfidence} />
          <div>
            <button type="button" className="tp-btn tp-btn--primary" onClick={submit} disabled={!ready} aria-describedby={ready ? undefined : `check-need-${slug}`}>
              <Check className="tp-icon" aria-hidden />
              Check answer
            </button>
            {!ready && (
              <p id={`check-need-${slug}`} className="mt-2 t-caption tp-muted">
                Choose an answer and a confidence level first.
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-3" role="status">
          <p className="flex flex-wrap items-center gap-2">
            <span className={`tp-chip ${correct ? "tp-chip--positive" : "tp-chip--caution"}`}>{correct ? "Correct" : "Not quite"}</span>
            <span className="t-caption tp-muted">You said: {confidenceLabel(confidence ?? 0)}. Recorded in your practice history.</span>
          </p>
          <p className="prose-measure t-body-sm">{check.why}</p>
          <div>
            <button type="button" className="tp-btn tp-btn--ghost tp-btn--sm" onClick={reset}>
              <RotateCcw className="tp-icon" aria-hidden />
              Try again
            </button>
          </div>
        </div>
      )}
    </section>
  );
});
