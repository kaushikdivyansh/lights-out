import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { CompoundRange, TyreLineup } from "@/components/tyres/Compounds";
import { CrossoverChart } from "@/components/tyres/CrossoverChart";
import { StintSimulator } from "@/components/tyres/StintSimulator";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";
import { bestStrategy } from "@/lib/tyres";

const chapter = getChapter("tyres")!;
const { tyres } = season;

export const metadata: Metadata = {
  title: "Tyres",
  description:
    "F1 tyres explained visually: the five Pirelli compounds, soft vs medium vs hard, rain tyres, degradation and the cliff, and a race-strategy simulator to plan your own stops.",
  alternates: { canonical: "/tyres" },
};

const wear: { name: string; body: string; art: ReactNode }[] = [
  {
    name: "Degradation",
    body: "Every lap wears the tread a little, and the car gets a little slower. Teams call it [[degradation|deg]], and how fast it happens decides how many stops a race needs.",
    art: <path d="M6 12 L18 15 L30 19 L42 24 L54 30" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />,
  },
  {
    name: "The cliff",
    body: "Push a tyre too far and it doesn’t fade gently: it falls off [[cliff|the cliff]]. Lap times drop by seconds and the driver has to pit.",
    art: <path d="M6 12 L32 16 Q38 17 42 26 L46 36" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" />,
  },
  {
    name: "Graining",
    body: "Little rolls of rubber tear off and stick back to the tread, so the tyre slides on them. [[graining|Graining]] often clears after a few laps of careful driving.",
    art: (
      <g fill="currentColor">
        {[10, 20, 30, 40, 50, 15, 25, 35, 45].map((x, i) => (
          <ellipse key={i} cx={x} cy={i < 5 ? 16 : 26} rx="3.5" ry="1.6" />
        ))}
      </g>
    ),
  },
  {
    name: "Blistering",
    body: "When the inside of the tyre gets too hot, bubbles form and burst, leaving chunks missing from the tread. [[blistering|Blistering]] doesn’t recover.",
    art: (
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="16" cy="20" r="5" />
        <circle cx="32" cy="16" r="3.5" />
        <circle cx="44" cy="24" r="6" />
      </g>
    ),
  },
  {
    name: "Flat spot",
    body: "Lock a wheel under braking and it skids on one patch, scrubbing it flat. After a [[lock-up]] the car vibrates every time that spot comes round.",
    art: (
      <g fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M20 8 A14 14 0 1 0 40 8" />
        <path d="M20 8 L40 8" strokeLinecap="round" />
      </g>
    ),
  },
];

const watchFor = [
  "The coloured stripe on the tyre wall. Red, yellow or white tells you which compound each driver is on, and who still has to make their stop.",
  "Lap times on the timing screen creeping up late in a [[stint]]. When they suddenly jump by a second or more, a driver has hit [[cliff|the cliff]].",
  "A drying track after rain. The first driver to gamble on slicks is betting on the [[crossover]]: get it right and they gain seconds a lap.",
];

export default function TyresPage() {
  const best = bestStrategy();
  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">Tyres</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          Four patches of rubber are the only parts of the car touching the road. Every bit of braking, cornering and
          acceleration goes through them. Look after them and you win; wear them out and you crawl home.
        </p>
      </header>

      <Section id="compounds" eyebrow="Soft, medium, hard" title="Five rubbers, three per race" figure={<CompoundRange />}>
        <p>
          {tyres.supplier} makes {tyres.dry.length} dry tyres for {season.year}, from the hardest, {tyres.dry[0]}, to the
          softest, {tyres.dry[tyres.dry.length - 1]}. They look identical apart from the coloured stripe; the difference is
          in how soft and sticky the rubber is.
        </p>
        <p>
          For each race, {tyres.supplier} picks three neighbouring ones and calls them hard (white), medium (yellow) and
          soft (red). So “soft” is a different rubber at a rough, hot track than at a smooth street circuit.
        </p>
      </Section>

      <Section id="lineup" eyebrow="Every kind of weather" title="Slicks, inters and wets" figure={<TyreLineup />}>
        <p>
          The dry tyres are slicks: completely smooth, for the most rubber on the road. When it rains, a slick
          aquaplanes on the water, so there are two grooved tyres too. The{" "}
          <RichText text="[[intermediate|intermediate]]" /> is for a damp track; the full wet, with deep grooves, pumps
          water out from under the car in heavy rain.
        </p>
        <p>
          On a normal weekend each driver gets {tyres.allocation.dry} sets of dry tyres (usually{" "}
          {tyres.allocation.drySplit.soft} soft, {tyres.allocation.drySplit.medium} medium and{" "}
          {tyres.allocation.drySplit.hard} hard), plus {tyres.allocation.intermediate} sets of intermediates and{" "}
          {tyres.allocation.wet} of wets, for practice, qualifying and the race.
        </p>
      </Section>

      <Section id="strategy" eyebrow="Strategy" title="Plan your own race" figure={<StintSimulator best={best} />}>
        <p>
          A soft tyre is fastest, but it wears out quickly. A hard tyre is slower, but lasts. And in a dry race every
          driver must use at least {tyres.compoundsPerDryRace === 2 ? "two" : tyres.compoundsPerDryRace} different
          compounds, so everyone has to stop at least once.
        </p>
        <p>
          Try it: choose the tyres for each <RichText text="[[stint]]" /> and the lap you pit. Stop too early and the
          next tyres have to last too long; stop too late and you fall off <RichText text="[[cliff|the cliff]]" />. The
          gap between good plans is often just a second or two, which is why strategists sweat every decision.
        </p>
      </Section>

      <section aria-labelledby="wear" className="border-t border-line py-16">
        <p className="label">Wear and tear</p>
        <h2 id="wear" className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
          How a tyre dies
        </h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-pretty text-ink-2">
          Tyres only grip well in a narrow temperature window. Too cold and they slide; too hot and they wear out fast.
          Before they go on the car, dry tyres are warmed in electric blankets, and drivers spend the whole race trying
          to keep them in that window.
        </p>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
          {wear.map((w) => (
            <li key={w.name} className="flex flex-col gap-3 bg-surface p-5">
              <svg viewBox="0 0 60 40" className="h-10 w-14 text-ink-3" aria-hidden>
                {w.art}
              </svg>
              <h3 className="font-medium">{w.name}</h3>
              <p className="text-sm leading-relaxed text-pretty text-ink-2">
                <RichText text={w.body} />
              </p>
            </li>
          ))}
        </ul>
      </section>

      <Section id="rain" eyebrow="Changing conditions" title="When to switch in the rain" figure={<CrossoverChart />}>
        <p>
          Rain makes strategy a guessing game. Each kind of tyre is fastest in a different range of wetness, and the
          point where the next one becomes quicker is the <RichText text="[[crossover]]" />. Pit too soon and you
          slither around; too late and rivals on the right tyres fly past. Drag the slider to see where the lines cross.
        </p>
      </Section>

      <WatchFor items={watchFor} />
      <ChapterFooter slug="tyres" />
    </article>
  );
}

function Section({
  id,
  eyebrow,
  title,
  figure,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  figure: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      <p className="label">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      <div className="mt-8 max-w-4xl">{figure}</div>
    </section>
  );
}
