"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { season } from "@/lib/season";

type Format = "standard" | "sprint";

const KIND_STYLE = {
  practice: { label: "Practice", dot: "bg-ink-3", note: "No points. Teams test set-ups and tyres." },
  qualifying: { label: "Qualifying", dot: "bg-coast", note: "Sets the starting order." },
  race: { label: "Race", dot: "bg-brake", note: "Points on offer." },
} as const;

const NOTES: Record<string, string> = {
  "Practice 1": "An hour to learn the track and check the car.",
  "Practice 2": "Long runs on heavy fuel to see how the tyres wear.",
  "Practice 3": "The last chance to fine-tune before qualifying.",
  Qualifying: "Three knockout rounds decide the grid for Sunday.",
  "Sprint Qualifying": "A shorter knockout that sets the grid for the Sprint.",
  Sprint: `A ${season.points.sprintDistanceKm} km dash with points for the top ${season.points.sprint.length}.`,
  "Grand Prix": `The main event: about ${season.race.distanceKm} km, up to two hours.`,
};

/** The three days of a race weekend, with the sprint format a toggle away. */
export function WeekendTimeline() {
  const [format, setFormat] = useState<Format>("standard");
  const reduced = useReducedMotion();
  const days = season.weekend[format];

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Weekend format" className="flex rounded-full border border-line-strong p-0.5">
          {(
            [
              ["standard", "Normal weekend"],
              ["sprint", "Sprint weekend"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={format === key}
              onClick={() => setFormat(key)}
              className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                format === key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Key">
          {Object.values(KIND_STYLE).map((k) => (
            <li key={k.label} className="label flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${k.dot}`} />
              {k.label}
            </li>
          ))}
        </ul>
      </div>

      <ol className="grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
        {days.map((day) => (
          <li key={day.day} className="flex flex-col gap-3 p-4">
            <span className="label">{day.day}</span>
            <ol className="flex flex-col gap-2">
              {day.sessions.map((s, i) => (
                <motion.li
                  key={`${format}-${s.name}`}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: reduced ? 0 : i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-xl border border-line bg-bg p-3"
                >
                  <span className="flex items-center gap-2 font-medium">
                    <span className={`size-2 shrink-0 rounded-full ${KIND_STYLE[s.kind].dot}`} />
                    {s.name}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-3">{NOTES[s.name] ?? KIND_STYLE[s.kind].note}</span>
                </motion.li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}
