"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Car } from "@/components/corners/Car";
import { grid } from "@/lib/teams";

/*
  One car per team, in its colours, on an oval standing in for a 5 km lap.
  - Green: everyone at racing speed, gaps stay as they are.
  - VSC: everyone slows by the same amount, so the gaps (in seconds) stay too.
  - Safety car: the leader is held behind it and everyone else catches up,
    so the field bunches into a queue. That’s why safety cars shake up races.
*/

type Mode = "green" | "vsc" | "sc";

const LAP_M = 5000;
const RACE_MS = 70; // racing speed, m/s (about 250 km/h average)
const TIME_SCALE = 8; // the animation runs 8× faster than real time
const MIN_GAP_M = 45; // closest a car will follow under the safety car
// seconds behind the leader, one per team on the grid
const START_GAPS_S = [0, 3.1, 4.4, 8.2, 11.5, 13.0, 18.6, 24.0, 27.4, 31.1, 35.8].slice(0, grid.length);
const CAR_SCALE = 3.2; // the car drawing is in metres; this makes it read on a 5 km lap

const SPEED: Record<Mode, number> = { green: RACE_MS, vsc: RACE_MS * 0.6, sc: RACE_MS * 0.45 };

// The oval: two straights joined by semicircles, in a 400 × 200 canvas.
const L = 220;
const R = 62;
const CX = 200;
const CY = 100;
const PERIM = 2 * L + 2 * Math.PI * R;

function pointAt(meters: number) {
  let d = (((meters / LAP_M) * PERIM) % PERIM + PERIM) % PERIM;
  if (d < L) return { x: CX - L / 2 + d, y: CY + R, a: 0 };
  d -= L;
  if (d < Math.PI * R) {
    const t = d / R;
    return { x: CX + L / 2 + R * Math.sin(t), y: CY + R * Math.cos(t), a: -t * (180 / Math.PI) };
  }
  d -= Math.PI * R;
  if (d < L) return { x: CX + L / 2 - d, y: CY - R, a: 180 };
  d -= L;
  const t = d / R;
  return { x: CX - L / 2 - R * Math.sin(t), y: CY - R * Math.cos(t), a: 180 - t * (180 / Math.PI) };
}

const TRACK = `M${CX - L / 2} ${CY + R} H${CX + L / 2} A${R} ${R} 0 0 0 ${CX + L / 2} ${CY - R} H${CX - L / 2} A${R} ${R} 0 0 0 ${CX - L / 2} ${CY + R} Z`;

const COPY: Record<Mode, string> = {
  green: "Racing. Each car runs at full speed, so the gaps between them stay roughly the same.",
  vsc: "Virtual Safety Car. Every driver must slow to the same reduced pace, so the field keeps its gaps.",
  sc: "Safety car. The leader is held behind it while everyone else catches up. Big leads vanish, and the restart is a fresh fight.",
};

export function SafetyCarSim() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>("green");
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const carRefs = useRef<(SVGGElement | null)[]>([]);
  const scRef = useRef<SVGGElement>(null);
  const spreadRef = useRef<HTMLSpanElement>(null);
  const sim = useRef({ pos: START_GAPS_S.map((g) => 1200 - g * RACE_MS), sc: 0 });
  const modeRef = useRef<Mode>("green");

  const step = (dt: number) => {
    const s = sim.current;
    const m = modeRef.current;
    if (m === "sc") s.sc += SPEED.sc * dt;
    s.pos = s.pos.map((p, i) => {
      if (m !== "sc") return p + SPEED[m] * dt;
      // Under the safety car: close up to the car ahead (or the safety car), then match its pace.
      const ahead = i === 0 ? s.sc : s.pos[i - 1];
      const gap = ahead - p - MIN_GAP_M;
      return p + Math.max(0, Math.min(RACE_MS * 0.8 * dt, gap + SPEED.sc * dt));
    });
  };

  const draw = () => {
    const s = sim.current;
    s.pos.forEach((p, i) => {
      const { x, y, a } = pointAt(p);
      carRefs.current[i]?.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
    });
    const sc = scRef.current;
    if (sc) {
      const { x, y, a } = pointAt(s.sc);
      sc.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
      sc.setAttribute("visibility", modeRef.current === "sc" ? "visible" : "hidden");
    }
    if (spreadRef.current) spreadRef.current.textContent = ((s.pos[0] - s.pos[s.pos.length - 1]) / RACE_MS).toFixed(1);
  };

  const choose = (m: Mode) => {
    if (m === "sc" && modeRef.current !== "sc") sim.current.sc = sim.current.pos[0] + 260; // pulls out just ahead of the leader
    modeRef.current = m;
    setMode(m);
    if (reduced) {
      // No animation: jump straight to how the field looks a minute or so later.
      for (let i = 0; i < 2000; i++) step(0.05);
      draw();
    }
  };

  const reset = () => {
    sim.current = { pos: START_GAPS_S.map((g) => 1200 - g * RACE_MS), sc: 0 };
    modeRef.current = "green";
    setMode("green");
    draw();
  };

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    draw();
    if (!inView || reduced || paused) return;
    let raf = 0;
    let last = -1;
    const tick = (now: number) => {
      if (last < 0) last = now;
      const dt = (Math.min(0.05, (now - last) / 1000) * TIME_SCALE) / 4;
      last = now;
      for (let k = 0; k < 4; k++) step(dt);
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, paused]);

  return (
    <div ref={rootRef} className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Track status" className="flex rounded-full border border-line-strong p-0.5">
          {(
            [
              ["green", "Racing"],
              ["vsc", "VSC"],
              ["sc", "Safety car"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => choose(key)}
              className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                mode === key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="relative before:absolute before:-inset-1.5 before:content-[''] h-8 rounded-full border border-line-strong px-3.5 text-xs font-medium text-ink-2 transition-[color,transform] duration-150 hover:text-ink active:scale-[0.97]"
          >
            Spread them out again
          </button>
          {!reduced && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play animation" : "Pause animation"}
              className="relative before:absolute before:-inset-1.5 before:content-[''] grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-[color,transform] duration-150 hover:text-ink active:scale-[0.94]"
            >
              {paused ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                  <path d="M2.5 1.2v7.6a.5.5 0 0 0 .76.43l6.1-3.8a.5.5 0 0 0 0-.86l-6.1-3.8A.5.5 0 0 0 2.5 1.2Z" fill="currentColor" />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                  <rect x="1.5" y="1" width="2.4" height="8" rx="0.6" fill="currentColor" />
                  <rect x="6.1" y="1" width="2.4" height="8" rx="0.6" fill="currentColor" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox="0 0 400 200"
        className="block h-auto w-full select-none"
        role="img"
        aria-label={`${grid.length} cars, one per team in its colours, on an oval track`}
      >
        <defs>
          <pattern id={`${uid}-stripes`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="8" height="16" fill="var(--grass-stripe)" />
          </pattern>
        </defs>
        {/* grass with mowing stripes, as on the corner graphics */}
        <rect width="400" height="200" fill="var(--grass)" />
        <rect width="400" height="200" fill={`url(#${uid}-stripes)`} />
        <path d={TRACK} fill="none" stroke="oklch(0.92 0 0 / 0.7)" strokeWidth="17" />
        <path d={TRACK} fill="none" stroke="var(--asphalt)" strokeWidth="16" />
        {/* kerbs on the inside of both bends */}
        {[1, -1].map((side) => (
          <path
            key={side}
            d={`M${CX + (side * L) / 2} ${CY + side * (R - 7.2)} A${R - 7.2} ${R - 7.2} 0 0 0 ${CX + (side * L) / 2} ${CY - side * (R - 7.2)}`}
            fill="none"
            stroke="var(--kerb-red)"
            strokeWidth="1.6"
            strokeDasharray="2.4 2.4"
          />
        ))}
        {/* chequered start line */}
        {Array.from({ length: 8 }, (_, k) => (
          <rect key={k} x={CX - L / 2 + 30 + (k % 2) * 1.6} y={CY + R - 8 + k * 2} width="1.6" height="2" fill={k % 2 ? "#111" : "var(--kerb-white)"} />
        ))}
        {/* the safety car: a road car with its light bar */}
        <g ref={scRef} visibility="hidden">
          <rect x="-7.5" y="-3.4" width="15" height="6.8" rx="2.4" fill="oklch(0.86 0.005 270)" stroke="#111" strokeWidth="0.5" />
          <rect x="-2.5" y="-2.6" width="6" height="5.2" rx="1.2" fill="#1a1a1f" />
          <rect x="-1.2" y="-2.9" width="1.8" height="5.8" rx="0.6" fill="var(--coast)" />
        </g>
        {grid.map((team, i) => (
          <g
            key={team.slug}
            ref={(el) => {
              carRefs.current[i] = el;
            }}
          >
            <g transform={`scale(${CAR_SCALE})`}>
              <Car uid={`${uid}-${team.slug}`} livery={team.color} />
            </g>
          </g>
        ))}
      </svg>

      <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <p className="min-h-[3lh] text-sm leading-relaxed text-pretty text-ink-2 sm:min-h-[2lh]" aria-live="polite">
          {COPY[mode]}
        </p>
        <p className="flex items-baseline gap-1.5 sm:justify-end">
          <span className="label">Leader to last</span>
          <span ref={spreadRef} className="tnum ml-2 font-mono text-xl font-medium">
            {START_GAPS_S[START_GAPS_S.length - 1].toFixed(1)}
          </span>
          <span className="font-mono text-xs text-ink-3">s</span>
        </p>
      </div>
    </div>
  );
}
