import type { Metadata } from "next";
import { ChapterFooter } from "@/components/ChapterFooter";
import { BuildsOn } from "@/components/ChapterLink";
import { BankingDiagram } from "@/components/corners/BankingDiagram";
import { CornerSim, type Step } from "@/components/corners/CornerSim";
import { JsonLd } from "@/components/JsonLd";
import { RichText } from "@/components/RichText";
import { Term } from "@/components/Term";
import { SpeedUnitLabel, SpeedValue } from "@/components/units";
import { WatchFor } from "@/components/WatchFor";
import { getChapter } from "@/lib/chapters";
import { anatomyCorner, cornerTypes } from "@/lib/corners";
import { chapterJsonLd } from "@/lib/structured-data";
import { simulateCorner } from "@/lib/track/sim";

const chapter = getChapter("corners")!;

export const metadata: Metadata = {
  title: "Corners",
  description: "Hairpins, chicanes, esses, sweepers and kinks: the kinds of corner in Formula 1 and how drivers attack each one.",
  alternates: { canonical: "/corners" },
};

const steps: Step[] = [
  {
    key: "brake",
    title: "Braking point",
    body: "The last possible moment to hit the brakes. Drivers pick a marker, like a board or a patch of tarmac, then stamp on the pedal and feel up to [[g-force|5 g]] throw them forward.",
  },
  {
    key: "turnIn",
    title: "Turn-in",
    body: "Where the steering starts. Turn in too early and the car runs out of road on the exit; too late and it misses the inside of the corner.",
  },
  {
    key: "apex",
    title: "Apex",
    body: "The point where the car gets closest to the inside of the corner, usually riding the [[kerb]]. It’s also about where the car is slowest.",
  },
  {
    key: "exit",
    title: "Exit",
    body: "The driver unwinds the steering, squeezes the throttle and lets the car run out to the edge. A good exit means more speed all the way down the next straight.",
  },
];

const watchFor = [
  "The [[braking-point|braking zones]] at the end of long straights. That’s where most overtakes happen. The chasing car brakes a few metres later and dives down the inside.",
  "Cars riding the [[kerb|kerbs]] through chicanes. Every bit of kerb a driver uses is steering they don’t have to do, so the best lines bounce right over them.",
];

const legend = [
  { color: "var(--brake)", label: "Braking" },
  { color: "var(--coast)", label: "Cornering" },
  { color: "var(--throttle)", label: "Throttle" },
];

export default function CornersPage() {
  const anatomy = simulateCorner(anatomyCorner.segments, { entryKmh: anatomyCorner.entryKmh });
  const corners = cornerTypes.map((c) => ({ ...c, sim: simulateCorner(c.segments, { entryKmh: c.entryKmh }) }));
  const bySpeed = [...corners].sort((a, b) => a.sim.minKmh - b.sim.minKmh);

  return (
    <article className="mx-auto max-w-6xl px-4 sm:px-6">
      <JsonLd data={chapterJsonLd(chapter)} />
      <header className="max-w-2xl pt-16 pb-12 sm:pt-24">
        <p className="label">Chapter {chapter.number}</p>
        <h1 className="mt-4 font-display text-5xl font-semibold tracking-[-0.015em] text-balance sm:text-6xl">Corners</h1>
        <p className="mt-5 text-lg leading-relaxed text-pretty text-ink-2">
          A race track is a string of straights joined by corners. On the straights you go flat out. Corners are where
          drivers make up time, and every kind asks for something different.
        </p>
        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2" aria-label="Colour key">
          {legend.map((l) => (
            <li key={l.label} className="flex items-center gap-2 text-sm text-ink-2">
              <span className="h-[3px] w-5 rounded-full" style={{ background: l.color }} />
              {l.label}
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-pretty text-ink-3">
          New for 2026: watch the wings. On the straights they open into{" "}
          <span className="text-throttle-ink">
            <Term slug="straight-mode">Straight Mode</Term>
          </span>{" "}
          to cut <Term slug="drag">drag</Term>, then snap back to <Term slug="corner-mode">Corner Mode</Term> for grip the
          moment the driver brakes or lifts. Every driver gets it. Together with{" "}
          <Term slug="overtake-mode">Overtake Mode</Term>, it replaces <Term slug="drs">DRS</Term>.
        </p>
        <BuildsOn slug={chapter.slug} />
      </header>

      <section aria-labelledby="anatomy" className="border-t border-line py-16">
        <div className="mb-8 max-w-2xl">
          <h2 id="anatomy" className="font-display text-3xl font-semibold tracking-[-0.01em]">
            Anatomy of a corner
          </h2>
          <p className="mt-3 leading-relaxed text-pretty text-ink-2">
            Watch the car. It doesn’t follow the middle of the road. It starts on the outside, cuts to the inside,
            then drifts back out. This <Term slug="racing-line">racing line</Term> makes the bend as gentle as
            possible, and the car can take a gentler bend faster. Every corner is driven in four beats.
          </p>
        </div>
        <CornerSim data={anatomy} variant="anatomy" steps={steps} label="A 90-degree right-hander with the racing line and four numbered points" />
      </section>

      <section aria-labelledby="types" className="border-t border-line py-16">
        <div className="mb-12 max-w-2xl">
          <h2 id="types" className="font-display text-3xl font-semibold tracking-[-0.01em]">
            Seven kinds of corner
          </h2>
          <p className="mt-3 leading-relaxed text-pretty text-ink-2">
            Commentators name corners by their shape. Each graphic below runs the same simulated car through its corner, so you
            can compare how hard it brakes and how fast it goes.
          </p>
        </div>

        <div className="flex flex-col gap-20">
          {corners.map((c, i) => (
            <section key={c.id} id={c.id} aria-labelledby={`${c.id}-title`} className="grid scroll-mt-20 gap-6 lg:grid-cols-12 lg:gap-10">
              <div className={`lg:col-span-7 ${i % 2 ? "lg:order-2" : ""}`}>
                <CornerSim data={c.sim} label={`${c.name}: track diagram with the racing line`} />
              </div>
              <div className={`flex flex-col lg:col-span-5 lg:pt-4 ${i % 2 ? "lg:order-1" : ""}`}>
                <span className="label tnum">{String(i + 1).padStart(2, "0")}</span>
                <h3 id={`${c.id}-title`} className="mt-3 text-2xl font-semibold tracking-[-0.02em]">
                  {c.name}
                </h3>
                <p className="mt-1 text-ink-3">{c.tagline}</p>
                <p className="mt-4 leading-relaxed text-pretty text-ink-2">
                  <RichText text={c.body} />
                </p>
                <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
                  <Stat label="Slowest point" value={<SpeedValue kmh={c.sim.minKmh} />} unit={<SpeedUnitLabel />} />
                  <Stat label="Peak sideways" value={c.sim.maxLatG.toFixed(1)} unit="g" />
                </dl>
                <div className="mt-6">
                  <p className="label">Where to see one</p>
                  <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-2">
                    {c.examples.map((e) => (
                      <li key={e} className="flex gap-2.5">
                        <span aria-hidden className="mt-[9px] h-px w-3 shrink-0 bg-ink-3" />
                        {e}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="banking" className="grid gap-8 border-t border-line py-16 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <h2 id="banking" className="font-display text-3xl font-semibold tracking-[-0.01em]">
            Banked corners
          </h2>
          <p className="mt-3 leading-relaxed text-pretty text-ink-2">
            Almost every F1 corner is flat. A few tilt inwards like a velodrome. When the road leans, it pushes the car
            partly sideways, towards the inside of the corner. That push does some of the turning for free, so the tyres
            have less work to do and the car can go faster.
          </p>
          <p className="mt-4 leading-relaxed text-pretty text-ink-2">
            Zandvoort in the Netherlands has two of the steepest banked turns F1 has raced on, steeper than the oval at
            Indianapolis. Drag the slider to see how much grip that saves.
          </p>
        </div>
        <div className="lg:col-span-7">
          <BankingDiagram />
        </div>
      </section>

      <section aria-labelledby="spectrum" className="border-t border-line py-16">
        <div className="mb-8 max-w-2xl">
          <h2 id="spectrum" className="font-display text-3xl font-semibold tracking-[-0.01em]">
            Slow, medium, fast
          </h2>
          <p className="mt-3 leading-relaxed text-pretty text-ink-2">
            Engineers sort corners by their minimum speed, because each band needs a different car. Slow corners reward{" "}
            <Term slug="traction">traction</Term> and a nimble front end. Fast ones reward{" "}
            <Term slug="downforce">downforce</Term>. No car is best at everything, which is why the
            pecking order changes from track to track.
          </p>
        </div>
        {/* Each row is one 44px tap target: the name's link stretches over its bar and speed. Names wrap rather than
            truncate, since the phone column is too narrow for "High-speed sweeper". */}
        <ol className="flex flex-col">
          {bySpeed.map((c) => {
            const kmh = c.sim.minKmh;
            const band = kmh < 120 ? "Slow" : kmh < 200 ? "Medium" : "Fast";
            return (
              <li
                key={c.id}
                className="group relative grid min-h-11 grid-cols-[7.5rem_1fr_4.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_6rem]"
              >
                <a
                  href={`#${c.id}`}
                  className="row-link leading-snug text-ink-2 transition-colors group-hover:text-ink after:absolute after:inset-0 after:content-['']"
                >
                  {c.name}
                </a>
                <span className="h-2 rounded-full bg-surface-2">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(kmh / 340) * 100}%`,
                      background: band === "Slow" ? "var(--brake)" : band === "Medium" ? "var(--coast)" : "var(--throttle)",
                    }}
                  />
                </span>
                <span className="tnum text-right font-mono text-ink-2">
                  <SpeedValue kmh={kmh} />{" "}
                  <span className="text-ink-3">
                    <SpeedUnitLabel />
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <WatchFor items={watchFor} />
      <ChapterFooter slug="corners" />
    </article>
  );
}

function Stat({ label, value, unit }: { label: string; value: React.ReactNode; unit: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 bg-surface px-4 py-3">
      <dt className="label">{label}</dt>
      <dd className="flex items-baseline gap-1">
        <span className="tnum font-mono text-xl font-medium tracking-tight">{value}</span>
        <span className="font-mono text-xs text-ink-3">{unit}</span>
      </dd>
    </div>
  );
}
