"use client";

import { useId, useState } from "react";
import { COMPOUNDS, type Compound, PIT_LOSS_S, RACE_LAPS, runRace, type Stint, stintsFrom } from "@/lib/tyres";
import { TYRE_COLOR, TyreIcon } from "./TyreIcon";

/*
  Plan a race: pick the tyres for each stint and the lap you pit. The chart
  shows every lap time; the total includes the time lost in the pit lane.
*/

// padT leaves a strip above the plot for the axis caption, clear of the PIT labels inside it
const CHART = { w: 600, h: 212, padL: 34, padR: 8, padT: 22, padB: 22 };
// where a stint or pit control sits on the medium-width six-column grid (--gc, --gr); stacked below it, own row above
const PLACE = "@md:[grid-column:var(--gc)] @md:[grid-row:var(--gr)] @4xl:[grid-column:auto] @4xl:[grid-row:auto]";
const Y_SPAN = 5; // seconds shown above the fastest lap; slower laps run off the top

function formatRace(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;
}

/**
 * `best` is the fastest legal plan. It's a brute-force search, so the page works
 * it out at build time rather than making every visitor's browser do it.
 */
export function StintSimulator({ best: BEST }: { best: { stints: Stint[]; total: number } }) {
  const id = useId();
  const [stops, setStops] = useState<1 | 2>(1);
  const [compounds, setCompounds] = useState<Compound[]>(["medium", "hard", "soft"]);
  const [pits, setPits] = useState([22, 40]);

  const used = compounds.slice(0, stops + 1);
  const pitLaps = pits.slice(0, stops);
  const race = runRace(stintsFrom(used, pitLaps));
  const gap = race.total - BEST.total;

  // Chart scales.
  const fastest = Math.min(...race.laps.map((l) => l.time));
  const x = (lap: number) => CHART.padL + ((lap - 1) / (RACE_LAPS - 1)) * (CHART.w - CHART.padL - CHART.padR);
  const y = (t: number) => CHART.padT + Math.min(1.08, (t - fastest + 0.5) / Y_SPAN) * (CHART.h - CHART.padT - CHART.padB);
  const stintPaths = used.map((c, i) => ({
    compound: c,
    points: race.laps
      .filter((l) => l.stint === i)
      .map((l) => `${x(l.lap).toFixed(1)},${y(l.time).toFixed(1)}`)
      .join(" "),
  }));
  const offTop = race.laps.some((l) => (l.time - fastest + 0.5) / Y_SPAN > 1.05);

  const setCompound = (i: number, c: Compound) => setCompounds((cs) => cs.map((v, j) => (j === i ? c : v)));
  const setPit = (i: number, lap: number) =>
    setPits((ps) => {
      const next = [...ps];
      next[i] = lap;
      // Keep the second stop after the first.
      if (i === 0 && next[1] <= lap + 3) next[1] = Math.min(RACE_LAPS - 3, lap + 4);
      if (i === 1 && next[0] >= lap - 3) next[0] = Math.max(3, lap - 4);
      return next;
    });

  const showBest = () => {
    setStops((BEST.stints.length - 1) as 1 | 2);
    setCompounds((cs) => BEST.stints.map((s) => s.compound).concat(cs.slice(BEST.stints.length)));
    // Work the pit laps out first. State updaters can run twice, so they must not mutate.
    const bestPits: number[] = [];
    BEST.stints.slice(0, -1).reduce((lap, s) => {
      bestPits.push(lap + s.laps);
      return lap + s.laps;
    }, 0);
    setPits((ps) => bestPits.concat(ps.slice(bestPits.length)));
  };

  return (
    <div className="@container overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Number of pit stops" className="flex rounded-full border border-line-strong p-0.5">
          {([1, 2] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={stops === n}
              onClick={() => setStops(n)}
              className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                stops === n ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {n === 1 ? "One stop" : "Two stops"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={showBest}
          className="relative h-8 rounded-full border border-line-strong px-3.5 text-xs font-medium text-ink-2 transition-[color,transform] duration-150 before:absolute before:-inset-1.5 before:content-[''] hover:text-ink active:scale-[0.97]"
        >
          Show the fastest plan
        </button>
      </div>

      {/* Stints: a compound for each, and a pit lap between them. Laid out by the simulator's own width: stacked
          when narrow; at medium widths on a six-column grid, where two stops put the three stints in a row and each
          pit slider under the two stints it divides; and all in one row when wide. */}
      <div
        className="grid gap-4 border-b border-line p-4 @md:grid-cols-6 @4xl:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
        style={{ "--cols": stops * 2 + 1 } as React.CSSProperties}
      >
        {used.map((c, i) => (
          <div key={`s${i}`} className="contents">
            <div
              className={`flex flex-col gap-2 ${PLACE}`}
              style={{ "--gc": stops === 1 ? `${1 + 4 * i} / span 2` : `${1 + 2 * i} / span 2`, "--gr": "1" } as React.CSSProperties}
            >
              <span className="label">Stint {i + 1}</span>
              <div role="group" aria-label={`Tyres for stint ${i + 1}`} className="flex gap-1.5">
                {(Object.keys(COMPOUNDS) as Compound[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={c === k}
                    aria-label={COMPOUNDS[k].label}
                    onClick={() => setCompound(i, k)}
                    className={`grid size-11 place-items-center rounded-full border transition-colors duration-150 ${
                      c === k ? "border-ink bg-surface-2" : "border-transparent hover:bg-surface-2"
                    }`}
                  >
                    <TyreIcon color={TYRE_COLOR[k]} dim={c !== k} />
                  </button>
                ))}
              </div>
            </div>
            {i < stops && (
              <div
                className={`flex flex-col gap-1 ${PLACE}`}
                style={{ "--gc": stops === 1 ? "3 / span 2" : `${2 + 2 * i} / span 2`, "--gr": stops === 1 ? "1" : "2" } as React.CSSProperties}
              >
                <div className="flex items-baseline justify-between">
                  <label htmlFor={`${id}-pit${i}`} className="label">
                    Pit stop {i + 1}
                  </label>
                  <span className="tnum font-mono text-sm">Lap {pits[i]}</span>
                </div>
                <input
                  id={`${id}-pit${i}`}
                  type="range"
                  min={3}
                  max={RACE_LAPS - 3}
                  value={pits[i]}
                  onChange={(e) => setPit(i, Number(e.target.value))}
                  aria-valuetext={`Lap ${pits[i]}`}
                  className="h-11 w-full cursor-pointer accent-[var(--ink)]"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${CHART.w} ${CHART.h}`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label={`Lap times over a ${RACE_LAPS}-lap race: ${used.map((c) => COMPOUNDS[c].label).join(", then ")}, pitting on lap ${pitLaps.join(" and ")}.${
          race.legal ? ` ${gap < 0.05 ? "The fastest plan." : `${gap.toFixed(1)} seconds slower than the best plan.`}` : " Not allowed."
        }`}
      >
        <text x={CHART.w - CHART.padR} y={CHART.padT - 9} textAnchor="end" className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)", letterSpacing: "0.08em" }}>
          LAP TIME · LOWER IS SLOWER
        </text>
        {/* gridlines every second */}
        {Array.from({ length: Y_SPAN }, (_, k) => {
          const t = fastest - 0.5 + k + 1;
          return (
            <g key={k}>
              <line x1={CHART.padL} x2={CHART.w - CHART.padR} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={CHART.padL - 6} y={y(t) + 3} textAnchor="end" className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)" }}>
                +{(t - fastest).toFixed(0)}s
              </text>
            </g>
          );
        })}
        {[1, 10, 20, 30, 40, 50, RACE_LAPS].map((l) => (
          <text key={l} x={x(l)} y={CHART.h - 6} textAnchor="middle" className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)" }}>
            {l}
          </text>
        ))}
        {pitLaps.map((l) => (
          <g key={l}>
            <line x1={x(l + 0.5)} x2={x(l + 0.5)} y1={CHART.padT} y2={CHART.h - CHART.padB} stroke="var(--ink-3)" strokeDasharray="3 3" />
            <text x={x(l + 0.5) + 4} y={CHART.padT + 9} className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)" }}>
              PIT
            </text>
          </g>
        ))}
        {stintPaths.map((p, i) => (
          <polyline key={i} points={p.points} fill="none" stroke={TYRE_COLOR[p.compound]} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </svg>

      <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <p className="flex items-baseline gap-2">
          <span className="label">Race time</span>
          <span className="tnum font-mono text-xl font-medium">{race.legal ? formatRace(race.total) : "—"}</span>
        </p>
        <p className="min-h-[2lh] text-sm leading-relaxed text-pretty text-ink-2 sm:text-right" aria-live="polite">
          {!race.legal
            ? "Not allowed: in a dry race you must use at least two different compounds."
            : gap < 0.05
              ? "That’s the fastest plan in this race."
              : `${gap.toFixed(1)} s slower than the best plan${offTop ? ". Some laps fell off the cliff." : "."}`}
        </p>
      </div>
      <p className="border-t border-line px-4 py-3 text-xs text-ink-3">
        A made-up {RACE_LAPS}-lap race. Each stop costs {PIT_LOSS_S} s in the pit lane. Laps get quicker as fuel burns off,
        and slower as the tyres wear.
      </p>
    </div>
  );
}
