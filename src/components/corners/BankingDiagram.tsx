"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useMotionValueEvent, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useId, useState } from "react";
import { Range } from "@/components/Range";

const PRESETS = [
  { label: "Flat", deg: 0 },
  { label: "Indianapolis", deg: 9 },
  { label: "Zandvoort T3", deg: 19 },
];

const labelFont = { font: "500 10px var(--font-geist-mono)" };

// A car cornering at 3 g with 2 g of downforce pressing it into the track.
const CORNER_G = 3;
const DOWNFORCE_G = 2;

/** Share of the cornering force the tyres must supply, relative to a flat corner. */
function gripNeeded(deg: number) {
  const a = (deg * Math.PI) / 180;
  const sideways = CORNER_G * Math.cos(a) - Math.sin(a);
  const pressing = Math.cos(a) + CORNER_G * Math.sin(a) + DOWNFORCE_G;
  const flat = CORNER_G / (1 + DOWNFORCE_G);
  return sideways / pressing / flat;
}

export function BankingDiagram() {
  // useId can contain characters that are awkward inside url(#…) references.
  const id = `bank${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const reduced = useReducedMotion();
  const [target, setTarget] = useState(19);
  const spring = useSpring(19, { stiffness: 140, damping: 22 });
  const [deg, setDeg] = useState(19);

  useEffect(() => {
    if (reduced) spring.jump(target);
    else spring.set(target);
  }, [target, reduced, spring]);
  useMotionValueEvent(spring, "change", (v) => setDeg(v));

  const a = (deg * Math.PI) / 180;
  const pct = Math.round(gripNeeded(deg) * 100);

  // The car's centre of mass, 24 units above the road, tilts with it.
  const ox = -Math.sin(a) * 24;
  const oy = -Math.cos(a) * 24;
  // Push from the road: perpendicular to the surface, leaning towards the inside (left).
  const nLen = 112;
  const nx = -Math.sin(a) * nLen;
  const ny = -Math.cos(a) * nLen;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <svg viewBox="-240 -178 480 258" className="block h-auto w-full select-none" role="img" aria-label={`Track cross-section banked at ${Math.round(deg)} degrees`}>
        <defs>
          {(["ink", "ink-3", "throttle"] as const).map((c) => (
            <marker key={c} id={`${id}-${c}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 L10 5 L0 10 Z" fill={`var(--${c})`} />
            </marker>
          ))}
        </defs>

        {/* 12-unit icons, whose drawn arrow is inset 2.5 each side: their tips land on ±222, the labels'
            edges, and they centre on the capitals (baseline −158, cap height 7). Their line scales with the
            diagram, like its text, so not the site's fixed 1.5px. */}
        <ArrowLeft x={-224.5} y={-167.5} size={12} strokeWidth={2} absoluteStrokeWidth={false} className="text-ink-3" />
        <text x="-210" y="-158" className="fill-ink-3" style={{ ...labelFont, letterSpacing: "0.08em" }}>
          INSIDE OF CORNER
        </text>
        <text x="210" y="-158" textAnchor="end" className="fill-ink-3" style={{ ...labelFont, letterSpacing: "0.08em" }}>
          OUTSIDE
        </text>
        <ArrowRight x={212.5} y={-167.5} size={12} strokeWidth={2} absoluteStrokeWidth={false} className="text-ink-3" />

        <g transform={`rotate(${-deg})`}>
          {/* road surface, as seen from behind the car */}
          <rect x="-230" y="0" width="460" height="70" fill="var(--asphalt)" />
          <rect x="-230" y="0" width="460" height="2" fill="var(--asphalt-edge)" />
          <rect x="-230" y="0" width="14" height="4" fill="var(--kerb-red)" />
          <rect x="216" y="0" width="14" height="4" fill="var(--kerb-red)" />
          <CarRear />
        </g>

        {/* horizon reference */}
        <line x1="-230" x2="230" y1="0" y2="0" stroke="var(--line-strong)" strokeDasharray="3 4" />

        {/* weight */}
        <line x1={ox} y1={oy} x2={ox} y2={oy + 70} stroke="var(--ink-3)" strokeWidth="2.5" markerEnd={`url(#${id}-ink-3)`} />
        <text x={ox + 8} y={oy + 66} className="fill-ink-3" style={labelFont}>
          WEIGHT
        </text>

        {/* push from the road, split into its upward and sideways parts */}
        {deg > 1.5 && <line x1={ox} y1={oy} x2={ox} y2={oy + ny} stroke="var(--line-strong)" strokeDasharray="3 3" />}
        <line x1={ox} y1={oy} x2={ox + nx} y2={oy + ny} stroke="var(--ink)" strokeWidth="2.5" markerEnd={`url(#${id}-ink)`} />
        <text x={ox + 10} y={oy + ny + 4} className="fill-ink" style={labelFont}>
          ROAD PUSHES BACK
        </text>
        {deg > 1.5 && (
          <>
            <line x1={ox} y1={oy + ny} x2={ox + nx} y2={oy + ny} stroke="var(--throttle)" strokeWidth="2.5" markerEnd={`url(#${id}-throttle)`} />
            <text x={ox + nx - 8} y={oy + ny + 4} textAnchor="end" style={{ ...labelFont, fill: "var(--throttle)" }}>
              FREE TURNING FORCE
            </text>
          </>
        )}
      </svg>

      <div className="grid gap-5 border-t border-line p-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <label htmlFor={`${id}-angle`} className="label">
              Banking angle
            </label>
            <span className="tnum font-mono text-sm">{Math.round(deg)}°</span>
          </div>
          <Range
            id={`${id}-angle`}
            min={0}
            max={25}
            step={1}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            // 44px tall to grab with a thumb, like the site's other sliders; the negative margin keeps the spacing of a 24px one
            className="-my-2.5 h-11 w-full"
          />
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setTarget(p.deg)}
                aria-pressed={target === p.deg}
                className={`relative rounded-full border px-3 py-1.5 text-xs transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${
                  target === p.deg ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:text-ink"
                }`}
              >
                {p.label} · {p.deg}°
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:w-52">
          <span className="label">Grip the tyres must find</span>
          <span className="tnum font-mono text-2xl font-medium tracking-tight">{pct}%</span>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <span className="block h-full origin-left rounded-full bg-ink" style={{ transform: `scaleX(${pct / 100})` }} />
          </span>
          <span className="text-xs text-ink-3">of what a flat corner needs, same speed</span>
        </div>
      </div>
    </div>
  );
}

/** An F1 car seen from behind, sitting on y = 0. Muted so the force arrows read on top. */
function CarRear() {
  return (
    <g>
      <ellipse cx="0" cy="0" rx="66" ry="4" fill="black" opacity="0.4" />
      <rect x="-64" y="-30" width="26" height="30" rx="6" fill="var(--carbon)" stroke="var(--carbon-edge)" />
      <rect x="38" y="-30" width="26" height="30" rx="6" fill="var(--carbon)" stroke="var(--carbon-edge)" />
      <rect x="-56" y="-9" width="112" height="4" rx="1" fill="var(--carbon-edge)" />
      <path d="M-38 -7 L-31 -26 L31 -26 L38 -7 Z" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <path d="M-11 -26 L-7 -46 L7 -46 L11 -26 Z" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <rect x="-42" y="-62" width="84" height="9" rx="2" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <rect x="-44" y="-64" width="4" height="34" rx="1" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <rect x="40" y="-64" width="4" height="34" rx="1" fill="var(--surface-2)" stroke="var(--line-strong)" />
      <rect x="-5" y="-17" width="10" height="5" rx="1" fill="var(--signal)" />
    </g>
  );
}
