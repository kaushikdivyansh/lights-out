"use client";

import { useState } from "react";
import { season } from "@/lib/season";
import { TYRE_COLOR, TyreRender } from "./TyreIcon";

const { dry, examples } = season.tyres;

/**
 * Pirelli's five dry compounds, and how three of them get picked and renamed
 * soft, medium and hard for each race. Pick a race to see the choice move.
 */
export function CompoundRange() {
  const [race, setRace] = useState(1);
  const pick = examples[race];
  const roleOf = (c: string) => (c === pick.soft ? "soft" : c === pick.medium ? "medium" : c === pick.hard ? "hard" : null);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="border-b border-line px-4 py-3">
        <div role="group" aria-label="Race" className="flex flex-wrap gap-1.5">
          {examples.map((e, i) => (
            <button
              key={e.race}
              type="button"
              aria-pressed={race === i}
              onClick={() => setRace(i)}
              className={`relative rounded-full border px-3 py-1 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                race === i ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:text-ink"
              }`}
            >
              {e.race}
            </button>
          ))}
        </div>
      </div>

      <ol className="grid grid-cols-5 gap-2 p-4 sm:gap-4 sm:p-6">
        {dry.map((c) => {
          const role = roleOf(c);
          return (
            <li key={c} className="flex flex-col items-center gap-2 text-center">
              {/* every look this tyre can take, stacked, so picking a race cross-fades between
                  images that are already loaded instead of swapping one and waiting for it */}
              <span className="grid w-full max-w-32 transition-opacity duration-200 ease-out motion-reduce:transition-none" style={{ opacity: role ? 1 : 0.45 }}>
                {(["plain", "hard", "medium", "soft"] as const).map((look) => (
                  <span
                    key={look}
                    className="col-start-1 row-start-1 transition-opacity duration-200 ease-out motion-reduce:transition-none"
                    style={{ opacity: (role ?? "plain") === look ? 1 : 0 }}
                  >
                    <TyreRender name={look} className="w-full" />
                  </span>
                ))}
              </span>
              <span className="tnum font-mono text-sm font-medium">{c}</span>
              {/* the compound colour beside its name, so it reads even where the sidewall band is tiny */}
              <span className={`label flex h-3 items-center gap-1.5 ${role ? "text-ink-2" : ""}`}>
                {role && <span aria-hidden className="size-1.5 rounded-full ring-1 ring-line-strong" style={{ background: TYRE_COLOR[role] }} />}
                {role ?? ""}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mx-4 mb-4 flex items-center gap-3 sm:mx-6">
        <span className="label">Harder</span>
        <span className="h-px flex-1 bg-gradient-to-r from-ink-3/40 via-ink-3 to-ink-3/40" />
        <span className="label">Softer</span>
      </div>
      <dl className="grid grid-cols-2 gap-px border-t border-line bg-line text-sm">
        <div className="bg-surface p-4">
          <dt className="label">Harder rubber</dt>
          <dd className="mt-1.5 leading-relaxed text-ink-2">Less grip, so slower, but it lasts much longer.</dd>
        </div>
        <div className="bg-surface p-4">
          <dt className="label">Softer rubber</dt>
          <dd className="mt-1.5 leading-relaxed text-ink-2">More grip and faster laps, but it wears out sooner.</dd>
        </div>
      </dl>
    </div>
  );
}

const LINEUP = [
  { key: "soft", name: "Soft", when: "Fastest, shortest-lived. Qualifying and short stints." },
  { key: "medium", name: "Medium", when: "The all-rounder. Often the race tyre." },
  { key: "hard", name: "Hard", when: "Slowest but toughest. Long stints." },
  { key: "inter", name: "Intermediate", when: "A damp track or light rain." },
  { key: "wet", name: "Wet", when: "Heavy rain and standing water." },
] as const;

/** The five tyre types, rendered, turned so you can see the colour and which have grooves. */
export function TyreLineup() {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
      {LINEUP.map((t) => (
        <li key={t.key} className="flex flex-col items-center gap-3 bg-surface p-4 text-center last:col-span-2 sm:last:col-span-1">
          <TyreRender name={t.key} className="w-full max-w-36" />
          <div>
            <p className="flex items-center justify-center gap-2 font-medium">
              <span aria-hidden className="size-2 rounded-full ring-1 ring-line-strong" style={{ background: TYRE_COLOR[t.key] }} />
              {t.name}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-pretty text-ink-3">{t.when}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
