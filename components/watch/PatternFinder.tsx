"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, CirclePlay } from "lucide-react";
import { CodeBlock } from "@/components/ui/CodeBlock";

export type PatternCard = {
  slug: string;
  title: string;
  href: string;
  topicHref: string;
  category: string;
  see: string[];
  use: string;
  how: string[];
  /** Set when `how` is code, with its language. */
  language: string | null;
};

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** Every lesson's "spot the pattern" card, searchable by the signals you notice in a problem. */
export function PatternFinder({ patterns, categories }: { patterns: PatternCard[]; categories: { id: string; label: string }[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const terms = words(query);
  const shown = patterns.filter((p) => {
    if (category !== "all" && p.category !== category) return false;
    if (!terms.length) return true;
    const hay = words(`${p.see.join(" ")} ${p.use} ${p.how.join(" ")} ${p.title}`);
    return terms.every((t) => hay.some((w) => w.startsWith(t)));
  });
  return (
    <div className="grid gap-8">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="tp-field">
          <label htmlFor="pattern-search" className="tp-field__label">
            What do you notice in the problem?
          </label>
          <input id="pattern-search" className="tp-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="contiguous, top k, many zeros, stale reads" />
        </div>
        <div className="tp-field">
          <label htmlFor="pattern-category" className="tp-field__label">
            Category
          </label>
          <select id="pattern-category" className="tp-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p role="status" className="t-caption tp-muted">
        {shown.length} of {patterns.length} patterns
      </p>
      {shown.length === 0 && <p className="t-body-sm tp-muted">No pattern matches every word. Try one signal at a time, such as &quot;sorted&quot; or &quot;leak&quot;.</p>}
      {categories.map((c) => {
        const list = shown.filter((p) => p.category === c.id);
        if (!list.length) return null;
        return (
          <section key={c.id} className="grid gap-4" aria-labelledby={`pc-${c.id}`}>
            <h2 id={`pc-${c.id}`} className="t-heading">
              {c.label}
            </h2>
            <ul className="grid gap-4 lg:grid-cols-2">
              {list.map((p) => (
                <li key={p.slug}>
                  <article className="tp-card tp-pattern h-full" aria-labelledby={`pt-${p.slug}`}>
                    <p className="t-caption tp-muted">{p.title}</p>
                    <div className="grid gap-1">
                      <p className="t-label">When you see</p>
                      <ul className="t-body-sm">
                        {p.see.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="grid gap-2">
                      <p className="t-label text-positive">Reach for</p>
                      <h3 id={`pt-${p.slug}`} className="t-subheading">
                        {p.use}
                      </h3>
                      {p.language ? (
                        <CodeBlock code={p.how.join("\n")} language={p.language} />
                      ) : (
                        <ol className="grid list-decimal gap-1 pl-5 t-body-sm">
                          {p.how.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ol>
                      )}
                    </div>
                    <div className="mt-auto flex flex-wrap items-center gap-3">
                      <Link className="tp-btn tp-btn--secondary tp-btn--sm" href={p.href}>
                        <CirclePlay className="tp-icon" aria-hidden />
                        Watch the lesson
                        <span className="tp-sr-only">: {p.title}</span>
                      </Link>
                      <Link className="tp-link inline-flex items-center gap-1 t-body-sm" href={p.topicHref}>
                        <BookOpen className="tp-icon" aria-hidden />
                        Read the topic
                        <span className="tp-sr-only">: {p.title}</span>
                      </Link>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
