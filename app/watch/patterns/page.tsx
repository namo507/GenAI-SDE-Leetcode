import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { CATEGORIES, categoryOf } from "@/lib/curriculum";
import { topicHref } from "@/lib/catalog";
import { curriculum } from "@/lib/site";
import { codeLanguage } from "@/lib/watch/compose";
import { filmFor, watchHref } from "@/lib/watch/catalog";
import { PageHeader } from "@/components/ui/primitives";
import { PatternFinder, type PatternCard } from "@/components/watch/PatternFinder";

export const metadata: Metadata = {
  title: "Pattern finder",
  description: "Match the signals in a problem to the technique they call for, with a link to the animated lesson that explains it.",
};

export default function PatternsPage() {
  const patterns: PatternCard[] = curriculum.topics.map((t) => {
    const { spot } = filmFor(t);
    return {
      slug: t.slug,
      title: t.title,
      href: watchHref(t.slug),
      topicHref: topicHref(t),
      category: categoryOf(t.domain).id,
      see: [...spot.see],
      use: spot.use,
      how: [...spot.how],
      language: spot.code ? codeLanguage(spot.how) : null,
    };
  });
  return (
    <>
      <PageHeader
        title="Pattern finder"
        eyebrow="Animated lessons"
        actions={
          <Link className="tp-btn tp-btn--secondary" href="/watch">
            <Clapperboard className="tp-icon" aria-hidden />
            All lessons
          </Link>
        }
      >
        Interview problems rarely say which technique they want. Type what you notice, such as &quot;contiguous&quot;, &quot;top k&quot; or &quot;many zeros&quot;, and find the pattern it signals and the lesson that teaches it.
      </PageHeader>
      <PatternFinder patterns={patterns} categories={CATEGORIES.map((c) => ({ id: c.id, label: c.label }))} />
    </>
  );
}
