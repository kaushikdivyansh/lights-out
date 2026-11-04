"use client";

import { useState } from "react";
import { CHAMPIONS_THROUGH, multiChampions, records, shortName, titles } from "@/lib/champions";

// Pick from the drivers with three titles or more; two-time champions show in the grid but get no button.
const greats = multiChampions.filter((c) => c.years.length >= 3);
// Ten to a row when the grid itself is wide enough, so each row is a decade (1950 starts it); five, half a decade,
// at a chapter's figure width on a laptop or desktop. Fewer on a phone, so every surname fits whole; the years just
// flow. Set by the grid's own width (a container query), not the window's: beside a chapter's text it is narrow
// even on a wide screen. Each layout gets a filler for the empty spots after the last year.
const emptyAtEnd = (cols: number) => (cols - (titles.length % cols)) % cols;

/** Every champion since 1950, a decade to a row. Pick one of the greats to light up their years. */
export function ChampionsGrid() {
  const [picked, setPicked] = useState<string | null>(null);
  const pick = greats.find((g) => g.driver === picked);

  return (
    <div className="@container overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="border-b border-line p-4">
        <p className="label">Three titles or more</p>
        <div role="group" aria-label="Champions with three titles or more" className="mt-3 flex flex-wrap gap-1.5">
          {greats.map((g) => {
            const on = g.driver === picked;
            return (
              <button
                key={g.driver}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked(on ? null : g.driver)}
                className={`relative flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] ${
                  on ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:text-ink"
                }`}
              >
                {shortName(g.driver)}
                <span className={`font-mono tnum ${on ? "text-bg/70" : "text-ink-3"}`}>{g.years.length}</span>
              </button>
            );
          })}
        </div>
        {/* one line reserved, so picking a driver doesn't push the grid down */}
        <p className="mt-3 min-h-5 text-sm text-ink-2" aria-live="polite">
          {pick ? `${pick.driver}: ${pick.years.length} titles, ${pick.years.join(", ")}.` : "Pick a driver to light up their titles."}
        </p>
      </div>

      <ol aria-label={`World champions, 1950 to ${CHAMPIONS_THROUGH}`} className="grid grid-cols-3 gap-px bg-line @xs:grid-cols-4 @md:grid-cols-5 @4xl:grid-cols-10">
        {titles.map((t) => {
          const lit = pick ? t.driver === pick.driver : null;
          return (
            <li
              key={t.year}
              className={`flex min-h-12 flex-col justify-center gap-0.5 px-1.5 py-1.5 transition-[background-color,opacity] duration-200 @md:px-2 ${
                lit ? "bg-signal/15" : "bg-surface"
              } ${lit === false ? "opacity-35" : ""}`}
            >
              <span className={`font-mono text-[10px] tnum ${lit ? "text-ink" : "text-ink-3"}`}>{t.year}</span>
              <span aria-hidden className="truncate text-[11px] leading-tight font-medium @md:text-xs" title={`${t.driver}, ${t.team}`}>
                {shortName(t.driver)}
              </span>
              {/* screen readers get the full name once, with the team */}
              <span className="sr-only">
                {t.driver}, {t.team}
              </span>
            </li>
          );
        })}
        {/* fill out the last row, so the gap between cells doesn't show as a grey slab */}
        {[
          [3, "@xs:hidden"],
          [4, "hidden @xs:block @md:hidden"],
          [5, "hidden @md:block @4xl:hidden"],
          [10, "hidden @4xl:block"],
        ].map(([cols, show]) =>
          emptyAtEnd(cols as number) ? <li key={cols} aria-hidden className={`bg-surface ${show}`} style={{ gridColumn: `span ${emptyAtEnd(cols as number)}` }} /> : null,
        )}
      </ol>

      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-3">
        {records.map((r) => (
          <div key={r.label} className="bg-surface p-4">
            <dt className="text-xs text-ink-3">{r.label}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-[-0.02em] tnum">{r.value}</dd>
            <dd className="mt-0.5 text-xs leading-snug text-pretty text-ink-2">{r.who}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
