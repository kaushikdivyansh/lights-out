import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChapterFooter } from "@/components/ChapterFooter";
import { ChampionsGrid } from "@/components/drivers/ChampionsGrid";
import { DriverExplorer } from "@/components/drivers/DriverExplorer";
import { PathToF1 } from "@/components/drivers/PathToF1";
import { TheJob } from "@/components/drivers/TheJob";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { WatchFor } from "@/components/WatchFor";
import { CHAMPIONS_THROUGH, multiChampions, titles } from "@/lib/champions";
import { getChapter } from "@/lib/chapters";
import { drivers } from "@/lib/drivers";
import { superlicence } from "@/lib/pathway";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";
import { STATS_THROUGH } from "@/lib/teams";

const chapter = getChapter("drivers")!;
const byAge = [...drivers].sort((a, b) => a.born.localeCompare(b.born));
const oldest = byAge[0];
const youngest = byAge.at(-1)!;
const champions = drivers.filter((d) => d.titles.length > 0);
const winners = drivers.filter((d) => d.wins > 0);
const rookies = drivers.filter((d) => d.rookie);
// small numbers read better as words in a sentence
const word = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);

export const metadata: Metadata = {
  title: "The drivers",
  description: `The ${drivers.length} drivers on the ${season.year} Formula 1 grid, how drivers climb the ladder to F1, what racing does to a body, and every world champion since 1950.`,
  alternates: { canonical: "/drivers" },
};

const watchFor = [
  "The numbers on the cars. Most drivers keep theirs for their whole career, so a number tells you who it is even when two [[teammate|teammates]]’ cars look the same.",
  "Formula 2 and Formula 3. They race on many F1 weekends, so the drivers winning there now are the F1 drivers of the next few years.",
  "The drivers after a hot race, in places like Singapore or Qatar. Some sweat out up to 4 kg of water in two hours.",
];

export default function DriversPage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">The drivers</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          There are only {drivers.length} seats in F1. Here’s who has them, how they got there, what a race does to their
          bodies, and the champions they’re chasing.
        </p>
      </header>

      <Section id="grid" eyebrow={`The ${season.year} grid`} title={`${drivers.length} drivers, two per team`} figure={<DriverExplorer />}>
        <p>
          <RichText
            text={`The oldest, ${oldest.name}, is ${oldest.age}; the youngest, ${youngest.name}, is ${youngest.age}. ${Word(champions.length)} of them have been world champion and ${word(winners.length)} have won a grand prix. ${rookies.length === 1 ? `Only ${rookies[0].name} is a [[rookie]], in his first season.` : `${rookies.length} are [[rookie|rookies]].`}`}
          />
        </p>
        <p>
          Each driver picks a number when they arrive in F1, and most keep it for their whole career; the champion may swap
          theirs for #1. Pick a driver to meet them.
        </p>
      </Section>

      <Section id="path" eyebrow="Getting there" title="From karting to F1" figure={<PathToF1 />}>
        <p>
          Almost every driver on the grid started racing karts as a child, then climbed a ladder of junior series, each
          with faster cars: Formula 4, Formula Regional, Formula 3 and Formula 2. F2 and F3 race on F1 weekends, so you
          can watch the next generation before the grand prix.
        </p>
        <p>
          <RichText
            text={`To race in F1 a driver needs a [[superlicence]]. It takes ${superlicence.points} points from those series over ${word(superlicence.years)} seasons, ${word(superlicence.seasons)} full seasons of racing, a rules test, and an ${superlicence.minAge}th birthday (${superlicence.discretionAge} if the FIA makes an exception). Try building one.`}
          />
        </p>
        <p>
          <RichText text="Few get there alone. Teams run [[driver-academy|driver academies]] that sign drivers young and pay towards their racing. Red Bull’s, founded in 2001, brought through Sebastian Vettel and Max Verstappen; Ferrari’s, from 2009, brought through Charles Leclerc." />
        </p>
      </Section>

      <Section id="job" eyebrow="The job" title="Harder than it looks" figure={<TheJob />}>
        <p>
          <RichText text="For most of a race, a driver’s body is pulled by forces several times its own weight. Braking hard from top speed takes up to 6[[g-force|g]], and a fast corner holds 4 to 5g for seconds at a time. A road car manages about 1g in an emergency stop." />
        </p>
        <p>
          That’s why drivers train their necks as hard as anything: the head and helmet have to be held up against that
          pull, corner after corner, for up to two hours.
        </p>
        <p>
          Heat makes it harder. Since 2025 the FIA can declare a heat hazard when the forecast heat index tops 31°C; teams
          must then fit a cooling system to the car, though each driver can choose not to wear the cooling vest. The{" "}
          {season.year} cars have less downforce, so corners pull a little less, but Liam Lawson said the strain on the neck
          is “not that different”.
        </p>
      </Section>

      <Section id="champions" eyebrow="Champions through time" title="The names to know" figure={<ChampionsGrid />}>
        <p>
          The drivers’ world championship began in 1950. Through {CHAMPIONS_THROUGH} it has been won {titles.length} times
          by {new Set(titles.map((t) => t.driver)).size} drivers, and {multiChampions.length} of them won it more than once.
          Great drivers come in eras: a champion in the best car can win year after year, until the rules change or a
          rival catches up.
        </p>
        <p>
          The records keep moving. In {season.year} Kimi Antonelli clinched the title aged 20, which makes him the youngest
          champion yet. The records below run to the end of {CHAMPIONS_THROUGH}.
        </p>
      </Section>

      {watchFor.length > 0 && <WatchFor items={watchFor} />}
      <p className="pb-4 text-xs text-ink-3">
        Line-ups as of {season.rosterAsOf}. Titles and wins through {STATS_THROUGH}.
      </p>
      <ChapterFooter slug="drivers" />
    </article>
  );
}

function Section({ id, eyebrow, title, figure, children }: { id: string; eyebrow: string; title: string; figure: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      <p className="label">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      <div className="mt-8 max-w-5xl">{figure}</div>
    </section>
  );
}
