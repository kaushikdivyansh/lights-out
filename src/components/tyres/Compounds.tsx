"use client";

import { useId, useState } from "react";
import { season } from "@/lib/season";
import { TYRE_COLOR, TyreIcon } from "./TyreIcon";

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
              className={`relative rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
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
              <span className="transition-opacity duration-200" style={{ opacity: role ? 1 : 0.4 }}>
                <TyreIcon color={role ? TYRE_COLOR[role] : "var(--ink-3)"} size={56} />
              </span>
              <span className="tnum font-mono text-sm font-medium">{c}</span>
              <span className={`label h-3 ${role ? "text-ink-2" : ""}`}>{role ?? ""}</span>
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
  { key: "soft", name: "Soft", tread: "slick", when: "Fastest, shortest-lived. Qualifying and short stints." },
  { key: "medium", name: "Medium", tread: "slick", when: "The all-rounder. Often the race tyre." },
  { key: "hard", name: "Hard", tread: "slick", when: "Slowest but toughest. Long stints." },
  { key: "inter", name: "Intermediate", tread: "inter", when: "A damp track or light rain." },
  { key: "wet", name: "Wet", tread: "wet", when: "Heavy rain and standing water." },
] as const;

/** The five tyre types, seen head-on so you can see which have grooves. */
export function TyreLineup() {
  return (
    <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
      {LINEUP.map((t) => (
        <li key={t.key} className="flex flex-col items-center gap-3 bg-surface p-4 text-center last:col-span-2 sm:last:col-span-1">
          <TyreFace color={TYRE_COLOR[t.key]} tread={t.tread} />
          <div>
            <p className="font-medium">{t.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-pretty text-ink-3">{t.when}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A tyre seen from the front: the tread face, with grooves for the rain tyres. */
function TyreFace({ color, tread }: { color: string; tread: "slick" | "inter" | "wet" }) {
  const sheen = `sheen${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const grooves = tread === "slick" ? [] : Array.from({ length: 7 }, (_, i) => i);
  return (
    <svg viewBox="0 0 60 80" className="h-20" aria-hidden>
      <rect x="4" y="2" width="52" height="76" rx="10" fill="#141417" />
      {/* sidewall stripes in the compound colour */}
      <rect x="4" y="2" width="5" height="76" rx="2.5" fill={color} opacity="0.9" />
      <rect x="51" y="2" width="5" height="76" rx="2.5" fill={color} opacity="0.9" />
      {/* a highlight across the middle, so it reads as round */}
      <rect x="11" y="2" width="38" height="76" fill={`url(#${sheen})`} opacity="0.5" />
      <defs>
        <linearGradient id={sheen} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.4" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#000" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {grooves.map((i) => {
        const y = 10 + i * 10;
        const depth = tread === "wet" ? 3 : 1.6;
        return (
          <g key={i} stroke="#000" strokeWidth={depth} strokeLinecap="round" fill="none">
            <path d={`M14 ${y} L22 ${y + 5} L30 ${y}`} />
            <path d={`M30 ${y} L38 ${y + 5} L46 ${y}`} />
          </g>
        );
      })}
      {tread === "wet" && <path d="M30 4 V76" stroke="#000" strokeWidth="2.5" />}
    </svg>
  );
}
