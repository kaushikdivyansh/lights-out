"use client";

import { useId, useState } from "react";
import { Range } from "@/components/Range";

/*
  Two drivers, one car. Each driver is quickest in their own band of car
  balance: one wants a sharp, pointy front end, the other a calm, planted rear.
  Slide the setup and see the time each loses. A teaching model, not data: the
  curves are made up to show the shape of the problem.
*/

const DRIVERS = [
  { key: "a", name: "Driver A", likes: "a pointy front end", best: 0.35, color: "var(--series-1-ink)", dash: undefined },
  { key: "b", name: "Driver B", likes: "a planted rear", best: -0.3, color: "var(--series-2-ink)", dash: "10 7" },
] as const;

const STEEP = 0.9; // seconds lost per unit of balance away from a driver's best, squared
const W = 600;
const H = 170;
const PAD = { l: 12, r: 12, t: 12, b: 6 };
const MAX_LOSS = 1.7; // tall enough that neither curve is cut off at the ends
// Each driver is named near the top of their valley's outer wall. Up there the
// other driver's curve is still low, so the label has the space to itself.
const LABEL_LOSS = 1.45;

const loss = (best: number, balance: number) => Math.min(MAX_LOSS, STEEP * (balance - best) ** 2);
const px = (b: number) => PAD.l + ((b + 1) / 2) * (W - PAD.l - PAD.r);
// time lost rises upwards, so each driver’s best setup is the bottom of their valley
const py = (s: number) => H - PAD.b - (s / MAX_LOSS) * (H - PAD.t - PAD.b);

export function SetupWindow() {
  const id = useId();
  const [balance, setBalance] = useState(0.35);
  const losses = DRIVERS.map((d) => loss(d.best, balance));
  const gap = losses[1] - losses[0];

  const curve = (best: number) =>
    Array.from({ length: 81 }, (_, i) => -1 + i / 40)
      .map((b) => `${px(b).toFixed(1)},${py(loss(best, b)).toFixed(1)}`)
      .join(" ");

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="p-4 sm:p-5">
        <p className="label">Time lost per lap</p>
        <div className="relative mt-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
            <line x1={PAD.l} x2={W - PAD.r} y1={py(0)} y2={py(0)} stroke="var(--line-strong)" />
            {DRIVERS.map((d) => (
              <polyline key={d.key} points={curve(d.best)} fill="none" stroke={d.color} strokeWidth={2.5} strokeLinejoin="round" strokeDasharray={d.dash} />
            ))}
            <line x1={px(balance)} x2={px(balance)} y1={PAD.t - 6} y2={H - PAD.b} stroke="var(--ink)" strokeDasharray="3 3" />
            {DRIVERS.map((d, i) => (
              <circle key={d.key} cx={px(balance)} cy={py(losses[i])} r={5} fill={d.color} stroke="var(--surface)" strokeWidth={1.5} />
            ))}
          </svg>
          {DRIVERS.map((d) => {
            // the outer wall: left of the valley for the driver who likes it pointy, right for the other
            const side = d.best > 0 ? -1 : 1;
            const at = d.best + side * Math.sqrt(LABEL_LOSS / STEEP);
            return (
              <span
                key={d.key}
                aria-hidden
                className="pointer-events-none absolute rounded-sm bg-surface/90 px-1 text-xs font-medium whitespace-nowrap text-ink-2"
                style={{
                  left: `${(px(at) / W) * 100}%`,
                  top: `${(py(LABEL_LOSS) / H) * 100}%`,
                  transform: side < 0 ? "translate(8px, -50%)" : "translate(calc(-100% - 8px), -50%)",
                }}
              >
                {d.name}
              </span>
            );
          })}
        </div>
        {/* axis labels as text, so they stay readable when the chart shrinks on a phone */}
        <p aria-hidden className="mt-1 flex justify-between text-xs text-ink-3">
          <span>stable, understeers</span>
          <span>pointy, oversteers</span>
        </p>

        <label htmlFor={`${id}-balance`} className="mt-4 block text-sm text-ink-2">
          The car’s setup
        </label>
        <Range
          id={`${id}-balance`}
          min={-1}
          max={1}
          step={0.01}
          value={balance}
          from={0}
          onChange={(e) => setBalance(Number(e.target.value))}
          aria-valuetext={balance < -0.15 ? "towards stable" : balance > 0.15 ? "towards pointy" : "neutral"}
          className="h-11 w-full"
        />
      </div>

      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line text-sm">
        {DRIVERS.map((d, i) => (
          <div key={d.key} className="bg-surface p-4">
            <dt className="flex items-center gap-1.5 text-xs text-ink-3">
              <span aria-hidden className="size-2 rounded-full" style={{ background: d.color }} />
              {d.name}, likes {d.likes}
            </dt>
            <dd className="mt-1 text-lg font-semibold tracking-[-0.01em] tnum">
              {losses[i] < 0.02 ? "at their best" : `+${losses[i].toFixed(2)} s`}
            </dd>
          </div>
        ))}
      </dl>
      {/* the one line read out as the setup changes; short enough to stay on one line on a phone */}
      <p className="border-t border-line px-4 py-3 text-sm text-ink-2 tnum" aria-live="polite">
        {Math.abs(gap) < 0.03
          ? "A compromise: both drivers lose a little."
          : `${gap > 0 ? DRIVERS[0].name : DRIVERS[1].name} is ${Math.abs(gap).toFixed(2)} s a lap quicker in this car.`}
      </p>
    </div>
  );
}
