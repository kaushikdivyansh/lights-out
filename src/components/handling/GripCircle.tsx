"use client";

import { useId, useRef, useState } from "react";
import { Range } from "@/components/Range";

/*
  The grip circle. A tyre can brake, or turn, or do some of both, but the total
  can't leave the circle. Drag the dot (or use the sliders) and see what happens
  when you ask for too much.
*/

const PRESETS = [
  { label: "Braking in a straight line", brake: 0.95, turn: 0 },
  { label: "Trail braking", brake: 0.6, turn: 0.72 },
  { label: "Mid-corner", brake: 0, turn: 0.95 },
  { label: "Too much of both", brake: 0.85, turn: 0.8 },
];

const R = 80; // circle radius in the SVG
const MAX = 1.25; // how far past the circle the dot can go

export function GripCircle() {
  const id = useId();
  const [brake, setBrake] = useState(0.6);
  const [turn, setTurn] = useState(0.72);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const total = Math.hypot(brake, turn);
  const state = total > 1.02 ? "slide" : total > 0.92 ? "limit" : "spare";
  const color = state === "slide" ? "var(--brake)" : state === "limit" ? "var(--coast)" : "var(--throttle)";
  const dx = turn * R;
  const dy = brake * R;

  const fromPointer = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    // The SVG spans -110..110 in both axes.
    const x = ((e.clientX - r.left) / r.width) * 220 - 110;
    const y = ((e.clientY - r.top) / r.height) * 220 - 110;
    setTurn(clamp(x / R, 0, MAX));
    setBrake(clamp(y / R, 0, MAX));
  };

  return (
    <div className="grid overflow-hidden rounded-2xl border border-line bg-surface md:grid-cols-[minmax(0,22rem)_1fr]">
      <div className="flex items-center justify-center bg-bg p-4">
        <svg
          ref={svgRef}
          viewBox="-110 -110 220 220"
          className="w-full max-w-72 cursor-grab touch-none select-none active:cursor-grabbing"
          role="img"
          aria-label={`Grip circle: braking ${Math.round(brake * 100)}%, turning ${Math.round(turn * 100)}%, ${state === "slide" ? "sliding" : "within grip"}`}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            fromPointer(e);
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <circle r={R} style={{ fill: state === "slide" ? "color-mix(in oklch, var(--brake) 10%, var(--surface))" : "var(--surface)" }} stroke="var(--line-strong)" strokeWidth="1.5" />
          <circle r={R / 2} fill="none" stroke="var(--line)" />
          <path d={`M${-R} 0 H${R} M0 ${-R} V${R}`} stroke="var(--line-strong)" />
          <text y={R + 14} textAnchor="middle" className="fill-ink-3" style={{ font: "500 8px var(--font-geist-mono)", letterSpacing: "0.08em" }}>
            BRAKE
          </text>
          <text x={R + 6} y={3} className="fill-ink-3" style={{ font: "500 8px var(--font-geist-mono)", letterSpacing: "0.08em" }}>
            TURN
          </text>
          {/* the two demands, and their total */}
          <path d={`M0 0 H${dx}`} stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d={`M0 0 V${dy}`} stroke="var(--ink-3)" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d={`M0 0 L${dx} ${dy}`} stroke={color} strokeWidth="3" strokeLinecap="round" />
          <circle cx={dx} cy={dy} r="9" fill={color} stroke="var(--bg)" strokeWidth="3" />
        </svg>
      </div>

      <div className="flex flex-col gap-5 p-5">
        <div aria-live="polite">
          <p className="label" style={{ color: state === "slide" ? "var(--brake-ink)" : state === "limit" ? "var(--coast-ink)" : "var(--throttle-ink)" }}>
            {state === "slide" ? "Sliding" : state === "limit" ? "At the limit" : "Grip to spare"}
          </p>
          <p className="mt-2 min-h-[3lh] leading-relaxed text-pretty text-ink-2">
            {state === "slide"
              ? "You’re asking for more than the tyre has, so it slides. Too much steering and the front washes wide; too much brake and a wheel locks."
              : state === "limit"
                ? "Right on the edge of the circle, with every bit of grip in use. That’s the fastest a driver can go."
                : "The tyre could do more. A driver here is leaving lap time on the table."}
          </p>
        </div>

        {(
          [
            ["Braking", brake, setBrake],
            ["Turning", turn, setTurn],
          ] as const
        ).map(([name, value, set]) => (
          <div key={name} className="flex flex-col">
            <div className="flex items-baseline justify-between">
              <label htmlFor={`${id}-${name}`} className="label">
                {name}
              </label>
              <span className="tnum font-mono text-sm">{Math.round(value * 100)}%</span>
            </div>
            <Range
              id={`${id}-${name}`}
              min={0}
              max={MAX}
              step={0.01}
              value={value}
              onChange={(e) => set(Number(e.target.value))}
              aria-valuetext={`${Math.round(value * 100)}% of the tyre’s grip`}
              className="h-11 w-full"
            />
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setBrake(p.brake);
                setTurn(p.turn);
              }}
              className="relative h-8 rounded-full border border-line-strong px-3 text-xs text-ink-2 transition-[color,transform] duration-150 active:scale-[0.97] before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] hover:text-ink"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
