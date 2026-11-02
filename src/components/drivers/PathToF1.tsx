"use client";

import { useId, useState } from "react";
import { ladder, series, superlicence, type SeriesKey } from "@/lib/pathway";

const NEED = superlicence.points;
const PICKABLE: SeriesKey[] = ["f4", "fr", "f3", "f2"];
const POSITIONS = Array.from({ length: 11 }, (_, i) => i); // 0..9 are 1st..10th, 10 is outside the top ten
const place = (i: number) => (i === 10 ? "11th or lower" : `${i + 1}${["st", "nd", "rd"][i] ?? "th"}`);
const pointsFor = (s: SeriesKey, pos: number) => (pos === 10 ? 0 : series[s].points[pos]);

// A believable climb that ends one point short, to show how tight it is.
const START: { series: SeriesKey; pos: number }[] = [
  { series: "f4", pos: 0 },
  { series: "fr", pos: 2 },
  { series: "f3", pos: 4 },
];

/** The ladder to F1, with each step's champion's superlicence points, and a builder for three seasons. */
export function PathToF1() {
  const id = useId();
  const [seasons, setSeasons] = useState(START);
  const scores = seasons.map((s) => pointsFor(s.series, s.pos));
  const total = scores.reduce((a, b) => a + b, 0);
  const enough = total >= NEED;
  const share = (p: number) => Math.min(1, p / (NEED * 1.25));
  const scale = (p: number) => `${share(p) * 100}%`;

  const set = (i: number, next: Partial<{ series: SeriesKey; pos: number }>) =>
    setSeasons((all) => all.map((s, j) => (j === i ? { ...s, ...next } : s)));

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {/* the ladder, bottom rung first: what winning each series is worth */}
      <div className="p-4 sm:p-5">
        <p className="label">The ladder, and what a champion earns</p>
        <ol className="mt-4 flex flex-col gap-3">
          {ladder.map((step, i) => {
            const champ = step.key === "f1" ? null : series[step.key].points[0];
            return (
              <li key={step.key} className="grid grid-cols-[1.5rem_1fr] gap-x-3 sm:grid-cols-[1.5rem_11rem_1fr] sm:items-center">
                <span className="font-mono text-xs text-ink-3 tnum sm:row-span-1">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-medium">{step.name}</span>
                <span className="col-start-2 text-sm text-ink-2 sm:col-start-3 sm:row-start-1">
                  {champ === null ? (
                    step.note
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="relative h-2 flex-1 rounded-full bg-surface-2">
                        <span className="absolute inset-y-0 left-0 rounded-full bg-ink-2" style={{ width: scale(champ) }} />
                        {/* the 40 points a superlicence needs */}
                        <span aria-hidden className="absolute -inset-y-1 w-px bg-brake-ink" style={{ left: scale(NEED) }} />
                      </span>
                      <span className="w-20 shrink-0 text-right font-mono text-xs tnum">{champ} pts</span>
                    </span>
                  )}
                </span>
                {champ !== null && <span className="col-start-2 mt-1 text-xs text-ink-3 sm:col-start-3">{step.note}</span>}
              </li>
            );
          })}
        </ol>
        <p className="mt-4 flex items-center gap-2 text-xs text-ink-3">
          <span aria-hidden className="h-3 w-px bg-brake-ink" /> {NEED} points needed for a superlicence
        </p>
      </div>

      {/* the builder: three seasons, one championship each */}
      <div className="border-t border-line p-4 sm:p-5">
        <p className="label">Build your superlicence</p>
        <div className="mt-4 flex flex-col gap-3">
          {seasons.map((s, i) => (
            // on a phone the label gets its own line, so both pickers fit side by side under it
            <div key={i} className="grid grid-cols-[1fr_5.5rem_2.25rem] items-center gap-x-2 gap-y-1 sm:grid-cols-[5rem_1fr_11rem_4rem] sm:gap-3">
              <span className="col-span-3 text-sm text-ink-3 sm:col-span-1">Season {i + 1}</span>
              <label className="sr-only" htmlFor={`${id}-s${i}`}>
                Season {i + 1} series
              </label>
              {/* 16px text, so iOS doesn't zoom in when a select is tapped */}
              <select
                id={`${id}-s${i}`}
                value={s.series}
                onChange={(e) => set(i, { series: e.target.value as SeriesKey })}
                className="h-11 min-w-0 rounded-lg border border-line-strong bg-surface px-2 text-base"
              >
                {PICKABLE.map((k) => (
                  <option key={k} value={k}>
                    {series[k].short}
                  </option>
                ))}
              </select>
              <label className="sr-only" htmlFor={`${id}-p${i}`}>
                Season {i + 1} finishing position
              </label>
              <select
                id={`${id}-p${i}`}
                value={s.pos}
                onChange={(e) => set(i, { pos: Number(e.target.value) })}
                className="h-11 min-w-0 rounded-lg border border-line-strong bg-surface px-2 text-base"
              >
                {POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {place(p)}
                  </option>
                ))}
              </select>
              <span className="text-right font-mono text-sm tnum">
                +{scores[i]}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5">
          <div className="relative h-3 rounded-full bg-surface-2">
            {/* scaled, not resized, so it doesn't relayout as it moves */}
            <span
              className={`absolute inset-0 origin-left rounded-full transition-[transform,background-color] duration-300 ease-out motion-reduce:transition-none ${enough ? "bg-throttle" : "bg-ink-2"}`}
              style={{ transform: `scaleX(${share(total)})` }}
            />
            <span aria-hidden className="absolute -inset-y-1.5 w-px bg-brake-ink" style={{ left: scale(NEED) }} />
          </div>
          <p className="mt-3 text-sm tnum" aria-live="polite">
            <span className="font-semibold">{total} points.</span>{" "}
            <span className="text-ink-2">
              {enough
                ? "Enough for a superlicence, as long as you’re 18 and have two full seasons behind you."
                : `${NEED - total} short. Not enough for a superlicence yet.`}
            </span>
          </p>
          <p className="mt-2 text-xs text-ink-3">
            Simplified: one championship a season. In the real rules up to two can count each year, and points from F1
            practice sessions and a clean record add a few more.
          </p>
        </div>
      </div>
    </div>
  );
}
