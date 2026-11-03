import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ChapterFooter } from "@/components/ChapterFooter";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { BrakingStyles } from "@/components/styles/BrakingStyles";
import { SetupWindow } from "@/components/styles/SetupWindow";
import { StyleCompare } from "@/components/styles/StyleCompare";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { season } from "@/lib/season";
import { chapterJsonLd } from "@/lib/structured-data";
import { simulateCorner, type Segment } from "@/lib/track/sim";

const chapter = getChapter("driving-styles")!;

export const metadata: Metadata = {
  title: "Driving styles",
  description:
    "How F1 drivers differ: V-shaped and U-shaped cornering, trail braking, the car balance each driver wants, why teammates can't always share a setup, and how 2026's battery rules changed driving.",
  alternates: { canonical: "/driving-styles" },
};

// The two corners for the V-or-U comparison: a slow hairpin onto a straight, and a fast bend.
const STYLE_CORNERS: { id: string; name: string; segments: Segment[]; entryKmh: number }[] = [
  {
    id: "hairpin",
    name: "Hairpin",
    segments: [
      ["straight", 150],
      ["left", 15, 180],
      ["straight", 200],
    ],
    entryKmh: 310,
  },
  {
    id: "fast",
    name: "Fast corner",
    segments: [
      ["straight", 140],
      ["right", 90, 90],
      ["straight", 250],
    ],
    entryKmh: 310,
  },
];

/*
  Sources (checked November 2026): The Race (Edd Straw on Norris and Piastri;
  Ben Anderson on pointy front ends; Mark Hughes on Alonso; on Button; Jon Noble
  on super clipping; Albon on Red Bull), Motor Sport (Hughes on rotation; Herbert
  in 1995), formula1.com (Barnard on Schumacher; Prost's Hall of Fame entry;
  Palmer's Racing ID), Autosport (Hamilton and Leclerc; the 2026 rule fix),
  ESPN (the Miami rule changes), RacingNews365 (Verstappen), RaceFans (Gasly)
  and The Drive (Senna's throttle). Wording is paraphrased, not quoted.
*/
const legends = [
  {
    name: "Ayrton Senna",
    trait: "The throttle stabber",
    body: "On old onboard footage you can hear him stab the throttle in quick bursts through the middle of a corner. Why he did it is still debated: to keep the turbo spinning, to feel for grip, or to steer the car with the rear.",
  },
  {
    name: "Alain Prost",
    trait: "The Professor",
    body: "Nicknamed for how he thought a race through. He drove smoothly and went easy on the brakes and tyres early in a race, keeping something in hand for a late charge.",
  },
  {
    name: "Michael Schumacher",
    trait: "Off the front",
    body: "According to his designer John Barnard, he wanted a car that turned in sharply and handled a loose rear himself, a setup most drivers hated. His Benetton teammate Johnny Herbert tried his settings and couldn’t make them work.",
  },
  {
    name: "Jenson Button",
    trait: "The feel",
    body: "He looked like the smoothest driver on the grid, but his race engineer said his feet were busy balancing the car so his hands could stay calm. That feel made him brilliant when grip kept changing: seven of his 15 wins came in rain-affected races.",
  },
  {
    name: "Fernando Alonso",
    trait: "Drives around problems",
    body: "Give him a car that won’t turn and he finds a way: in his Renault days he leaned into the [[understeer]], using sharp steering and the brakes to pitch the car into corners.",
  },
  {
    name: "Max Verstappen",
    trait: "The pointy front",
    body: "He likes a front end that turns in quickly and strongly, and copes with a nervous rear that would unsettle most drivers. It lets him rotate the car early and get back on the power sooner.",
  },
];

const watchFor = [
  "An onboard camera through a slow corner. Does the driver turn sharply and straighten up early, or sweep round in one smooth arc? That’s V or U.",
  "Teammates’ sector times. One is often quicker in slow corners and the other in fast ones. That’s a clue to their styles, and to which way the car’s [[setup]] leans.",
  "A car slowing slightly before the end of a straight with the throttle still flat. That’s the battery recharging, a trick new this season called [[super-clipping|super clipping]].",
];

export default function DrivingStylesPage() {
  const corners = STYLE_CORNERS.map((c) => ({
    id: c.id,
    name: c.name,
    u: simulateCorner(c.segments, { entryKmh: c.entryKmh, style: "u" }),
    v: simulateCorner(c.segments, { entryKmh: c.entryKmh, style: "v" }),
  }));
  const [hairpin, fast] = corners;
  const fastGap = fast.v.duration - fast.u.duration;

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] sm:text-6xl">Driving styles</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          Put two drivers in the same car and they’ll find different ways to be fast. They brake differently, shape the corner differently
          and want the car to feel different. Here’s how, and why it means teammates can’t always share a setup.
        </p>
      </header>

      <Section id="v-or-u" title="V or U" figure={<StyleCompare corners={corners} />}>
        <p>
          A <strong className="font-medium text-ink">V-shaped</strong> driver brakes late and hard in a straight line, turns the car sharply
          around the <RichText text="[[apex]]" /> and gets it pointing straight early, so they can get back on the power sooner. A{" "}
          <strong className="font-medium text-ink">U-shaped</strong> driver brakes a little earlier and more gently and drives one rounder
          arc, keeping more speed through the middle of the corner.
        </p>
        <p>
          Neither is simply faster. Play both corners. Through the hairpin the two cars finish{" "}
          {Math.abs(hairpin.v.duration - hairpin.u.duration) < 0.05 ? "level" : "close"}, but through the fast corner the U line is{" "}
          {fastGap > 1 ? "more than a second" : `${fastGap.toFixed(1)} s`} quicker. Most drivers mix the two and lean one way. In 2025,
          The Race described McLaren’s Lando Norris as a U-shaped driver who carries speed into corners, and teammate Oscar Piastri as
          leaning towards a V, which suited the slow hairpins.
        </p>
      </Section>

      <Section id="braking" title="Brake, then turn, or trail it" figure={<BrakingStyles />}>
        <p>
          <RichText text="The simplest way into a corner is to finish braking in a straight line, then turn. Most F1 drivers [[trail-braking|trail-brake]] instead: they keep some brake on as they turn in and ease it off as the steering builds." />
        </p>
        <p>
          <RichText text="Keeping a little brake on keeps weight on the front tyres, so they bite and the car turns. Release it too fast and the front washes wide; too slowly and the rear can step out. Done well, the tyres stay at the edge of their [[grip-circle|grip circle]] all the way to the apex, and the car pivots into the corner." />
        </p>
      </Section>

      <Section id="balance" title="Pointy or planted" figure={<SetupWindow />}>
        <p>
          <RichText text="Drivers also differ in how they want the car to behave. Some like a [[pointy-front|pointy front end]] that turns in instantly and live with a rear that can snap. Most prefer a planted rear that gives them confidence in fast corners, and accept a little [[understeer]] for it." />
        </p>
        <p>
          <RichText text="Teammates drive the same car, and the team can only tune its [[setup]] so far. A car whose sweet spot suits one driver can push the other out of theirs. Slide the setup to see who gains. (The lap times are a teaching model, not real data.)" />
        </p>
      </Section>

      <section aria-labelledby="red-bull" className="border-t border-line py-16">
        <h2 id="red-bull" className="font-display text-3xl font-semibold tracking-[-0.01em]">
          Red Bull’s second seat
        </h2>
        <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">
          <p>
            Since 2019 a string of drivers has struggled alongside Max Verstappen: Pierre Gasly, Alex Albon, Sergio Pérez, Liam Lawson and
            Yuki Tsunoda. They described a car with a very responsive front and a nervous rear that was hard to trust. Albon said the car
            was set up around its lead driver; Red Bull says it isn’t built around any one driver.
          </p>
          <p>
            Either way, the car’s sweet spot sat where Verstappen is comfortable and few others are. That’s the problem from the chart above,
            played out at the front of the grid.
          </p>
        </div>
      </section>

      <section aria-labelledby="legends" className="border-t border-line py-16">
        <h2 id="legends" className="font-display text-3xl font-semibold tracking-[-0.01em]">
          Six drivers, six ways to be fast
        </h2>
        <ul className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {legends.map((l) => (
            <li key={l.name} className="flex flex-col gap-2 bg-surface p-5">
              <p className="label">{l.trait}</p>
              <h3 className="text-lg font-semibold tracking-[-0.015em]">{l.name}</h3>
              <p className="text-sm leading-relaxed text-pretty text-ink-2">
                <RichText text={l.body} />
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-2xl leading-relaxed text-pretty text-ink-2">
          Styles aren’t fixed. Lewis Hamilton, known as a late braker, had to change when he moved to Ferrari in 2025. He used engine braking
          for the first time in his career.
        </p>
      </section>

      <section aria-labelledby="battery" className="border-t border-line py-16">
        <p className="label">New for {season.year}</p>
        <h2 id="battery" className="mt-3 font-display text-3xl font-semibold tracking-[-0.01em]">
          Driving the battery
        </h2>
        <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">
          <p>
            <RichText
              text={`From ${season.year}, about half of a car’s power comes from its battery, and there isn’t enough energy to use it everywhere. So drivers manage it through the lap. They [[lift-and-coast|lift and coast]] before some braking zones so the motor can [[recharge]], and on some straights the car harvests even with the throttle flat, slowing before the braking point. That’s called [[super-clipping|super clipping]].`}
            />
          </p>
          <p>
            Drivers complained that qualifying laps had turned into energy management. From the Miami Grand Prix in May the FIA changed the
            rules so less of it is needed, but deciding where to spend and where to save is now part of every driver’s style.
          </p>
        </div>
      </section>

      <WatchFor items={watchFor} />
      <ChapterFooter slug="driving-styles" />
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
  eyebrow?: string;
  title: string;
  figure: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 border-t border-line py-16">
      {eyebrow && <p className="label mb-3">{eyebrow}</p>}
      <h2 id={`${id}-title`} className="font-display text-3xl font-semibold tracking-[-0.01em]">
        {title}
      </h2>
      <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">{children}</div>
      <div className="mt-8 max-w-4xl">{figure}</div>
    </section>
  );
}
