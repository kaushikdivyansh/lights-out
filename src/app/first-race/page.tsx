import type { Metadata } from "next";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { FlagsExplorer } from "@/components/race/FlagsExplorer";
import { PitStopTimeline } from "@/components/race/PitStopTimeline";
import { QualifyingKnockout } from "@/components/race/QualifyingKnockout";
import { SafetyCarSim } from "@/components/race/SafetyCarSim";
import { StartLights } from "@/components/race/StartLights";
import { WeekendTimeline } from "@/components/race/WeekendTimeline";
import { RichText } from "@/components/RichText";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { season } from "@/lib/season";
import { grid } from "@/lib/teams";
import { chapterJsonLd } from "@/lib/structured-data";

const chapter = getChapter("first-race")!;

export const metadata: Metadata = {
  title: "Your first race",
  description:
    "How an F1 weekend works, explained visually: practice, knockout qualifying, points, flags, safety cars, pit stops and what’s new in 2026.",
  alternates: { canonical: "/first-race" },
};

const { qualifying: q, points, car } = season;

const changes = [
  {
    title: "Wings that move",
    body: "Both wings flatten on the straights in [[straight-mode|Straight Mode]] and snap back to [[corner-mode|Corner Mode]] for the corners. Every driver gets it, every lap.",
  },
  {
    title: "Overtake Mode replaces DRS",
    body: "Instead of a rear-wing flap, a driver within a second of the car ahead now gets [[overtake-mode|Overtake Mode]], extra electric energy to attack with. Any driver can also spend stored energy with [[boost|Boost]].",
  },
  {
    title: "Half-electric engines",
    body: "The new [[power-unit|power units]] get about half their power from the battery, harvested under braking with [[recharge|Recharge]]. They run on sustainable fuel.",
  },
  {
    title: "Smaller, lighter cars",
    body: `Shorter (${car.wheelbaseMm.toLocaleString("en-GB")} mm wheelbase), narrower (${car.widthMm.toLocaleString("en-GB")} mm) and lighter (${car.minWeightKg} kg minimum), with narrower tyres and less [[downforce]].`,
  },
  {
    title: `${season.teams.length} teams, ${season.teams.length * 2} cars`,
    body: "Cadillac joins as a brand-new team, and Sauber becomes the Audi works team. The bigger grid is why six drivers now drop out of each qualifying round.",
  },
];

const watchFor = [
  "The timing tower down the side of the screen in [[qualifying]]. Watch the drop-out zone at the bottom of Q1 and Q2. Drivers in it have one last lap to escape.",
  "A [[safety-car|safety car]] or [[vsc|VSC]] mid-race. Teams often dive into the pits under one, because a [[pit-stop|pit stop]] costs far less time while everyone else is going slowly.",
  "Who pits first. If a driver stops early and comes out ahead once the car in front makes its own stop, you’ve just watched an [[undercut]].",
  "Blue flags. A car about to be lapped is shown one and has to let the leaders by, which is why a slower car sometimes moves aside without a fight.",
];

export default function FirstRacePage() {
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">Your first race</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          First, the big picture: what happens across a race weekend, how the
          grid is decided, what the flags mean, and why a safety car can turn a race upside down.
        </p>
      </header>

      <Section id="weekend" title="The weekend" figure={<WeekendTimeline />}>
        <p>
          A grand prix weekend is three days. Friday and Saturday morning are practice, where teams learn the track and
          tune the car. Nothing is at stake. Saturday afternoon is <RichText text="[[qualifying]]" />, and Sunday is the
          race.
        </p>
        <p>
          On {points.sprintWeekends} weekends a season the format changes. Two practice sessions make way for a short
          extra race, the <RichText text="[[sprint]]" />, with its own mini qualifying.
        </p>
      </Section>

      <Section id="qualifying" title="Qualifying" figure={<QualifyingKnockout />}>
        <p>
          Overtaking is hard, so where you start often decides where you finish. Qualifying is a knockout. Each driver tries to set
          their fastest single lap, and after each round the slowest drop out.
        </p>
        <p>
          With {q.cars} cars on the grid, {q.outPerRound} are knocked out after Q1 ({q.minutes.Q1} minutes) and{" "}
          {q.outPerRound} more after Q2 ({q.minutes.Q2} minutes). The top {q.cars - 2 * q.outPerRound} fight it out in
          Q3, and the fastest lap of all takes <RichText text="[[pole-position|pole position]]" />. The lap times below are
          made up.
        </p>
      </Section>

      <Section id="start" title="Lights out" figure={<StartLights />}>
        <p>
          The cars line up on the grid in qualifying order. Five red lights come on, one a second. Then, after a
          pause that nobody can predict, they all go out at once, and the race is on. Move before they go out and
          it’s a jump start and a penalty.
        </p>
      </Section>

      <Section id="points" title="Points" figure={<PointsChart />}>
        <p>
          The top ten in a grand prix score points, from {points.race[0]} for a win down to{" "}
          {points.race[points.race.length - 1]} for tenth. In a sprint, the top {points.sprint.length} score, from{" "}
          {points.sprint[0]} down to 1. There’s no longer a bonus point for the fastest lap. Points add up across the
          season into two championships: one for drivers, and one for teams, which counts both of a team’s cars.
        </p>
      </Section>

      <Section id="flags" title="Flags" figure={<FlagsExplorer />}>
        <p>
          Marshals around the track, and light panels at the side of the circuit, use flags to tell drivers what’s
          happening ahead. Most are warnings; a few are orders. Tap one.
        </p>
      </Section>

      <Section id="safety-car" title="Safety car and VSC" figure={<SafetyCarSim />}>
        <p>
          After a crash, race control can slow the race down while marshals clear the track. A{" "}
          <RichText text="[[vsc|Virtual Safety Car]]" /> makes every driver slow to the same pace, so the gaps stay as they
          are. A real <RichText text="[[safety-car|safety car]]" /> drives onto the track and leads the field, and
          everyone queues up behind it. Try both and watch the gap from leader to last.
        </p>
      </Section>

      <Section id="pit-stops" title="Pit stops" figure={<PitStopTimeline />}>
        <p>
          Tyres wear out, and in a dry race every driver must use at least two different{" "}
          <RichText text="[[compound|compounds]]" />, so everyone stops at least once. The tyre change itself takes
          about two seconds. The real cost is the pit lane. It has a strict speed limit, usually{" "}
          {season.pitLane.speedLimitKmh} km/h ({season.pitLane.monacoKmh} at Monaco), so a stop costs around 20
          seconds in total.
        </p>
        <p>
          When to stop is strategy. Stop before a rival and use your fresh tyres to jump them, and that’s an{" "}
          <RichText text="[[undercut]]" />. Stay out longer and hope the clear track pays off, and that’s an{" "}
          <RichText text="[[overcut]]" />.
        </p>
      </Section>

      <section aria-labelledby="new-2026" className="border-t border-line py-16">
        <p className="label">New for {season.year}</p>
        <h2 id="new-2026" className="mt-3 font-display text-3xl font-semibold tracking-[-0.01em]">
          What changed this year
        </h2>
        <p className="mt-3 max-w-2xl leading-relaxed text-pretty text-ink-2">
          {season.year} brought new rules for the cars and the engines at the same time. If you’ve seen F1 before, these are the
          things that are different now.
        </p>
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
          <ul className="cells grid sm:grid-cols-2 lg:grid-cols-3">
            {changes.map((c) => (
              <li key={c.title} className="flex flex-col gap-2 bg-surface p-5">
                <h3 className="font-medium">{c.title}</h3>
                <p className="text-sm leading-relaxed text-pretty text-ink-2">
                  <RichText text={c.body} />
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <WatchFor items={watchFor} />
      <ChapterFooter slug="first-race" />
    </article>
  );
}

function Section({
  id,
  title,
  eyebrow,
  figure,
  children,
}: {
  id: string;
  title: string;
  eyebrow?: string;
  /** The graphic for this section, shown full width below the text. */
  figure?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      {eyebrow && <p className="label mb-3">{eyebrow}</p>}
      <h2 id={`${id}-title`} className="font-display text-3xl font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      {figure && <div className="mt-8">{figure}</div>}
    </section>
  );
}

function PointsChart() {
  const max = points.race[0];
  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-surface p-5 md:grid-cols-[2fr_1fr]">
      <div>
        <p className="label">Grand prix</p>
        <ol className="mt-4 flex h-40 items-end gap-1.5">
          {points.race.map((p, i) => (
            <li key={i} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="tnum font-mono text-xs text-ink-2">{p}</span>
              <span className="w-full rounded-t-md bg-coast" style={{ height: `${(p / max) * 110}px` }} />
              <span className="tnum font-mono text-[10px] text-ink-3">P{i + 1}</span>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <p className="label">Sprint</p>
        <ol className="mt-4 flex h-40 items-end gap-1">
          {points.sprint.map((p, i) => (
            <li key={i} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="tnum font-mono text-xs text-ink-2">{p}</span>
              <span className="w-full rounded-t-md bg-ink-3" style={{ height: `${(p / max) * 110}px` }} />
              <span className="tnum font-mono text-[10px] text-ink-3">P{i + 1}</span>
            </li>
          ))}
        </ol>
      </div>
      <SeasonExample />
    </div>
  );
}

/** A real season's top five, to show what those points add up to over a year. */
function SeasonExample() {
  const { year, standings } = points.example;
  const [champion, runnerUp] = standings;
  const mostWins = standings.reduce((a, b) => (b.wins > a.wins ? b : a));
  const surname = (name: string) => name.split(" ").slice(1).join(" ");
  const wins = (n: number) => `${n} ${n === 1 ? "win" : "wins"}`;
  // small numbers in a sentence read better as words
  const word = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] ?? String(n);
  const margin = champion.points - runnerUp.points;
  return (
    <div className="border-t border-line pt-5 md:col-span-2">
      <p className="label">How it adds up: the {year} title</p>
      <ol className="mt-4 flex flex-col gap-2.5">
        {standings.map((s, i) => (
          <li key={s.driver} className="grid grid-cols-[1.5rem_5.25rem_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[1.5rem_8rem_1fr_auto_3.5rem]">
            <span className="tnum font-mono text-xs text-ink-3">P{i + 1}</span>
            {/* on a phone the wins sit under the name, so the bar keeps its room */}
            <span className="min-w-0">
              <span className="block truncate sm:hidden">{surname(s.driver)}</span>
              <span className="block text-xs text-ink-3 tnum sm:hidden">{wins(s.wins)}</span>
              <span className="hidden truncate sm:block">{s.driver}</span>
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full"
                style={{ width: `${(s.points / champion.points) * 100}%`, background: grid.find((t) => t.slug === s.team)?.color }}
              />
            </span>
            <span className="tnum text-right font-mono text-xs">
              {s.points}
              <span aria-hidden className="text-ink-3"> pts</span>
              <span className="sr-only"> points</span>
            </span>
            <span className="hidden text-right text-xs text-ink-3 tnum sm:block">{wins(s.wins)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-ink-2">
        {mostWins === champion
          ? `${surname(champion.driver)} won the most races and the title, ${word(margin)} points clear.`
          : `${surname(mostWins.driver)} won the most races, ${word(mostWins.wins)}, but ${surname(champion.driver)} took the title by ${word(margin)} points. Scoring every weekend counts as much as winning.`}
      </p>
    </div>
  );
}
