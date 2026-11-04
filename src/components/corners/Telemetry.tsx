import type { Ref } from "react";

/*
  Broadcast-style telemetry widgets. They render static markup; the corner
  animation loop writes values straight into the refs every frame.
*/

export const GAUGE_MAX_KMH = 350;
export const G_CIRCLE_MAX = 5;

// A 240° arc, open at the bottom.
const ARC = "M13.63 71 A42 42 0 1 1 86.37 71";
const TICKS = Array.from({ length: 8 }, (_, i) => {
  const a = ((150 + (240 * i) / 7) * Math.PI) / 180;
  return { x1: 50 + 36 * Math.cos(a), y1: 50 + 36 * Math.sin(a), x2: 50 + 39 * Math.cos(a), y2: 50 + 39 * Math.sin(a) };
});

export function SpeedGauge({
  arcRef,
  speedRef,
  gearRef,
  className = "w-28",
}: {
  arcRef: Ref<SVGPathElement>;
  speedRef: Ref<SVGTextElement>;
  gearRef: Ref<SVGTextElement>;
  className?: string;
}) {
  return (
    <svg viewBox="0 4 100 80" className={`shrink-0 ${className}`} role="group" aria-label="Speed and gear">
      <path d={ARC} fill="none" stroke="var(--surface-2)" strokeWidth="6" strokeLinecap="round" />
      {TICKS.map((t, i) => (
        <line key={i} {...t} stroke="var(--ink-3)" strokeWidth="1" opacity="0.6" />
      ))}
      <path
        ref={arcRef}
        d={ARC}
        fill="none"
        stroke="var(--throttle)"
        strokeWidth="6"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 1"
        strokeDashoffset={1}
      />
      <text ref={speedRef} x="50" y="54" textAnchor="middle" className="tnum fill-ink" style={{ font: "500 21px var(--font-geist-mono)" }}>
        0
      </text>
      <text x="50" y="66" textAnchor="middle" className="fill-ink-3" style={{ font: "500 7px var(--font-geist-mono)", letterSpacing: "0.08em" }}>
        {/* both units; UNIT_CSS shows the reader's (units.tsx) */}
        <tspan className="when-kmh">KM/H</tspan>
        <tspan className="when-mph">MPH</tspan>
      </text>
      <rect x="40" y="70" width="20" height="13" rx="3" fill="var(--surface-2)" />
      <text ref={gearRef} x="50" y="80" textAnchor="middle" className="tnum fill-ink" style={{ font: "600 9px var(--font-geist-mono)" }}>
        8
      </text>
    </svg>
  );
}

export function Pedals({ throttleRef, brakeRef }: { throttleRef: Ref<HTMLSpanElement>; brakeRef: Ref<HTMLSpanElement> }) {
  return (
    <div className="flex shrink-0 gap-2.5" role="group" aria-label="Throttle and brake">
      {[
        { label: "Thr", ref: throttleRef, color: "var(--throttle)" },
        { label: "Brk", ref: brakeRef, color: "var(--brake)" },
      ].map((p) => (
        <div key={p.label} className="flex flex-col items-center gap-1.5">
          <span className="relative h-14 w-2.5 overflow-hidden rounded-full bg-surface-2">
            <span ref={p.ref} className="absolute inset-0 origin-bottom rounded-full" style={{ background: p.color, transform: "scaleY(0)" }} />
          </span>
          <span className="label text-[10px]">{p.label}</span>
        </div>
      ))}
    </div>
  );
}

/** 2026 active aero: lights up while the wings are open in Straight Mode. */
export function AeroLight({ lightRef }: { lightRef: Ref<HTMLSpanElement> }) {
  return (
    <span
      ref={lightRef}
      data-mode="corner"
      className="group/aero label flex items-center gap-1.5 rounded-full border border-line-strong px-2 py-1 text-[10px] whitespace-nowrap transition-colors duration-150 data-[mode=straight]:border-throttle/50 data-[mode=straight]:text-throttle-ink"
    >
      <span className="size-1.5 rounded-full bg-ink-3 transition-colors duration-150 group-data-[mode=straight]/aero:bg-throttle" />
      {/* "mode" drops off on phones so the row fits */}
      <span className="group-data-[mode=straight]/aero:hidden">
        Corner<span className="hidden sm:inline"> mode</span>
      </span>
      <span className="hidden group-data-[mode=straight]/aero:inline">
        Straight<span className="hidden sm:inline"> mode</span>
      </span>
    </span>
  );
}

/** The friction circle: where the tyres' grip is going, braking and turning. */
export function GCircle({ dotRef, trailRef }: { dotRef: Ref<SVGCircleElement>; trailRef: Ref<SVGPolylineElement> }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5">
      <svg viewBox="-1.12 -1.12 2.24 2.24" className="size-14" role="group" aria-label="G-force">
        <circle r="1" fill="var(--surface-2)" />
        <circle r="0.6" fill="none" stroke="var(--line-strong)" strokeWidth="0.03" />
        <path d="M-1 0 H1 M0 -1 V1" stroke="var(--line-strong)" strokeWidth="0.03" />
        <polyline ref={trailRef} fill="none" stroke="var(--ink-3)" strokeWidth="0.05" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
        <circle ref={dotRef} r="0.11" fill="var(--ink)" />
      </svg>
      <span className="label text-[10px]">G-force</span>
    </div>
  );
}
