import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { TimingSectors } from "@/components/tracks/TimingSectors";
import { TrackCompare } from "@/components/tracks/TrackCompare";
import { TrackExplorer } from "@/components/tracks/TrackExplorer";
import { WatchFor } from "@/components/WatchFor";
import { calendar, isRun } from "@/lib/calendar";
import { getChapter } from "@/lib/chapters";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";
import { isLevel, roundClimb, tracks } from "@/lib/tracks";

const chapter = getChapter("tracks")!;
const byLength = [...tracks].sort((a, b) => b.lengthKm - a.lengthKm);
const longest = byLength[0];
const shortest = byLength.at(-1)!;
const hilliest = [...tracks].sort((a, b) => b.render.climbM - a.render.climbM)[0];
const streets = tracks.filter((t) => t.type === "street").length;
const sprints = calendar.filter((r) => r.sprint).length;
const toCome = calendar.filter((r) => !isRun(r)).length;
const level = tracks.filter(isLevel).length;
// small numbers read better as words in a sentence
const word = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"][n] ?? String(n);
const Word = (n: number) => word(n).charAt(0).toUpperCase() + word(n).slice(1);

export const metadata: Metadata = {
  title: "The tracks",
  description: `Every circuit on the ${season.year} Formula 1 calendar in 3D, split into the three timing sectors, with its length, corners and climb.`,
  alternates: { canonical: "/tracks" },
};

const watchFor = [
  "The sector colours on the timing screen. A purple sector mid-lap means a driver is on for a fast one, before the lap is even done.",
  "[[street-circuit|Street circuits]] like Monaco, Baku and Singapore. With walls close on both sides, one small mistake ends a race, and overtaking is hard.",
  "Hills. At Spa and Austin the cars climb and drop, so a slow car can lose a lot of time on one uphill stretch.",
];

export default function TracksPage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">The tracks</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          No two F1 tracks are the same. Some are fast and open, some twist through city streets, some climb hills. Here’s
          every track on the {season.year} calendar, and how a lap is split up for timing.
        </p>
      </header>

      <Section id="calendar" eyebrow={`The ${season.year} calendar`} title={`${tracks.length} rounds, ${tracks.length} tracks`} figure={<TrackExplorer />} note>
        <p>
          F1 planned 24 rounds for {season.year}. The races in Bahrain and Saudi Arabia were called off in March, and the
          Bahrain Grand Prix moved to Sepang in Malaysia, leaving {tracks.length}. {Word(sprints)} of them are sprint weekends, and{" "}
          {word(toCome)} are still to come.
        </p>
        <p>
          <RichText
            text={`The longest lap is ${longest.circuit} at ${longest.lengthKm.toFixed(1)} km; the shortest, ${shortest.circuit}, is ${shortest.lengthKm.toFixed(1)} km, so it has the most laps. ${Word(streets)} are [[street-circuit|street circuits]]. Pick a round to see its track, and drag it to turn it round.`}
          />
        </p>
      </Section>

      <Section id="sectors" eyebrow="Timing" title="Three sectors" figure={<TimingSectors />}>
        <p>
          <RichText text="Every lap is split into three [[sector|sectors]], timed on their own. The colours on each track above show where they begin and end." />
        </p>
        <p>
          On the timing screen, each sector time is coloured: purple when it’s the fastest anyone has done, green when it’s a
          driver’s own best, and yellow when it’s slower. That shows where on the track someone is gaining or losing time,
          long before the lap is finished.
        </p>
      </Section>

      <Section id="compare" eyebrow="Side by side" title="No two alike" figure={<TrackCompare />}>
        <p>
          {hilliest.circuit} climbs the most, about {roundClimb(hilliest.render.climbM)} m from its lowest point to its highest. {Word(level)} of
          the tracks are within a few metres of level. Switch between lap length, corners and climb to see how different they
          are.
        </p>
      </Section>

      <WatchFor items={watchFor} />
      <p className="pb-4 text-xs leading-relaxed text-ink-3">
        Calendar as of {season.rosterAsOf}. Track shapes from bacinger/f1-circuits (MIT). Heights from EU-DEM (produced using
        Copernicus data and information funded by the European Union), USGS NED, NASA SRTM and ASTER GDEM (a product of METI and
        NASA), via OpenTopoData. Corner numbers from MultiViewer; sector lines from qualifying laps’ sector times (OpenF1).
      </p>
      <ChapterFooter slug="tracks" />
    </article>
  );
}

function Section({ id, eyebrow, title, figure, note = false, children }: { id: string; eyebrow: string; title: string; figure: ReactNode; note?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      <p className="label">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      <div className="mt-8 max-w-5xl">{figure}</div>
      {note && (
        <p className="mt-3 max-w-2xl text-xs text-ink-3">
          Drawn to scale, except that the track is wider than life and heights are doubled, so both show at this size.
          Tracks within a few metres of level are drawn flat.
        </p>
      )}
    </section>
  );
}
