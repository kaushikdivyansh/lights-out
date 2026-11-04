"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { RichText } from "@/components/RichText";
import { season } from "@/lib/season";
import { grid, sum } from "@/lib/teams";
import { statsAsOf } from "@/lib/results";

/** Pick a team to see who they are, what they've won and who drives for them. */
export function TeamExplorer() {
  const reduced = useReducedMotion();
  const [slug, setSlug] = useState(grid[0].slug);
  const team = grid.find((t) => t.slug === slug)!;

  const stats = [
    { label: "Constructors’ titles", value: team.constructorTitles.length },
    { label: "Drivers’ titles", value: team.driverTitles.length },
    { label: "Grand prix wins", value: sum(team.wins) },
  ];

  return (
    // Side by side only from 72rem, as in DriverExplorer: beside the chapter's text at 64rem the profile was too
    // narrow for "Constructors’ titles"
    <div className="grid overflow-hidden rounded-2xl border border-line bg-surface min-[72rem]:grid-cols-[17rem_1fr]">
      <div role="group" aria-label="Teams" className="grid grid-cols-2 gap-1 p-3 sm:grid-cols-3 min-[72rem]:grid-cols-1 min-[72rem]:content-start">
        {grid.map((t) => {
          const on = t.slug === slug;
          return (
            <button
              key={t.slug}
              type="button"
              aria-pressed={on}
              onClick={() => setSlug(t.slug)}
              className={`flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors duration-150 ${
                on ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <span aria-hidden className="h-4 w-1.5 shrink-0 rounded-full ring-1 ring-line-strong" style={{ background: t.color }} />
              <span className="truncate">{t.name}</span>
            </button>
          );
        })}
      </div>

      {/* min height fits the longest team at each layout (measured at 375, 768, 1024 and 1152 px wide), so switching teams
          doesn't move the page. From 64rem the panel sits in the narrower figure column, and from 72rem the list beside
          it leaves the panel 371px wide, so the longest story (Mercedes) runs to 631px. */}
      <div className="relative min-h-[45rem] border-t border-line p-5 sm:min-h-[30rem] lg:min-h-[32rem] min-[72rem]:min-h-[41rem] min-[72rem]:border-t-0 min-[72rem]:border-l">
        {/* announce just the team, not the whole panel */}
        <p className="sr-only" aria-live="polite">
          {team.name}
        </p>
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 transition-colors duration-200" style={{ background: team.color }} />
        {/* the new team fades straight in, with no wait for the old one to leave,
            so flicking through all eleven stays quick */}
        <motion.div
          key={team.slug}
          initial={reduced ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="label">
            Since {team.since} · {team.base}
          </p>
          <h3 className="mt-2 text-3xl font-semibold tracking-[-0.025em]">{team.name}</h3>
          {team.formerly.length > 0 && <p className="mt-1 text-sm text-ink-3">Raced before as {team.formerly.join(", then ")}</p>}
          <p className="mt-4 max-w-xl leading-relaxed text-pretty text-ink-2">
            <RichText text={team.story} />
          </p>

          <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {stats.map((s) => (
              <div key={s.label} className="bg-surface p-3">
                <dt className="text-xs leading-snug text-ink-3">{s.label}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-[-0.02em] tnum">{s.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-ink-3">Under every name, up to date {statsAsOf}.</p>

          <dl className="mt-6 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="label">Drivers {season.year}</dt>
              <dd className="mt-1">{team.drivers.join(" and ")}</dd>
            </div>
            <div>
              <dt className="label">Team principal</dt>
              <dd className="mt-1">{team.principal}</dd>
            </div>
            <div>
              <dt className="label">Engine</dt>
              <dd className="mt-1">{team.powerUnit}</dd>
            </div>
          </dl>
        </motion.div>
      </div>
    </div>
  );
}
