import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, Dumbbell, FlaskConical, Shapes } from "lucide-react";
import { categoryOf } from "@/lib/curriculum";
import { topicHref } from "@/lib/catalog";
import { curriculum } from "@/lib/site";
import { labsForTopic } from "@/lib/labs";
import { filmFileOf } from "@/content/watch";
import { filmFor, lessonFor, nextAfter, playerTopic, runtimeLabel, sceneFrame, transcriptOf, watchHref } from "@/lib/watch/catalog";
import { minutesLabel } from "@/lib/watch/timeline";
import { SCENE_KIND_LABELS } from "@/lib/watch/types";
import { Stage } from "@/components/watch/Stage";
import { WatchLesson } from "@/components/watch/WatchLesson";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return curriculum.topics.map((t) => ({ slug: t.slug }));
}

const bySlug = (slug: string) => curriculum.topics.find((t) => t.slug === slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const topic = bySlug(slug);
  return topic ? { title: `${topic.title}: animated lesson`, description: filmFor(topic).hook } : {};
}

export default async function WatchLessonPage({ params }: Params) {
  const { slug } = await params;
  const topic = bySlug(slug);
  if (!topic) notFound();
  const film = filmFor(topic);
  const lesson = lessonFor(topic);
  const category = categoryOf(topic.domain);
  const transcript = transcriptOf(lesson);
  const playlist = curriculum.topics.filter((t) => categoryOf(t.domain).id === category.id);
  const experiments = labsForTopic(topic.id);
  const lines = transcript.reduce((n, s) => n + s.lines.length, 0);

  return (
    <article className="grid gap-10">
      <header className="grid gap-3">
        <nav aria-label="Breadcrumb" className="no-print t-body-sm">
          <ol className="flex flex-wrap items-center gap-1 tp-muted">
            <li>
              <Link className="hover:text-ink" href="/watch">
                Animated lessons
              </Link>
              <span aria-hidden> / </span>
            </li>
            <li>
              <Link className="hover:text-ink" href={`/watch#${category.id}`}>
                {category.label}
              </Link>
            </li>
          </ol>
        </nav>
        <h1 className="t-title">{topic.title}</h1>
        <p className="prose-measure t-body tp-muted">{film.hook}</p>
        <div className="no-print flex flex-wrap items-center gap-2">
          <span className="tp-chip">{runtimeLabel(lesson.ms)}</span>
          <span className="tp-chip">{lesson.scenes.length} chapters</span>
          <Link className="tp-link inline-flex items-center gap-1 t-body-sm" href={topicHref(topic)}>
            <BookOpen className="tp-icon" aria-hidden />
            Read the full lesson
          </Link>
        </div>
      </header>

      <WatchLesson
        topic={playerTopic(topic)}
        topicId={topic.id}
        file={filmFileOf(topic.slug)!}
        runtime={lesson.ms}
        chapters={lesson.scenes.map((s) => ({ title: s.title, kind: s.kind, start: s.start }))}
        next={nextAfter(topic)}
        poster={<Stage marks={sceneFrame(lesson, 0)} label={`${topic.title}: title slide`} />}
        check={film.check}
      />

      <section className="no-print grid gap-4" aria-labelledby="transcript-title">
        <h2 id="transcript-title" className="t-heading">
          Transcript
        </h2>
        <details className="tp-card">
          <summary className="cursor-pointer t-label">Read the full narration, {lines} lines in {transcript.length} chapters</summary>
          <div className="grid gap-6 pt-4">
            {transcript.map((s, i) => (
              <section key={s.key} className="grid gap-2" aria-labelledby={`tr-${s.key}`}>
                <h3 id={`tr-${s.key}`} className="t-subheading">
                  {i + 1}. {s.title}
                  <span className="t-caption tp-muted">
                    {" "}
                    · {SCENE_KIND_LABELS[s.kind]} · {minutesLabel(s.start)}
                  </span>
                </h3>
                {s.lines.map((line, k) => (
                  <p key={k} className="prose-measure t-body-sm">
                    {line}
                  </p>
                ))}
              </section>
            ))}
          </div>
        </details>
      </section>

      <section className="no-print grid gap-4" aria-labelledby="keep-going">
        <h2 id="keep-going" className="t-heading">
          Keep going
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link className="tp-card grid content-start gap-2 hover:border-brand" href={topicHref(topic)}>
            <BookOpen className="tp-icon text-brand" aria-hidden />
            <span className="t-subheading">Read the lesson</span>
            <span className="t-body-sm tp-muted">Worked code in Python and R, the workflow animation and references.</span>
          </Link>
          <Link className="tp-card grid content-start gap-2 hover:border-brand" href={`${topicHref(topic)}#practice`}>
            <Dumbbell className="tp-icon text-brand" aria-hidden />
            <span className="t-subheading">Practice it</span>
            <span className="t-body-sm tp-muted">Answer the topic&apos;s practice items and schedule spaced reviews.</span>
          </Link>
          {experiments.length > 0 ? (
            <Link className="tp-card grid content-start gap-2 hover:border-brand" href={`/labs/${experiments[0]!.id}`}>
              <FlaskConical className="tp-icon text-brand" aria-hidden />
              <span className="t-subheading">Run the experiment</span>
              <span className="t-body-sm tp-muted">{experiments[0]!.title}: change one input and predict what happens.</span>
            </Link>
          ) : (
            <Link className="tp-card grid content-start gap-2 hover:border-brand" href="/watch/patterns">
              <Shapes className="tp-icon text-brand" aria-hidden />
              <span className="t-subheading">Spot the pattern</span>
              <span className="t-body-sm tp-muted">Match problem signals to the technique they call for, across every lesson.</span>
            </Link>
          )}
        </div>
        <nav className="tp-card grid gap-3" aria-labelledby="playlist-title">
          <h3 id="playlist-title" className="t-subheading">
            More in {category.label}
          </h3>
          <ol className="grid list-decimal gap-1 pl-5 t-body-sm sm:grid-cols-2">
            {playlist.map((t) => (
              <li key={t.slug}>
                {t.slug === topic.slug ? (
                  <span aria-current="page" className="font-semibold">
                    {t.title}
                  </span>
                ) : (
                  <Link className="tp-link" href={watchHref(t.slug)}>
                    {t.title}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      </section>
    </article>
  );
}
