"use client";

import { useState } from "react";
import { isLevel, roundClimb, tracks, type Track } from "@/lib/tracks";

const MEASURES = {
  length: { label: "Lap length", value: (t: Track) => t.lengthKm, show: (t: Track) => `${t.lengthKm.toFixed(2)} km` },
  corners: { label: "Corners", value: (t: Track) => t.corners, show: (t: Track) => `${t.corners}` },
  climb: { label: "Climb", value: (t: Track) => t.render.climbM, show: (t: Track) => (isLevel(t) ? "level" : `~${roundClimb(t.render.climbM)} m`) },
} as const;
type Measure = keyof typeof MEASURES;

/** Every track on the calendar side by side: the longest, the twistiest, the hilliest. */
export function TrackCompare() {
  const [measure, setMeasure] = useState<Measure>("length");
  const m = MEASURES[measure];
  const sorted = [...tracks].sort((a, b) => m.value(b) - m.value(a));
  const max = m.value(sorted[0]);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="border-b border-line p-3">
        <div role="group" aria-label="Compare by" className="flex w-fit rounded-full border border-line-strong p-0.5">
          {(Object.keys(MEASURES) as Measure[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={measure === k}
              onClick={() => setMeasure(k)}
              className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                measure === k ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {MEASURES[k].label}
            </button>
          ))}
        </div>
      </div>
      <ol aria-label={`Tracks by ${m.label.toLowerCase()}`} className="flex flex-col gap-1.5 p-4">
        {sorted.map((t) => (
          <li key={t.slug} className="grid grid-cols-[7.5rem_1fr_3.5rem] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_4rem]">
            {/* wraps rather than truncates: "Barcelona-Catalunya" is wider than the phone column */}
            <span className="leading-snug">
              {/* the Bahrain race ran at Sepang this year; "Bahrain" alone would point at the wrong track */}
              {t.grandPrix.replace(" (in Malaysia)", ", at Sepang")}
              {t.type === "street" && <span className="ml-1.5 text-xs text-ink-3">street</span>}
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2">
              {/* scaled, not resized, so switching measure doesn't relayout every bar */}
              <span
                className="block h-full origin-left rounded-full bg-ink-2 transition-transform duration-300 ease-out motion-reduce:transition-none"
                style={{ transform: `scaleX(${max ? m.value(t) / max : 0})` }}
              />
            </span>
            <span className="text-right font-mono text-xs text-ink-2 tnum">{m.show(t)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
