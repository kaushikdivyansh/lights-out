"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { AGES_AS_OF, drivers } from "@/lib/drivers";
import { season } from "@/lib/season";
import { grid } from "@/lib/teams";
import { statsAsOf } from "@/lib/results";

const colorOf = (slug: string) => grid.find((t) => t.slug === slug)?.color;
const surname = (name: string) => name.split(" ").slice(1).join(" ");
/** Title years as runs, e.g. 2008, 2014–15, 2017–20: shorter, and the streaks show. */
function yearRuns(years: number[]) {
  const runs: number[][] = [];
  for (const y of years) {
    const last = runs.at(-1);
    if (last && y === last[last.length - 1] + 1) last.push(y);
    else runs.push([y]);
  }
  return runs.map((r) => (r.length === 1 ? `${r[0]}` : `${r[0]}–${String(r[r.length - 1]).slice(2)}`)).join(", ");
}
const asOf = new Date(AGES_AS_OF).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** Pick a driver to see who they are and what they've done. Drivers are listed in team pairs. */
export function DriverExplorer() {
  const reduced = useReducedMotion();
  const [name, setName] = useState(drivers[0].name);
  const d = drivers.find((x) => x.name === name)!;
  const color = colorOf(d.team.slug);

  const stats = [
    // short labels, so none wraps on a phone and the numbers stay level
    { label: "Titles", value: d.titles.length, note: d.titles.length ? yearRuns(d.titles) : undefined },
    { label: "Wins", value: d.wins },
    { label: "Debut", value: d.debut },
  ];

  return (
    // Side by side only from 72rem: from 64rem the chapter puts this beside its text, and until the page reaches its
    // full width that column leaves the profile too narrow for its stats ("2019" was cut to "201").
    <div className="grid overflow-hidden rounded-2xl border border-line bg-surface min-[72rem]:grid-cols-[22rem_1fr]">
      {/* two per row, so each team's pair sits side by side */}
      <div role="group" aria-label="Drivers" className="grid grid-cols-2 content-start gap-1 p-3">
        {drivers.map((x) => {
          const on = x.name === name;
          return (
            <button
              key={x.name}
              type="button"
              aria-pressed={on}
              aria-label={`${x.name}, ${x.team.name}`}
              onClick={() => setName(x.name)}
              className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.98] ${
                on ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span aria-hidden className="h-4 w-1.5 shrink-0 rounded-full ring-1 ring-line-strong" style={{ background: colorOf(x.team.slug) }} />
              <span aria-hidden className="w-6 shrink-0 font-mono text-xs text-ink-3 tnum">{x.number}</span>
              <span className="truncate">{surname(x.name)}</span>
            </button>
          );
        })}
      </div>

      {/* min height fits the longest profile, so switching drivers doesn't move the page */}
      <div className="relative min-h-[28rem] overflow-hidden border-t border-line p-5 min-[72rem]:border-t-0 min-[72rem]:border-l">
        <p className="sr-only" aria-live="polite">
          {d.name}
        </p>
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 transition-colors duration-200" style={{ background: color }} />
        {/* The car number, large and quiet, the way it's painted on the car. It
            sits outside the sliding block below: while that animates it has a
            transform, which would make it the number's reference point instead of
            the panel, so the number would ride along and then snap to its corner.
            This one only fades. */}
        <motion.span
          key={`n${d.name}`}
          aria-hidden
          className="pointer-events-none absolute top-4 right-5 font-mono text-7xl leading-none font-semibold tracking-[-0.04em] tnum sm:text-8xl"
          style={{ color }}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 0.25 }}
          transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          {d.number}
        </motion.span>
        <motion.div
          key={d.name}
          initial={reduced ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="label">
            #{d.number} · {d.nationality} · Age {d.age}
          </p>
          <h3 className="mt-2 pr-24 text-3xl font-semibold tracking-[-0.025em]">{d.name}</h3>
          <p className="mt-1 flex items-center gap-2 text-sm text-ink-3">
            {d.team.name}
            {d.rookie && <span className="label rounded-full border border-line-strong px-2 py-0.5 text-ink-2">Rookie</span>}
          </p>
          <p className="mt-4 max-w-xl leading-relaxed text-pretty text-ink-2">{d.knownFor}</p>

          <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {stats.map((s) => (
              <div key={s.label} className="bg-surface p-3">
                <dt className="text-xs leading-snug text-ink-3">{s.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-[-0.02em] tnum">{s.value}</dd>
                {s.note && <dd className="mt-0.5 text-xs leading-snug text-ink-3 tnum">{s.note}</dd>}
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-ink-3">
            Titles and wins up to date {statsAsOf}. Age as of {asOf}.
            {d.rookie && ` ${season.year} is ${surname(d.name)}’s first season in F1.`}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
