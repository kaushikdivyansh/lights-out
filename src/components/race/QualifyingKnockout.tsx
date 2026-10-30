"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { seeded } from "@/lib/random";
import { season } from "@/lib/season";

const { cars: CARS, outPerRound: OUT } = season.qualifying;
const ROUNDS = ["Q1", "Q2", "Q3"] as const;
const STEP_MS = 2600;

// Eleven team-like colour pairs, deliberately not real liveries.
const HUES = [25, 55, 85, 140, 175, 200, 230, 260, 290, 320, 350];

type Car = { id: number; hue: number; times: [number, number, number] };

/** Made-up lap times: each car has an underlying pace plus a little lap-to-lap noise. */
function makeCars(): Car[] {
  const rand = seeded(2026);
  return Array.from({ length: CARS }, (_, i) => {
    const pace = 88.4 + i * 0.05 + rand() * 0.45;
    const lap = (improve: number) => pace - improve + (rand() - 0.5) * 0.3;
    return { id: i + 1, hue: HUES[Math.floor(i / 2)], times: [lap(0), lap(0.35), lap(0.6)] };
  });
}

// The session is the same every time, so work it out once: who runs in each round, and the final grid.
const { inRound, grid } = (() => {
  const inRound: Car[][] = [];
  const knockedOut: Car[][] = [];
  let alive = makeCars();
  ROUNDS.forEach((_, r) => {
    const sorted = [...alive].sort((a, b) => a.times[r] - b.times[r]);
    inRound.push(sorted);
    if (r < 2) {
      knockedOut.push(sorted.slice(-OUT));
      alive = sorted.slice(0, -OUT);
    }
  });
  return { inRound, grid: [...inRound[2], ...knockedOut[1], ...knockedOut[0]] };
})();

function formatLap(t: number) {
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(3).padStart(6, "0")}`;
}

/** Three knockout rounds: watch the slowest six drop out after Q1 and again after Q2. */
export function QualifyingKnockout() {
  const reduced = useReducedMotion();
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Auto-advance through the rounds; it stops by itself after Q3.
  const running = playing && round < 2;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setRound((r) => r + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [running, round]);

  const active = inRound[round];
  const outNow = round < 2 ? new Set(active.slice(-OUT).map((c) => c.id)) : new Set<number>();
  const already = grid.filter((c) => !active.includes(c));
  const rows = [...active, ...already];
  const gridPos = (c: Car) => grid.indexOf(c) + 1;

  return (
    <div className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Qualifying round" className="flex rounded-full border border-line-strong p-0.5">
          {ROUNDS.map((r, i) => (
            <button
              key={r}
              type="button"
              aria-pressed={round === i}
              onClick={() => {
                setPlaying(false);
                setRound(i);
              }}
              className={`relative rounded-full px-3.5 py-1 font-mono text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                round === i ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setRound(0);
            setPlaying(true);
          }}
          className="relative before:absolute before:-inset-1.5 before:content-[''] h-8 min-w-[7.5rem] rounded-full border border-line-strong px-3.5 text-xs font-medium text-ink-2 transition-[color,transform] duration-150 hover:text-ink active:scale-[0.97]"
        >
          {running ? "Playing…" : "Play from Q1"}
        </button>
      </div>

      <p className="border-b border-line px-4 py-3 text-sm text-ink-2" aria-live="polite">
        {round === 0 && `Q1: all ${CARS} cars. The slowest ${OUT} are knocked out and will start P${CARS - OUT + 1} to P${CARS}.`}
        {round === 1 && `Q2: ${CARS - OUT} cars left. Another ${OUT} drop out, filling P${CARS - 2 * OUT + 1} to P${CARS - OUT}.`}
        {round === 2 && `Q3: the top ${CARS - 2 * OUT} shoot it out. The fastest lap takes pole position.`}
      </p>

      <ol className="flex flex-col p-2" aria-label="Timing screen">
        {rows.map((car) => {
          const isActive = active.includes(car);
          const out = outNow.has(car.id);
          const pole = round === 2 && active[0] === car;
          const pos = isActive ? active.indexOf(car) + 1 : gridPos(car);
          return (
            <motion.li
              key={car.id}
              layout={!reduced}
              transition={{ type: "spring", duration: 0.6, bounce: 0.12 }}
              className={`grid h-7 grid-cols-[2.25rem_1fr_auto_5.5rem] items-center gap-3 rounded-md px-2 text-sm transition-[opacity,background-color] duration-300 ${
                out ? "bg-brake/10" : pole ? "bg-coast/15" : ""
              } ${isActive ? "" : "opacity-35"}`}
            >
              <span className="tnum font-mono text-xs text-ink-3">P{pos}</span>
              <span className="flex items-center gap-2 truncate">
                <span className="h-3 w-1 shrink-0 rounded-full" style={{ background: `oklch(0.68 0.15 ${car.hue})` }} />
                Car {car.id}
              </span>
              <span className="tnum font-mono text-xs text-ink-2">{isActive ? formatLap(car.times[round]) : ""}</span>
              <span className={`label text-right ${out ? "text-brake-ink" : pole ? "text-coast-ink" : ""}`}>
                {out ? "Knocked out" : pole ? "Pole" : isActive ? "" : `Out in ${gridPos(car) > CARS - OUT ? "Q1" : "Q2"}`}
              </span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
