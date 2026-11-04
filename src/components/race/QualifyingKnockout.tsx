"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { PlayButton, usePlayback } from "@/components/Playback";
import { seeded } from "@/lib/random";
import { season } from "@/lib/season";
import { grid as teams } from "@/lib/teams";

const { cars: CARS, outPerRound: OUT } = season.qualifying;
const ROUNDS = ["Q1", "Q2", "Q3"] as const;
const STEP_S = 2.6; // how long each round shows while playing

type Car = { id: number; driver: string; team: string; color: string; times: [number, number, number] };

/**
 * An example session: the real 2026 drivers with made-up lap times. Teams are
 * roughly in their 2025 championship order (as listed in season.ts), with enough
 * lap-to-lap noise that teammates and neighbours swap places.
 */
function makeCars(): Car[] {
  const rand = seeded(2026);
  return teams.flatMap((team, t) =>
    team.drivers.map((driver, d) => {
      const pace = 88.4 + t * 0.11 + rand() * 0.4;
      const lap = (improve: number) => pace - improve + (rand() - 0.5) * 0.3;
      return {
        id: t * 2 + d + 1,
        driver: driver.split(" ").slice(1).join(" "),
        team: team.name,
        color: team.color,
        times: [lap(0), lap(0.35), lap(0.6)] as [number, number, number],
      };
    }),
  );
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

  // Step through the rounds while playing; it stops by itself at Q3.
  const shown = useRef(0); // seconds the current round has been on screen
  const { ref, playing, setPlaying } = usePlayback({
    onFrame: (dt) => {
      shown.current += dt;
      if (shown.current < STEP_S) return;
      shown.current = 0;
      setRound(round + 1);
      return round + 1 < 2;
    },
  });
  // The round on screen has already been seen, so Play moves on to the next one
  // straight away rather than leaving the button pressed with nothing changing.
  // From Q3 it starts again at Q1.
  const play = () => {
    shown.current = 0;
    const next = round === 2 ? 0 : round + 1;
    setRound(next);
    if (next < 2) setPlaying(true);
  };

  const active = inRound[round];
  const outNow = round < 2 ? new Set(active.slice(-OUT).map((c) => c.id)) : new Set<number>();
  const already = grid.filter((c) => !active.includes(c));
  const rows = [...active, ...already];
  const gridPos = (c: Car) => grid.indexOf(c) + 1;
  // One divider, always there so the list keeps its height: the knockout line in
  // Q1 and Q2, and in Q3 the line between the top ten and everyone already out.
  const cutAfter = round < 2 ? active[active.length - OUT - 1] : active[active.length - 1];
  const cutLabel = round < 2 ? "Knockout line: below here is out" : "Already knocked out";

  return (
    <div ref={ref} className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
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
        <PlayButton playing={playing} ended={round === 2} onClick={playing ? () => setPlaying(false) : play} labels={{ play: "Play", pause: "Pause", replay: "Replay" }} />
      </div>

      <p className="px-4 pt-3 text-xs text-ink-3">An example session: the real {season.year} drivers, made-up lap times.</p>
      <p className="border-b border-line px-4 py-3 text-sm text-ink-2" aria-live="polite">
        {round === 0 && `Q1: all ${CARS} cars. The slowest ${OUT} are knocked out and will start P${CARS - OUT + 1} to P${CARS}.`}
        {round === 1 && `Q2: ${CARS - OUT} cars left. Another ${OUT} drop out, filling P${CARS - 2 * OUT + 1} to P${CARS - OUT}.`}
        {round === 2 && `Q3: the top ${CARS - 2 * OUT} shoot it out. The fastest lap takes pole position.`}
      </p>

      <ol className="flex flex-col p-2" aria-label="Timing screen">
        {rows.flatMap((car) => {
          const isActive = active.includes(car);
          const out = outNow.has(car.id);
          const pole = round === 2 && active[0] === car;
          const pos = isActive ? active.indexOf(car) + 1 : gridPos(car);
          return [
            <motion.li
              key={car.id}
              layout={!reduced}
              transition={{ type: "spring", duration: 0.6, bounce: 0.12 }}
              // the narrower gap on a phone leaves room for "Verstappen" and "Hülkenberg" in full
              className={`grid h-7 grid-cols-[2.25rem_1fr_auto_5.5rem] items-center gap-2 rounded-md sm:gap-3 px-2 text-sm transition-[opacity,background-color] duration-300 ${
                out ? "bg-brake/10" : pole ? "bg-coast/15" : ""
              } ${isActive ? "" : "opacity-35"}`}
            >
              <span className="tnum font-mono text-xs text-ink-3">P{pos}</span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="h-3 w-1 shrink-0 rounded-full ring-1 ring-line-strong" style={{ background: car.color }} />
                <span className="truncate">{car.driver}</span>
                <span className="hidden truncate text-xs text-ink-3 sm:inline">{car.team}</span>
              </span>
              <span className="tnum font-mono text-xs text-ink-2">{isActive ? formatLap(car.times[round]) : ""}</span>
              <span className={`label text-right ${out ? "text-brake-ink" : pole ? "text-coast-ink" : ""}`}>
                {out ? "Knocked out" : pole ? "Pole" : isActive ? "" : `Out in ${gridPos(car) > CARS - OUT ? "Q1" : "Q2"}`}
              </span>
            </motion.li>,
            car === cutAfter && (
              <motion.li
                key="cut"
                layout={!reduced}
                transition={{ type: "spring", duration: 0.6, bounce: 0.12 }}
                role="presentation"
                className="my-1 flex items-center gap-2 px-2"
              >
                <span className="h-px flex-1 bg-brake-ink/50" />
                <span className="label text-brake-ink">{cutLabel}</span>
                <span className="h-px flex-1 bg-brake-ink/50" />
              </motion.li>
            ),
          ];
        })}
      </ol>
    </div>
  );
}
