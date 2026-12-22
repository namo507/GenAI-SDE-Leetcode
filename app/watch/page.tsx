import type { Metadata } from "next";
import Link from "next/link";
import { Shapes } from "lucide-react";
import { CATEGORIES } from "@/lib/curriculum";
import { watchList } from "@/lib/watch/catalog";
import { PageHeader } from "@/components/ui/primitives";
import { WatchLibrary } from "@/components/watch/WatchLibrary";

export const metadata: Metadata = {
  title: "Animated lessons",
  description: "Every topic as a narrated, animated slide film: intuition, a worked mechanism with real numbers, theory, trade-offs, mistakes, an interview answer and a checkpoint.",
};

export default function WatchPage() {
  const items = watchList();
  const hours = items.reduce((n, it) => n + it.ms, 0) / 3_600_000;
  return (
    <>
      <PageHeader
        title="Animated lessons"
        eyebrow="Watch the idea move, then explain it"
        actions={
          <Link className="tp-btn tp-btn--secondary" href="/watch/patterns">
            <Shapes className="tp-icon" aria-hidden />
            Pattern finder
          </Link>
        }
      >
        Every topic as a narrated slide film. Each one builds the intuition, works the mechanism through with real numbers on screen, then covers the theory, trade-offs, mistakes and the answer to give in an interview.
      </PageHeader>
      <div className="grid gap-10">
        <section className="tp-card grid gap-4" aria-labelledby="format-title">
          <h2 id="format-title" className="t-heading">
            How every lesson is built
          </h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {[
              ["1. Picture it", "An everyday analogy, mapped onto the idea it stands for, and where the analogy stops working."],
              ["2. Watch it work", "Two to four animated scenes compute the real thing step by step, with every number on screen."],
              ["3. Make it stick", "The theory, the pattern to spot, trade-offs, common mistakes, an interview answer, a checkpoint and a recap."],
            ].map(([title, text]) => (
              <li key={title} className="grid gap-1">
                <h3 className="t-subheading text-brand">{title}</h3>
                <p className="t-body-sm tp-muted">{text}</p>
              </li>
            ))}
          </ol>
          <p className="t-caption tp-muted">
            {items.length} lessons, about {Math.round(hours)} hours in all. Narration uses the voices on your device and can be turned off. Every lesson has captions, chapters, a slide deck with speaker notes and a full transcript.
          </p>
        </section>
        <WatchLibrary items={items} categories={CATEGORIES.map((c) => ({ id: c.id, label: c.label, blurb: c.blurb }))} />
      </div>
    </>
  );
}
