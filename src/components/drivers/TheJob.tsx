"use client";

import { useId, useState } from "react";

/*
  What a race does to a driver's body. The g-force figures are the ones the
  sources give: a road car (McLaren: 1g braking, about 0.75g cornering) against
  an F1 car (formula1.com, Jan 2026: around 4 to 5g held through fast corners,
  up to 6g under heavy braking). The body numbers come from the same F1 article.
*/

const FORCES = [
  { label: "Road car, cornering", g: 0.75, f1: false },
  { label: "Road car, emergency stop", g: 1, f1: false },
  { label: "F1, fast corner (held for seconds)", g: 5, from: 4, f1: true },
  { label: "F1, heavy braking", g: 6, f1: true },
];
const MAX_G = 6;
const DRIVER_KG = 70; // the weight Mercedes uses for George Russell in the same comparison

const BODY = [
  { value: "170+", unit: "bpm", label: "Heart rate, for long stretches of a race" },
  { value: "4", unit: "kg", label: "Water a driver can sweat out in a hot race like Singapore" },
  { value: "60", unit: "°C", label: "Cockpit temperature it can pass on hot days" },
  { value: "40", unit: "kg", label: "What some drivers can lift with their neck alone" },
];

export function TheJob() {
  const id = useId();
  const [g, setG] = useState(5);
  const feels = Math.round(DRIVER_KG * g);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="p-4 sm:p-5">
        <p className="label">How hard it pulls (g)</p>
        <ul className="mt-4 flex flex-col gap-3">
          {FORCES.map((f) => (
            <li key={f.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[15rem_1fr_3.5rem]">
              <span className="text-sm text-ink-2">{f.label}</span>
              <span className="relative col-span-2 row-start-2 h-2.5 rounded-full bg-surface-2 sm:col-span-1 sm:row-start-auto">
                {/* a range shows as a lighter run up to its top end */}
                {f.from && <span className="absolute inset-y-0 left-0 rounded-full bg-brake/40" style={{ width: `${(f.g / MAX_G) * 100}%` }} />}
                <span
                  className={`absolute inset-y-0 left-0 rounded-full ${f.f1 ? "bg-brake" : "bg-ink-3"}`}
                  style={{ width: `${((f.from ?? f.g) / MAX_G) * 100}%` }}
                />
              </span>
              <span className="col-start-2 row-start-1 text-right font-mono text-sm tnum sm:col-start-auto sm:row-start-auto">
                {f.from ? `${f.from}–${f.g}` : f.g}g
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* the same idea in weight: at 5g, a body weighs five times as much */}
      <div className="border-t border-line p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-4">
          {/* sentence case, not the uppercase label style, so "5g" doesn't read as "5G" */}
          <label htmlFor={`${id}-g`} className="text-sm text-ink-2">
            At {g}g, a {DRIVER_KG} kg driver feels like
          </label>
          {/* not a live region: the slider's own value text already says this */}
          <p className="text-right">
            <span className="text-3xl font-semibold tracking-[-0.02em] tnum">{feels}</span>
            <span className="ml-1 text-sm text-ink-3">kg</span>
          </p>
        </div>
        <input
          id={`${id}-g`}
          type="range"
          min={1}
          max={MAX_G}
          step={0.5}
          value={g}
          onChange={(e) => setG(Number(e.target.value))}
          aria-valuetext={`${g}g: a ${DRIVER_KG} kilogram driver feels like ${feels} kilograms`}
          className="mt-2 h-11 w-full cursor-pointer accent-[var(--ink)]"
        />
        <div className="flex justify-between text-xs text-ink-3">
          <span>1g, standing still</span>
          <span>{MAX_G}g, braking hard</span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
        {BODY.map((b) => (
          // the label comes first, as a description list needs; the number shows on top
          <div key={b.label} className="flex flex-col-reverse justify-end gap-1 bg-surface p-4">
            <dt className="text-xs leading-snug text-pretty text-ink-2">{b.label}</dt>
            <dd className="text-2xl font-semibold tracking-[-0.02em] tnum">
              {b.value}
              <span className="ml-1 text-sm font-normal text-ink-3">{b.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
