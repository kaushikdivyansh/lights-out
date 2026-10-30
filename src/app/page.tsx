import Link from "next/link";
import { CornerSim } from "@/components/corners/CornerSim";
import { chapters } from "@/lib/chapters";
import { cornerTypes } from "@/lib/corners";
import { simulateCorner } from "@/lib/track/sim";

export default function Home() {
  const esses = cornerTypes.find((c) => c.id === "esses")!;
  const hero = simulateCorner(esses.segments, { entryKmh: esses.entryKmh });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="pt-16 pb-20 sm:pt-24">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="label">A visual guide for complete beginners</p>
            <h1 className="mt-5 text-5xl leading-[1.02] font-semibold tracking-[-0.04em] sm:text-7xl">
              Formula 1, explained from zero.
            </h1>
          </div>
          <div className="max-w-sm lg:pb-2">
            <p className="text-lg leading-relaxed text-pretty text-ink-2">
              No jargon you aren’t taught first. Small, moving graphics that show you what the commentators are talking
              about, one idea at a time.
            </p>
            <Link
              href="/corners"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-bg transition-transform duration-150 ease-out active:scale-[0.97]"
            >
              Start with corners
              <span aria-hidden>→</span>
            </Link>
          </div>
        </div>
        <div className="mt-12">
          <CornerSim data={hero} variant="hero" label="An F1 car driving through a sequence of esses, seen from above" />
        </div>
      </section>

      <section aria-labelledby="chapters" className="border-t border-line py-16">
        <h2 id="chapters" className="label">
          Chapters
        </h2>
        <ol className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map((c) => {
            const inner = (
              <>
                <span className="flex items-center justify-between">
                  <span className="label tnum">{c.number}</span>
                  {!c.ready && <span className="label rounded-full border border-line px-2 py-1">Soon</span>}
                  {c.ready && (
                    <span aria-hidden className="text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink">
                      →
                    </span>
                  )}
                </span>
                <span className={`mt-10 text-xl font-semibold tracking-[-0.02em] ${c.ready ? "" : "text-ink-3"}`}>{c.title}</span>
                <span className="mt-2 text-sm leading-relaxed text-pretty text-ink-3">{c.blurb}</span>
              </>
            );
            return (
              <li key={c.slug} className="bg-surface">
                {c.ready ? (
                  <Link href={`/${c.slug}`} className="group flex h-full flex-col p-5 transition-colors hover:bg-surface-2">
                    {inner}
                  </Link>
                ) : (
                  <div className="flex h-full flex-col p-5">{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
