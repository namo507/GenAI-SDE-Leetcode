"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CirclePlay, History } from "lucide-react";
import { ROLE_LABELS, ROLES, type Role } from "@/lib/curriculum";
import { useClientProgress } from "@/lib/progress/hooks";
import type { WatchSummary } from "@/lib/watch/catalog";
import { FilmPoster } from "./FilmPoster";

const AUTOPLAY_KEY = "techprep-os:autoplay";
const minutes = (ms: number) => `${Math.max(1, Math.round(ms / 60000))} min`;
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
type Status = "all" | "new" | "started" | "done";

/** Asks the next page's player to start on its own; the click that set it counts as the go-ahead. */
function autoplay(slug: string) {
  try {
    window.sessionStorage.setItem(AUTOPLAY_KEY, slug);
  } catch {
    // Storage is blocked: the lesson opens paused.
  }
}

function FilmCard({ item, seen, level = 3 }: { item: WatchSummary; seen: { position: number; duration: number; done: boolean } | undefined; level?: 3 | 4 }) {
  const Heading = level === 3 ? "h3" : "h4";
  const share = seen ? (seen.done ? 1 : Math.min(1, seen.position / Math.max(1, seen.duration))) : 0;
  return (
    <Link className="tp-film" href={item.href}>
      <FilmPoster slug={item.slug} file={item.file}>
        <span className="tp-poster__time">{minutes(item.ms)}</span>
        {share > 0 && <span className="tp-poster__seen" style={{ width: `${share * 100}%` }} aria-hidden />}
      </FilmPoster>
      <div className="tp-film__body">
        <div className="flex flex-wrap items-center gap-2">
          <span className="t-caption tp-muted">Week {item.week}</span>
          <span className="t-caption tp-muted">{item.chapters} chapters</span>
          {seen?.done ? <span className="tp-chip tp-chip--positive">Watched</span> : seen ? <span className="tp-chip tp-chip--brand">In progress</span> : null}
        </div>
        <Heading className="t-subheading">{item.title}</Heading>
        <p className="t-body-sm tp-muted">{item.hook}</p>
      </div>
    </Link>
  );
}

export function WatchLibrary({ items, categories }: { items: WatchSummary[]; categories: { id: string; label: string; blurb: string }[] }) {
  const progress = useClientProgress();
  const watched = progress?.watched ?? {};
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [role, setRole] = useState<Role | "all">("all");
  const [status, setStatus] = useState<Status>("all");
  const terms = words(query);
  const shown = items.filter((it) => {
    const seen = watched[it.slug];
    if (category !== "all" && it.category !== category) return false;
    if (role !== "all" && !it.roles.includes(role)) return false;
    if (status === "new" && seen) return false;
    if (status === "started" && (!seen || seen.done)) return false;
    if (status === "done" && !seen?.done) return false;
    if (!terms.length) return true;
    const hay = words(`${it.title} ${it.hook} ${it.categoryLabel}`);
    return terms.every((t) => hay.some((w) => w.startsWith(t)));
  });
  const resume = Object.entries(watched)
    .filter(([slug, w]) => !w.done && w.position > 0 && items.some((it) => it.slug === slug))
    .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
    .slice(0, 3)
    .map(([slug]) => items.find((it) => it.slug === slug)!);
  const doneCount = items.filter((it) => watched[it.slug]?.done).length;
  const firstNew = items.find((it) => !watched[it.slug]);

  return (
    <div className="grid gap-10">
      {resume.length > 0 ? (
        <section className="grid gap-4" aria-labelledby="resume-title">
          <h2 id="resume-title" className="t-heading flex items-center gap-2">
            <History className="tp-icon" aria-hidden />
            Continue watching
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {resume.map((it) => (
              <li key={it.slug}>
                <FilmCard item={it} seen={watched[it.slug]} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        firstNew && (
          <section className="tp-card flex flex-wrap items-center justify-between gap-4" aria-labelledby="start-title">
            <div className="grid gap-1">
              <h2 id="start-title" className="t-heading">
                {doneCount ? "Next in the roadmap" : "Start with the first lesson"}
              </h2>
              <p className="t-body-sm tp-muted">
                {firstNew.title}: {firstNew.hook}
              </p>
            </div>
            <Link className="tp-btn tp-btn--primary" href={firstNew.href} onClick={() => autoplay(firstNew.slug)}>
              <CirclePlay className="tp-icon" aria-hidden />
              Play {minutes(firstNew.ms)} lesson
            </Link>
          </section>
        )
      )}

      <section className="grid gap-6" aria-labelledby="library-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="library-title" className="t-heading">
            Lesson library
          </h2>
          <p role="status" className="t-caption tp-muted">
            {shown.length} of {items.length} lessons · {doneCount} watched
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="tp-field">
            <label htmlFor="watch-search" className="tp-field__label">
              Find a lesson
            </label>
            <input id="watch-search" className="tp-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="joins, p-value, attention" />
          </div>
          <div className="tp-field">
            <label htmlFor="watch-category" className="tp-field__label">
              Category
            </label>
            <select id="watch-category" className="tp-select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="tp-field">
            <label htmlFor="watch-role" className="tp-field__label">
              Role
            </label>
            <select id="watch-role" className="tp-select" value={role} onChange={(e) => setRole(e.target.value as Role | "all")}>
              <option value="all">All {ROLES.length} roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="tp-field">
            <label htmlFor="watch-status" className="tp-field__label">
              Status
            </label>
            <select id="watch-status" className="tp-select" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              <option value="all">Any</option>
              <option value="new">Not started</option>
              <option value="started">In progress</option>
              <option value="done">Watched</option>
            </select>
          </div>
        </div>
        {shown.length === 0 && <p className="t-body-sm tp-muted">No lesson matches. Try fewer words or another category.</p>}
        {categories.map((c) => {
          const list = shown.filter((it) => it.category === c.id);
          if (!list.length) return null;
          const first = list.find((it) => !watched[it.slug]?.done) ?? list[0]!;
          return (
            <section key={c.id} id={c.id} className="grid gap-4" aria-labelledby={`cat-${c.id}`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="grid gap-1">
                  <h3 id={`cat-${c.id}`} className="t-heading">
                    {c.label}
                  </h3>
                  <p className="prose-measure t-body-sm tp-muted">{c.blurb}</p>
                </div>
                <Link className="tp-btn tp-btn--secondary tp-btn--sm" href={first.href} onClick={() => autoplay(first.slug)}>
                  <CirclePlay className="tp-icon" aria-hidden />
                  Play all {list.length}
                  <span className="tp-sr-only"> {c.label} lessons</span>
                </Link>
              </div>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {list.map((it) => (
                  <li key={it.slug}>
                    <FilmCard item={it} seen={watched[it.slug]} level={4} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        <p className="t-body-sm">
          <Link className="tp-link inline-flex items-center gap-2" href="/watch/patterns">
            Find a lesson by the problem in front of you
            <ArrowRight className="tp-icon" aria-hidden />
          </Link>
        </p>
      </section>
    </div>
  );
}
