import type { Metadata } from "next";
import Link from "next/link";
import { ChapterLink } from "@/components/ChapterLink";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { chapters, NEW_RULES } from "@/lib/chapters";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";

/* For returning fans: what the 2026 rules changed, each with the chapter that explains it. Not a chapter itself. */

const description = `What changed in Formula 1 for ${season.year}: moving wings, Overtake Mode in place of DRS, half-electric engines, smaller cars and an eleventh team.`;

export const metadata: Metadata = {
  title: NEW_RULES.title,
  description,
  alternates: { canonical: `/${NEW_RULES.slug}` },
};

const { car } = season;

const changes: { title: string; body: string; more?: string }[] = [
  {
    title: "Wings that move",
    body: "Both wings flatten on the straights in [[straight-mode|Straight Mode]] and snap back to [[corner-mode|Corner Mode]] for the corners. Every driver gets it, every lap.",
    more: "the-car",
  },
  {
    title: "Overtake Mode replaces DRS",
    body: "Instead of a rear-wing flap, a driver within a second of the car ahead now gets [[overtake-mode|Overtake Mode]], extra electric energy to attack with. Any driver can also spend stored energy with [[boost|Boost]].",
  },
  {
    title: "Half-electric engines",
    body: "The new [[power-unit|power units]] get about half their power from the battery, harvested under braking with [[recharge|Recharge]]. They run on sustainable fuel.",
    more: "the-car",
  },
  {
    title: "Smaller, lighter cars",
    body: `Shorter (${car.wheelbaseMm.toLocaleString("en-GB")} mm wheelbase), narrower (${car.widthMm.toLocaleString("en-GB")} mm) and lighter (${car.minWeightKg} kg minimum), with narrower tyres and less [[downforce]].`,
    more: "the-car",
  },
  {
    title: `${season.teams.length} teams, ${season.teams.length * 2} cars`,
    body: "Cadillac joins as a brand-new team, and Sauber becomes the Audi works team. The bigger grid is why six drivers now drop out of each qualifying round.",
    more: "teams",
  },
];

export default function NewRulesPage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd({ slug: NEW_RULES.slug, title: NEW_RULES.title, blurb: description })} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">For returning fans</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">{NEW_RULES.title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          {season.year} brought new rules for the cars and the engines at the same time. If you’ve watched F1 before, these are
          the things that are different now. New to it all? Start with <ChapterLink slug={chapters[0].slug} />.
        </p>
      </header>

      <section aria-label="What changed" className="border-t border-line py-16">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <ul className="cells grid sm:grid-cols-2 lg:grid-cols-3">
            {changes.map((c) => (
              <li key={c.title} className="flex flex-col gap-2 bg-surface p-5">
                <h2 className="font-medium">{c.title}</h2>
                <p className="text-sm leading-relaxed text-pretty text-ink-2">
                  <RichText text={c.body} />
                </p>
                {c.more && (
                  <p className="mt-auto pt-2 text-sm text-ink-3">
                    More in <ChapterLink slug={c.more} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <nav aria-label="More" className="flex flex-wrap gap-x-5 border-t border-line py-12 text-sm">
        <Link href="/" className="inline-block py-3 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
          All chapters
        </Link>
        <Link href="/glossary" className="inline-block py-3 text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
          Glossary
        </Link>
      </nav>
    </article>
  );
}
