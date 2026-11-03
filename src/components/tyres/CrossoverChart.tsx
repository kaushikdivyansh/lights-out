"use client";

import { useId, useState } from "react";
import { TYRE_COLOR } from "./TyreIcon";

/*
  When should a team switch tyres in the rain? Each tyre type is fastest in a
  different range of wetness. Where two lines cross is the "crossover", the
  point where the next tyre becomes quicker and teams start to pit.
  Illustrative numbers.
*/

const TYRES = [
  { key: "slick", name: "Slicks", color: TYRE_COLOR.medium, time: (w: number) => 90 + 38 * w ** 1.5 },
  { key: "inter", name: "Intermediates", color: TYRE_COLOR.inter, time: (w: number) => 94 + 5 * w + 22 * Math.max(0, w - 0.6) ** 2 * 4 },
  { key: "wet", name: "Full wets", color: TYRE_COLOR.wet, time: (w: number) => 98.5 + 3 * w },
] as const;

const W = 600;
const H = 180;
const PAD = { l: 34, r: 10, t: 10, b: 24 };
const Y_MIN = 89;
const Y_MAX = 106;

const x = (w: number) => PAD.l + w * (W - PAD.l - PAD.r);
const y = (t: number) => PAD.t + ((Math.min(t, Y_MAX) - Y_MIN) / (Y_MAX - Y_MIN)) * (H - PAD.t - PAD.b);

function path(f: (w: number) => number) {
  return Array.from({ length: 61 }, (_, i) => i / 60)
    .map((w, i) => `${i ? "L" : "M"}${x(w).toFixed(1)} ${y(f(w)).toFixed(1)}`)
    .join(" ");
}

const WORDS = ["Dry", "Damp", "Wet", "Soaked"];

// Each tyre is named above its line where it is fastest. There it is the top
// line, so the space above it is clear. Every line slopes down to the right,
// so the label goes a little past the middle of that range, where there is
// more room above it (the chart is only about 100 px tall on a phone).
const LABEL_AT = 0.6;
const LABELS = TYRES.map((t) => {
  const fastest = Array.from({ length: 201 }, (_, i) => i / 200).filter((w) => TYRES.every((o) => t.time(w) <= o.time(w)));
  const w = fastest[0] + (fastest[fastest.length - 1] - fastest[0]) * LABEL_AT;
  return { key: t.key, name: t.name, w, time: t.time(w) };
});

export function CrossoverChart() {
  const id = useId();
  const [wet, setWet] = useState(0.1);
  const best = [...TYRES].sort((a, b) => a.time(wet) - b.time(wet))[0];
  const word = WORDS[Math.min(3, Math.floor(wet * 4))];

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full select-none" role="img" aria-label={`Lap time against track wetness. At ${word.toLowerCase()}, ${best.name.toLowerCase()} are fastest.`}>
          {[90, 95, 100, 105].map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
              <text x={PAD.l - 6} y={y(t) + 3} textAnchor="end" className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)" }}>
                {t - 90 ? `+${t - 90}s` : "0"}
              </text>
            </g>
          ))}
          {WORDS.map((wd, i) => (
            <text key={wd} x={x((i + 0.5) / 4)} y={H - 7} textAnchor="middle" className="fill-ink-3" style={{ font: "500 9px var(--font-geist-mono)", letterSpacing: "0.08em" }}>
              {wd.toUpperCase()}
            </text>
          ))}
          {TYRES.map((t) => (
            <path key={t.key} d={path(t.time)} fill="none" stroke={t.color} strokeWidth={t === best ? 3.5 : 2} opacity={t === best ? 1 : 0.55} strokeLinecap="round" />
          ))}
          <line x1={x(wet)} x2={x(wet)} y1={PAD.t} y2={H - PAD.b} stroke="var(--ink)" strokeWidth="1" strokeDasharray="2 3" />
          <circle cx={x(wet)} cy={y(best.time(wet))} r="5" fill={best.color} stroke="var(--surface)" strokeWidth="2" />
        </svg>
        {LABELS.map((l) => (
          <span
            key={l.key}
            aria-hidden
            className="pointer-events-none absolute rounded-sm bg-surface/90 px-1 text-xs font-medium whitespace-nowrap text-ink-2"
            style={{ left: `${(x(l.w) / W) * 100}%`, top: `${(y(l.time) / H) * 100}%`, transform: "translate(-50%, calc(-100% - 4px))" }}
          >
            {l.name}
          </span>
        ))}
      </div>

      <div className="flex flex-col gap-1 border-t border-line p-4">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${id}-wet`} className="label">
            How wet is the track?
          </label>
          <span className="label">{word}</span>
        </div>
        <input
          id={`${id}-wet`}
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={wet}
          onChange={(e) => setWet(Number(e.target.value))}
          aria-valuetext={`${word}: ${best.name} are fastest`}
          className="h-11 w-full cursor-pointer accent-[var(--ink)]"
        />
        <p className="flex items-center gap-2 text-sm" aria-live="polite">
          <span className="size-2.5 rounded-full" style={{ background: best.color }} />
          Fastest now: <span className="font-medium">{best.name}</span>
        </p>
      </div>
    </div>
  );
}
