import type { Metadata } from "next";
import { ChapterFooter } from "@/components/ChapterFooter";
import { GripCircle } from "@/components/handling/GripCircle";
import { HandlingSim } from "@/components/handling/HandlingSim";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { chapterJsonLd } from "@/lib/structured-data";
import { simulateCorner } from "@/lib/track/sim";

const chapter = getChapter("handling")!;

export const metadata: Metadata = {
  title: "Handling",
  description:
    "Understeer and oversteer explained visually: what they look like, why they happen, and how F1 drivers catch a car that won’t turn or a rear that steps out.",
  alternates: { canonical: "/handling" },
};

const behaviours = [
  {
    key: "under",
    name: "Understeer",
    radio: "“No front end.” “The car won’t turn.”",
    what: "The front tyres run out of grip first. The driver turns the wheel, but the car carries on wider than they asked, towards the outside of the corner.",
    spot: "Cars running wide on the exit, over the outside [[kerb]] and onto the run-off.",
    fix: "Slow down more before turning in and ease off the steering, so the front tyres can grip again. Winding on more lock only makes it worse.",
  },
  {
    key: "over",
    name: "Oversteer",
    radio: "“The rear is loose.” “Snappy on entry.”",
    what: "The rear tyres let go first. The back of the car swings out and the car rotates more than the driver asked, pointing towards the inside of the corner.",
    spot: "Quick flicks of the steering the opposite way on the onboard camera, and puffs of tyre smoke from the rear.",
    fix: "Catch it with [[counter-steer|opposite lock]] and be gentle with the throttle. Too much power on the exit is the usual cause.",
  },
  {
    key: "neutral",
    name: "Balanced",
    radio: "“The balance is good.”",
    what: "Both ends reach their limit together. The car goes where it’s pointed, right on the edge of grip. This is what drivers and engineers chase all weekend.",
    spot: "A driver who looks calm and slow on the onboard, and then sets the fastest lap.",
    fix: "Nothing to fix. A slightly [[oversteer|oversteery]] car is often quicker, but harder to drive.",
  },
];

const causes = {
  under: [
    "Arriving too fast, or braking too late into the corner",
    "Cold or worn front tyres",
    "Too little front wing",
    "Following another car closely: its turbulent air steals front [[downforce]]",
  ],
  over: [
    "Too much throttle on the exit (power oversteer)",
    "Lifting off mid-corner, which takes weight off the rear tyres",
    "Worn rear tyres late in a stint",
    "Too much front wing",
  ],
};

const watchFor = [
  "The exit of slow corners. A car that runs wide on to the [[kerb]] has [[understeer|understeered]]; one that wiggles as the driver gets on the power has snapped into [[oversteer]].",
  "Onboard steering. Smooth, small inputs mean a well-balanced car. Quick flicks of [[counter-steer|opposite lock]] mean the rear is fighting the driver.",
  "Puffs of white smoke under braking: a [[lock-up]]. The tyre skids and wears a flat spot that the driver will feel for the rest of the stint.",
];

export default function HandlingPage() {
  const corner = simulateCorner(
    [
      ["straight", 75],
      ["right", 22, 90],
      ["straight", 55],
    ],
    { entryKmh: 210 },
  );

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 text-5xl font-semibold tracking-[-0.035em] sm:text-6xl">Handling</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          Listen to team radio and you’ll hear drivers complain that the car won’t turn, or that the rear is loose.
          They’re describing which end of the car runs out of grip first. Get that right and the car flies.
        </p>
      </header>

      <section aria-labelledby="ends" className="border-t border-line py-16">
        <p className="label">Grip at both ends</p>
        <h2 id="ends" className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
          Understeer and oversteer
        </h2>
        <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">
          <p>
            The front tyres steer the car; the rear tyres push it. Each pair has a limit, and in every corner one of them
            reaches it first. How evenly the grip is shared is the car’s <RichText text="[[balance]]" />.
          </p>
          <p>
            Try all three below, then drag the front wing between them. More wing means more grip at the front. Watch the
            steering wheel, and which tyres leave skid marks.
          </p>
        </div>
        <div className="mt-8 max-w-4xl">
          <HandlingSim data={corner} label="A car taking a right-hand corner, showing understeer or oversteer" />
        </div>

        <ul className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-3">
          {behaviours.map((b) => (
            <li key={b.key} className="flex flex-col gap-4 bg-surface p-5">
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.02em]">{b.name}</h3>
                <p className="mt-1 text-sm text-ink-3 italic">{b.radio}</p>
              </div>
              <p className="leading-relaxed text-pretty text-ink-2">
                <RichText text={b.what} />
              </p>
              <dl className="flex flex-col gap-3 text-sm">
                <div>
                  <dt className="label">How to spot it</dt>
                  <dd className="mt-1.5 leading-relaxed text-pretty text-ink-2">
                    <RichText text={b.spot} />
                  </dd>
                </div>
                <div>
                  <dt className="label">What the driver does</dt>
                  <dd className="mt-1.5 leading-relaxed text-pretty text-ink-2">
                    <RichText text={b.fix} />
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="circle" className="border-t border-line py-16">
        <p className="label">The grip budget</p>
        <h2 id="circle" className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
          You can’t have it all
        </h2>
        <div className="mt-4 flex max-w-2xl flex-col gap-4 leading-relaxed text-pretty text-ink-2">
          <p>
            A tyre has one budget of grip to spend on braking, turning or accelerating. Spend it all on braking and there’s
            none left to turn with. Engineers draw this as a <RichText text="[[grip-circle|grip circle]]" />: stay inside
            it and the tyre grips, poke outside and it slides.
          </p>
          <p>
            The quickest drivers keep the tyre right on the edge of the circle the whole way through a corner, easing off
            the brake as they add steering. That overlap is called trail braking.
          </p>
        </div>
        <div className="mt-8 max-w-4xl">
          <GripCircle />
        </div>
      </section>

      <section aria-labelledby="why" className="border-t border-line py-16">
        <p className="label">Why it happens</p>
        <h2 id="why" className="mt-3 text-3xl font-semibold tracking-[-0.025em]">
          What tips a car one way or the other
        </h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-pretty text-ink-2">
          Engineers tune the balance with the wings, suspension and tyre pressures. But it changes all race long: as fuel
          burns off, as the tyres wear, and as the wind shifts.
        </p>
        <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">
          {(
            [
              ["Understeer comes from", causes.under],
              ["Oversteer comes from", causes.over],
            ] as const
          ).map(([title, list]) => (
            <div key={title} className="bg-surface p-5">
              <h3 className="font-medium">{title}</h3>
              <ul className="mt-3 flex flex-col gap-2 text-sm text-ink-2">
                {list.map((c) => (
                  <li key={c} className="flex gap-2.5 leading-relaxed">
                    <span aria-hidden className="mt-[10px] h-px w-3 shrink-0 bg-ink-3" />
                    <span>
                      <RichText text={c} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <WatchFor items={watchFor} />
      <ChapterFooter slug="handling" />
    </article>
  );
}
