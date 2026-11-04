import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowText } from "@/components/Arrow";
import { JsonLd } from "@/components/JsonLd";
import { explainedIn } from "@/lib/chapters";
import { GLOSSARY_GROUPS, glossary, isTermSlug, type TermSlug } from "@/lib/glossary";
import { termJsonLd } from "@/lib/structured-data";

export function generateStaticParams() {
  return Object.keys(glossary).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/glossary/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isTermSlug(slug)) return {};
  const { term, definition } = glossary[slug];
  return {
    title: `${term}: what it means in F1`,
    description: definition,
    alternates: { canonical: `/glossary/${slug}` },
  };
}

// The term is read from the URL inside <Suspense>, so the page's shared shell can be sent at once on every
// navigation. Every term is built ahead (generateStaticParams), so the fallback is rarely seen.
export default function TermPage(props: PageProps<"/glossary/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto min-h-[70vh] max-w-6xl" aria-busy />}>
      <Term {...props} />
    </Suspense>
  );
}

async function Term({ params }: PageProps<"/glossary/[slug]">) {
  const { slug } = await params;
  if (!isTermSlug(slug)) notFound();
  const entry = glossary[slug];
  const home = "chapter" in entry ? explainedIn(entry.chapter) : undefined;
  const group = GLOSSARY_GROUPS.find((g) => g.key === entry.group);
  const related = (Object.keys(glossary) as TermSlug[]).filter((s) => s !== slug && glossary[s].group === entry.group);

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={termJsonLd(slug)} />
      <div className="max-w-2xl pt-16 pb-16 sm:pt-24">
        <nav aria-label="Breadcrumb" className="label flex gap-2">
          <Link href="/glossary" className="-my-3 py-3 hover:text-ink">
            Glossary
          </Link>
          <span aria-hidden>/</span>
          <span>{group?.title}</span>
        </nav>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">{entry.term}</h1>
        <p className="mt-6 text-xl leading-relaxed text-pretty text-ink-2">{entry.definition}</p>

        {home && (
          <div className="mt-10 rounded-2xl border border-line bg-surface p-5">
            <p className="label">Learn it properly</p>
            {/* padded to a 44px tap target, the padding taken back by the margins so nothing moves */}
            <Link href={home.href} className="group -mb-2 inline-block py-2 text-lg font-medium">
              <ArrowText text={home.title} nudge className="text-ink-3" />
            </Link>
          </div>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="border-t border-line py-16">
          <h2 id="related" className="label">
            More in {group?.title.toLowerCase()}
          </h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {related.map((s) => (
              <li key={s}>
                <Link
                  href={`/glossary/${s}`}
                  className="relative inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm text-ink-2 transition-colors before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] hover:text-ink"
                >
                  {glossary[s].term}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
