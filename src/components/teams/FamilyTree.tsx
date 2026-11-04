"use client";

import { useState } from "react";
import { Arrow } from "@/components/Arrow";
import { season } from "@/lib/season";
import { grid } from "@/lib/teams";

/*
  Every team on the grid as a line from the year its factory first raced to
  today. Each stretch of the line is one name; only the current name is in the
  team's colour. Dots above the line are constructors' titles. Tap a team to
  read its names out in full.
*/

const FIRST = 1950;
const LAST = season.year;
// the in-between years are hidden on a phone, where the labels would collide
const TICKS = [
  { year: 1950, always: true },
  { year: 1970, always: false },
  { year: 1990, always: true },
  { year: 2010, always: false },
  { year: LAST, always: true },
];
const pct = (year: number) => ((year - FIRST) / (LAST + 1 - FIRST)) * 100;

// oldest factory first, so the chart reads as a history from top to bottom
const lanes = [...grid].sort((a, b) => a.since - b.since);

export function FamilyTree() {
  // start on Mercedes: five names, from Tyrrell to today, shows the idea best
  const [slug, setSlug] = useState("mercedes");
  const team = lanes.find((t) => t.slug === slug)!;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="p-4 sm:p-5">
        {/* year axis, aligned with the tracks below */}
        <div aria-hidden className="grid grid-cols-[6.5rem_1fr] gap-3 sm:grid-cols-[8.5rem_1fr]">
          <span />
          <div className="relative h-5">
            {TICKS.map((t) => (
              <span
                key={t.year}
                className={`label absolute top-0 -translate-x-1/2 tnum first:translate-x-0 last:-translate-x-full ${t.always ? "" : "max-sm:hidden"}`}
                style={{ left: `${pct(t.year)}%` }}
              >
                {t.year}
              </span>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Teams by the year they first raced" className="mt-1 flex flex-col">
          {lanes.map((t) => {
            const on = t.slug === slug;
            return (
              <button
                key={t.slug}
                type="button"
                aria-pressed={on}
                aria-label={`${t.name}: ${t.lineage.map((e) => `${e.name} ${e.from}${e.to > e.from ? `–${e.to}` : ""}`).join(", ")}`}
                onClick={() => setSlug(t.slug)}
                className={`group grid min-h-11 grid-cols-[6.5rem_1fr] items-center gap-3 rounded-lg px-1 text-left transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.99] sm:grid-cols-[8.5rem_1fr] ${
                  on ? "bg-surface-2" : "hover:bg-surface-2"
                }`}
              >
                <span className={`truncate text-sm ${on ? "text-ink" : "text-ink-2"}`}>{t.name}</span>
                <span className="relative block h-3">
                  {/* faint guide for the whole span, so gaps in the years read as empty */}
                  <span aria-hidden className="absolute inset-y-[5px] left-0 right-0 rounded-full bg-line" />
                  {t.lineage.map((e, i) => {
                    const current = i === t.lineage.length - 1;
                    const width = `calc(${pct(e.to + 1) - pct(e.from)}% - 1px)`;
                    return (
                      <span
                        key={e.name + e.from}
                        aria-hidden
                        className={`absolute inset-y-0 rounded-[3px] ${current ? "" : i % 2 ? "bg-ink-3/55" : "bg-ink-3/35"}`}
                        // today's name runs to the right edge, so it is pinned there and kept at least 5px wide:
                        // a name new this year (Cadillac, Audi) is one year, about 2px on a phone
                        style={
                          current
                            ? { right: 0, width: `max(5px, ${width})`, background: t.color }
                            : { left: `${pct(e.from)}%`, width }
                        }
                      />
                    );
                  })}
                  {t.constructorTitles.map((c) => (
                    <span
                      key={c.year}
                      aria-hidden
                      className="absolute -top-2 size-1.5 -translate-x-1/2 rounded-full bg-ink"
                      style={{ left: `${pct(c.year + 0.5)}%` }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* the selected team's names in full; the min height fits the longest list at the narrowest width of each layout,
          so the page doesn't jump: 328px at 360 (Alpine), 202px at 640 and at 1024 where the chart sits in the figure
          column (Alpine, Aston Martin), 168px from 768 to 1023 where it runs full width */}
      <div className="min-h-[20.5rem] border-t border-line p-4 sm:min-h-[12.75rem] sm:p-5 md:min-h-[10.5rem] lg:min-h-[12.75rem]">
        {/* announce just the team, as TeamExplorer does; its button's label already reads out every name */}
        <p className="sr-only" aria-live="polite">
          {team.name}
        </p>
        <p className="label">{team.name}, every name it has raced under</p>
        <ol className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
          {team.lineage.map((e, i) => (
            <li key={e.name + e.from} className="flex items-center gap-2">
              {i > 0 && <Arrow className="text-ink-3" />}
              <span className="rounded-full border border-line px-2.5 py-1">
                {e.name} <span className="text-ink-3 tnum">{e.from === e.to ? e.from : `${e.from}–${e.to === LAST ? "" : e.to}`}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-ink-3">
          {team.constructorTitles.length
            ? `Constructors’ titles: ${team.constructorTitles.map((c) => (c.as === team.name ? c.year : `${c.year} (as ${c.as})`)).join(", ")}.`
            : "No constructors’ title yet."}
        </p>
      </div>

      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line px-4 py-3 text-xs text-ink-3 sm:px-5">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-5 rounded-[2px] bg-ink-3/45" /> earlier names
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="flex h-2 w-5 overflow-hidden rounded-[2px]">
            {["ferrari", "mercedes", "red-bull"].map((s) => (
              <span key={s} className="flex-1" style={{ background: lanes.find((t) => t.slug === s)?.color }} />
            ))}
          </span>{" "}
          today’s name, in team colours
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 rounded-full bg-ink" /> constructors’ title
        </span>
      </p>
    </div>
  );
}
