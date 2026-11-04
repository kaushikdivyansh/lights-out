"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { type GridTeam, grid, split, sum } from "@/lib/teams";
import { statsAsOfShort } from "@/lib/results";

/*
  What each team has won, counted under every name it raced as. The solid part
  of a bar was won under today's name; the faded part as an earlier one, so
  Mercedes' bar includes its titles as Brawn and Tyrrell.
*/

type Metric = "constructors" | "drivers" | "wins";

// short labels on a phone, where the full ones would wrap the switch onto two lines
const METRICS: { key: Metric; label: string; short: string }[] = [
  {
    key: "constructors",
    label: "Constructors’ titles",
    short: "Constructors’",
  },
  { key: "drivers", label: "Drivers’ titles", short: "Drivers’" },
  { key: "wins", label: "Race wins", short: "Wins" },
];

function count(team: GridTeam, metric: Metric) {
  if (metric === "wins") {
    const { now, before } = split(team, team.wins);
    return { now: sum(now), before: sum(before) };
  }
  const { now, before } = split(team, metric === "constructors" ? team.constructorTitles : team.driverTitles);
  return { now: now.length, before: before.length };
}

export function TitlesChart() {
  const reduced = useReducedMotion();
  const [metric, setMetric] = useState<Metric>("constructors");

  const rows = grid
    .map((t) => ({ team: t, ...count(t, metric) }))
    .sort((a, b) => b.now + b.before - (a.now + a.before) || a.team.since - b.team.since);
  const max = Math.max(...rows.map((r) => r.now + r.before));

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="What to count" className="flex rounded-full border border-line-strong p-0.5">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={metric === m.key}
              onClick={() => setMetric(m.key)}
              className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                metric === m.key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              <span className="sm:hidden">{m.short}</span>
              <span className="max-sm:hidden">{m.label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-3">{statsAsOfShort}</p>
      </div>

      <ol className="flex flex-col gap-1 p-4 sm:p-5" aria-label={`${METRICS.find((m) => m.key === metric)!.label} by team`}>
        {rows.map((r) => {
          const total = r.now + r.before;
          return (
            <motion.li
              key={r.team.slug}
              layout={reduced ? false : "position"}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="grid min-h-8 grid-cols-[6.5rem_1fr_3rem] items-center gap-3 sm:grid-cols-[8.5rem_1fr_7.5rem]"
            >
              <span className="truncate text-sm text-ink-2">{r.team.name}</span>
              <span aria-hidden className="relative flex h-3">
                {/* bars grow from the left by clipping a full-width strip. Unlike scaleX this keeps the rounded right
                    end round, and clip-path is still cheap to animate (no layout) */}
                <span
                  className="absolute inset-y-0 left-0 w-full transition-[clip-path] duration-300 ease-out motion-reduce:transition-none"
                  style={{ clipPath: `inset(0 ${max ? 100 - (total / max) * 100 : 100}% 0 0 round 3px)` }}
                >
                  <span className="absolute inset-y-0 left-0 opacity-35" style={{ width: "100%", background: r.team.color }} />
                  <span
                    className="absolute inset-y-0 left-0"
                    style={{
                      // a share of the whole track, since the strip is clipped rather than scaled
                      width: max ? `${(r.now / max) * 100}%` : 0,
                      background: r.team.color,
                    }}
                  />
                </span>
              </span>
              <span className="text-right text-sm tnum">
                {total ? (
                  <>
                    <span className="font-medium">{total}</span>
                    {r.before > 0 && <span className="hidden text-ink-3 sm:inline"> ({r.before} earlier)</span>}
                  </>
                ) : (
                  <span className="text-ink-3">none</span>
                )}
              </span>
            </motion.li>
          );
        })}
      </ol>

      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-4 py-3 text-xs text-ink-3 sm:px-5">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-5 rounded-[2px] bg-ink-3" /> under today’s name
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-5 rounded-[2px] bg-ink-3/35" /> under an earlier name
        </span>
      </p>
    </div>
  );
}
