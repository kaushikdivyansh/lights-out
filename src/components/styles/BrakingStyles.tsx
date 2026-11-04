/*
  Two ways to get from braking to turning. On the left of each panel, the
  driver's brake and steering through the corner entry; on the right, the same
  inputs on the grip circle (braking down, turning across). Braking then turning
  cuts through the middle of the circle, where the tyres have grip to spare;
  trail braking eases off the brake as the steering comes in, so it runs round
  the edge and uses all of it.

  Steering is drawn in blue, not green: green means throttle everywhere else on the site.
*/

import { ArrowText } from "@/components/Arrow";

type Trace = { name: string; note: string; brake: (x: number) => number; steer: (x: number) => number };

const ramp = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

const TRACES: Trace[] = [
  {
    name: "Brake, then turn",
    note: "All the braking happens in a straight line. Only once the brakes are off does the steering start, so for a moment the tyres are doing very little.",
    brake: (x) => 1 - ramp(0.42, 0.5, x),
    steer: (x) => ramp(0.52, 0.68, x),
  },
  {
    name: "Trail braking",
    note: "The driver keeps some brake on as they turn in and eases it off as the steering builds. The tyres stay at their limit the whole way to the apex.",
    brake: (x) => (x < 0.35 ? 1 : Math.cos((Math.PI / 2) * ramp(0.35, 0.72, x))),
    steer: (x) => (x < 0.35 ? 0 : Math.sin((Math.PI / 2) * ramp(0.35, 0.72, x))),
  },
];

const W = 260;
const H = 96;
const N = 60;
const xs = Array.from({ length: N + 1 }, (_, i) => i / N);

function line(f: (x: number) => number) {
  return xs.map((x) => `${(x * W).toFixed(1)},${(8 + (1 - f(x)) * (H - 16)).toFixed(1)}`).join(" ");
}

export function BrakingStyles() {
  return (
    <ul className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">
      {TRACES.map((tr) => (
        <li key={tr.name} className="flex flex-col gap-4 bg-surface p-5">
          <h3 className="font-semibold tracking-[-0.015em]">{tr.name}</h3>
          <div className="grid grid-cols-[1fr_auto] items-center gap-4">
            <figure>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="block h-auto w-full"
                role="img"
                aria-label={`${tr.name}: brake and steering through the corner entry`}
              >
                <line x1={0} x2={W} y1={H - 8} y2={H - 8} stroke="var(--line-strong)" />
                <polyline points={line(tr.brake)} fill="none" stroke="var(--brake)" strokeWidth={2.5} strokeLinejoin="round" />
                <polyline points={line(tr.steer)} fill="none" stroke="var(--steer)" strokeWidth={2.5} strokeLinejoin="round" />
              </svg>
              <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="h-1 w-4 rounded-full bg-brake" /> brake
                </span>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="h-1 w-4 rounded-full bg-steer" /> steering
                </span>
                <span className="ml-auto whitespace-nowrap">
                  <ArrowText text="into the corner" />
                </span>
              </figcaption>
            </figure>
            {/* one quarter of the grip circle (the only part these paths use): down is braking, across is turning */}
            <svg
              viewBox="-8 -10 64 66"
              className="size-28"
              role="img"
              aria-label={`On the grip circle, ${tr.name.toLowerCase()} ${tr.name === "Trail braking" ? "runs round the edge" : "cuts through the middle"}`}
            >
              <path d="M44 0 A44 44 0 0 1 0 44" fill="none" stroke="var(--line-strong)" strokeWidth={1.5} strokeDasharray="3 2.5" />
              <line x1={0} x2={52} y1={0} y2={0} stroke="var(--line)" />
              <line x1={0} x2={0} y1={0} y2={52} stroke="var(--line)" />
              <polyline
                points={xs.map((x) => `${(tr.steer(x) * 44).toFixed(1)},${(tr.brake(x) * 44).toFixed(1)}`).join(" ")}
                fill="none"
                stroke="var(--ink)"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text x={3} y={54} fontSize="7" fill="var(--ink-3)">
                brake
              </text>
              <text x={52} y={-3} fontSize="7" fill="var(--ink-3)" textAnchor="end">
                turn
              </text>
              <text x={34} y={40} fontSize="7" fill="var(--ink-3)" textAnchor="middle">
                limit
              </text>
            </svg>
          </div>
          <p className="text-sm leading-relaxed text-pretty text-ink-2">{tr.note}</p>
        </li>
      ))}
    </ul>
  );
}
