import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { EngineFamilies } from "@/components/teams/EngineFamilies";
import { FamilyTree } from "@/components/teams/FamilyTree";
import { TeamExplorer } from "@/components/teams/TeamExplorer";
import { TitlesChart } from "@/components/teams/TitlesChart";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";
import { grid, STATS_THROUGH } from "@/lib/teams";

const chapter = getChapter("teams")!;
const oldest = [...grid].sort((a, b) => a.since - b.since);
const first = oldest[0];
const newest = oldest.at(-1)!;
const champions = grid.filter((t) => t.constructorTitles.length > 0).length;

export const metadata: Metadata = {
  title: "The teams",
  description: `Every Formula 1 team on the ${season.year} grid explained: where each came from, the names they raced under, what they've won, who drives for them and whose engines they use.`,
  alternates: { canonical: "/teams" },
};

const rivalries = [
  {
    names: "Senna vs Prost",
    when: "McLaren · 1988–1990",
    body: "Teammates at McLaren in 1988 and 1989, and the two best drivers of their time. They collided at Suzuka in 1989, which handed Prost the title, and again in 1990, with Prost now at Ferrari, which settled it for Senna.",
  },
  {
    names: "Hamilton vs Verstappen",
    when: "Mercedes vs Red Bull · 2021",
    body: "The two strongest teams fought all season. Their drivers went into the last race level on points, and Verstappen won the title on the final lap in Abu Dhabi.",
  },
  {
    names: "Norris, Piastri and Verstappen",
    when: "McLaren vs Red Bull · 2025",
    body: "Two McLaren [[teammate|teammates]] and a Red Bull went to the last race with a chance. Norris won the title by two points from Verstappen, with Piastri third.",
  },
];

const watchFor = [
  "The gap between [[teammate|teammates]]. With the same car they’re the one fair comparison in F1, and being beaten by your teammate is what gets drivers dropped.",
  "Team colours. Learn them and you can follow a race without reading the names: papaya for McLaren, red for Ferrari.",
  "A [[customer-team|customer team]] beating the team whose engine it uses. Same engine, so the customer built the better car. That’s a big upset.",
];

export default function TeamsPage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">The teams</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          There are {grid.length} teams and {grid.length * 2} drivers. {first.name} has raced since {first.since};{" "}
          {newest.name} arrived this year. Here’s who they are, where they came from and what they’ve won.
        </p>
      </header>

      <Section id="grid" eyebrow={`The ${season.year} grid`} title="Eleven teams, two cars each" figure={<TeamExplorer />}>
        <p>
          <RichText
            text={`Every team is a [[constructors|constructor]]. It must design and build its own car, and it enters two of them. Both drivers’ points count towards the Constructors’ Championship, which also decides how the prize money is shared.`}
          />
        </p>
        <p>
          <RichText
            text={`Each team is run by a [[team-principal|team principal]], and under the [[cost-cap|cost cap]] it can spend at most $${season.costCapMillionUsd} million a season on its cars. Pick a team to meet it.`}
          />
        </p>
      </Section>

      <Section id="family-tree" title="Same factory, new name" figure={<FamilyTree />}>
        <p>
          Most teams have raced under several names. When a team is sold, its factory, staff and entry carry on, and the
          new owner renames it. Count by factory and Mercedes began as Tyrrell in 1970, Red Bull as Stewart, and Aston
          Martin as Jordan.
        </p>
        <p>Tap a team to see every name it has raced under.</p>
      </Section>

      <Section id="titles" title="The haves and the have-nots" figure={<TitlesChart />}>
        <p>
          Titles pile up in a few hands. {champions} teams on the grid have been constructors’ champions, under one name or
          another, and {grid.length - champions} never have. Switch between constructors’ titles, drivers’ titles and race
          wins.
        </p>
        <p>
          The chart runs to the end of {STATS_THROUGH}. This season Kimi Antonelli has already clinched the{" "}
          {season.year} drivers’ title for Mercedes, aged 20, the youngest champion ever.
        </p>
      </Section>

      <Section id="engines" title="Five engines, eleven teams" figure={<EngineFamilies />}>
        <p>
          <RichText
            text={`Only ${season.powerUnits.length} companies build F1 engines. A [[works-team|works team]] builds its own engine, or is the official partner of the company that does; [[customer-team|customer teams]] buy one. A customer gets the same engine, but the works team designs its car around it first.`}
          />
        </p>
        <p>
          New engine rules in {season.year} shook up the list: Audi and Ford (with Red Bull) arrived, Honda teamed up with
          Aston Martin, and Renault stopped making engines, so Alpine now buys Mercedes ones.
        </p>
      </Section>

      <section aria-labelledby="rivalries" className="border-t border-line py-16">
        <h2 id="rivalries" className="font-display text-3xl font-semibold tracking-[-0.01em]">
          Your first rival drives the same car
        </h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-pretty text-ink-2">
          <RichText text="Teams fight each other, but a driver’s first rival is their [[teammate]], the only other person with the same car. Some of F1’s best-known fights have been inside one team." />
        </p>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
          {rivalries.map((r) => (
            <li key={r.names} className="flex flex-col gap-3 bg-surface p-5">
              <p className="label">{r.when}</p>
              <h3 className="text-lg font-semibold tracking-[-0.015em]">{r.names}</h3>
              <p className="text-sm leading-relaxed text-pretty text-ink-2">
                <RichText text={r.body} />
              </p>
            </li>
          ))}
        </ul>
      </section>

      <WatchFor items={watchFor} />
      <p className="pb-4 text-xs text-ink-3">
        Line-ups and team principals as of {season.rosterAsOf}. Titles and wins through {STATS_THROUGH}, counting every name
        a team has raced under.
      </p>
      <ChapterFooter slug="teams" />
    </article>
  );
}

function Section({ id, eyebrow, title, figure, children }: { id: string; eyebrow?: string; title: string; figure: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      {eyebrow && <p className="label mb-3">{eyebrow}</p>}
      <h2 id={`${id}-title`} className="font-display text-3xl font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      <div className="mt-8 max-w-5xl">{figure}</div>
    </section>
  );
}
