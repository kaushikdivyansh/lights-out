import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GLOSSARY_GROUPS, glossary, type TermSlug } from "@/lib/glossary";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "F1 glossary",
  description: "The Formula 1 terms a beginner hears on TV, each explained in a sentence or two: apex, undercut, Straight Mode, safety car and more.",
  alternates: { canonical: "/glossary" },
};

const entries = Object.entries(glossary) as [TermSlug, (typeof glossary)[TermSlug]][];

export default function GlossaryPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "DefinedTermSet",
          name: `${SITE_NAME} F1 glossary`,
          url: `${SITE_URL}/glossary`,
          hasDefinedTerm: entries.map(([slug, e]) => ({ "@type": "DefinedTerm", name: e.term, url: `${SITE_URL}/glossary/${slug}` })),
        }}
      />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Reference</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">Glossary</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          The words commentators use without explaining them. Each one is also underlined where it appears in a chapter.
          Tap it there for the short version.
        </p>
      </header>

      <div className="flex flex-col gap-14 border-t border-line py-16">
        {GLOSSARY_GROUPS.map((group) => (
          <section key={group.key} aria-labelledby={`g-${group.key}`} className="grid gap-6 lg:grid-cols-12">
            <h2 id={`g-${group.key}`} className="font-display text-xl font-semibold lg:col-span-3">
              {group.title}
            </h2>
            <div className="overflow-hidden rounded-2xl border border-line bg-surface lg:col-span-9">
              <ul className="cells grid sm:grid-cols-2">
                {entries
                  .filter(([, e]) => e.group === group.key)
                  .map(([slug, e]) => (
                    <li key={slug} className="bg-surface">
                      <Link href={`/glossary/${slug}`} className="group flex h-full flex-col gap-1.5 p-5 transition-colors hover:bg-surface-2">
                        <span className="flex items-baseline justify-between gap-3 font-medium">
                          {e.term}
                          <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5">
                            →
                          </span>
                        </span>
                        <span className="line-clamp-2 text-sm leading-relaxed text-ink-3">{e.definition}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
