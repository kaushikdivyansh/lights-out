"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { season } from "@/lib/season";

/*
  A typical pit stop, to scale in time. The stop itself is a couple of seconds;
  most of the cost is driving the pit lane at the speed limit. Numbers are
  typical rather than for a specific track.
*/

const PHASES = [
  { key: "in", label: "Pit lane in", seconds: 9.5, color: "var(--ink-3)", note: `Down to ${season.pitLane.speedLimitKmh} km/h, the pit-lane speed limit.` },
  { key: "stop", label: "Stopped", seconds: 2.4, color: "var(--brake)", note: "About 20 crew change all four tyres." },
  { key: "out", label: "Pit lane out", seconds: 9.0, color: "var(--ink-3)", note: `Still held to ${season.pitLane.speedLimitKmh} km/h until the exit line.` },
] as const;

const TOTAL = PHASES.reduce((t, p) => t + p.seconds, 0);
const STOP_START = PHASES[0].seconds;
const STOP_END = STOP_START + PHASES[1].seconds;
const PLAYBACK = 2.5; // the animation runs 2.5× real time

export function PitStopTimeline() {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const start = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    start.current = performance.now() - (t / PLAYBACK) * 1000;
    const tick = (now: number) => {
      const next = ((now - start.current) / 1000) * PLAYBACK;
      if (next >= TOTAL) {
        setT(TOTAL);
        setPlaying(false);
        return;
      }
      setT(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // Restart only when play is pressed; t is read once to resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const play = () => {
    if (reduced) {
      setT(TOTAL);
      return;
    }
    if (t >= TOTAL) setT(0);
    setPlaying(true);
  };

  // Where the car is along the pit lane (0..1): it waits at the box while stopped.
  const along = t < STOP_START ? (t / STOP_START) * 0.5 : t < STOP_END ? 0.5 : 0.5 + ((t - STOP_END) / PHASES[2].seconds) * 0.5;
  const stopped = t >= STOP_START && t < STOP_END;
  const stopClock = Math.min(Math.max(t - STOP_START, 0), PHASES[1].seconds);
  const current = PHASES.find((_, i) => t < PHASES.slice(0, i + 1).reduce((a, p) => a + p.seconds, 0)) ?? PHASES[2];

  return (
    <div className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
      <svg viewBox="0 0 400 110" className="block h-auto w-full select-none" role="img" aria-label="A car driving down the pit lane, stopping at its box, and leaving">
        <rect width="400" height="110" fill="var(--bg)" />
        {/* the race track above, the pit lane below */}
        <rect x="0" y="12" width="400" height="26" fill="var(--asphalt)" />
        <path d="M0 50 C 30 50 40 70 70 70 L330 70 C 360 70 370 50 400 50" fill="none" stroke="var(--asphalt)" strokeWidth="22" />
        <path d="M70 81 H330" stroke="var(--kerb-white)" strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
        {/* the team’s box */}
        <rect x="185" y="83" width="30" height="16" rx="2" fill="var(--signal)" opacity="0.18" stroke="var(--signal)" strokeWidth="0.8" />
        <text x="200" y="94" textAnchor="middle" style={{ font: "600 6px var(--font-geist-mono)" }} className="fill-ink-3">
          BOX
        </text>
        {/* crew at the four corners while the car is stopped */}
        {stopped &&
          [
            [190, 62],
            [210, 62],
            [190, 78],
            [210, 78],
          ].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill="var(--coast)" />)}
        <g transform={`translate(${70 + along * 260} 70)`}>
          <rect x="-9" y="-3.6" width="18" height="7.2" rx="3" fill="var(--car)" stroke="#111" strokeWidth="0.6" />
          <rect x="-1" y="-1" width="9" height="2" fill="var(--signal)" />
        </g>
        <text x="8" y="29" style={{ font: "500 7px var(--font-geist-mono)", letterSpacing: "0.08em" }} className="fill-ink-3">
          TRACK
        </text>
      </svg>

      <div className="border-t border-line p-4">
        {/* the timeline, to scale */}
        <div className="relative flex h-3 overflow-hidden rounded-full bg-surface-2">
          {PHASES.map((p) => (
            <span key={p.key} className="h-full border-r border-surface last:border-r-0" style={{ width: `${(p.seconds / TOTAL) * 100}%`, background: p.color, opacity: 0.55 }} />
          ))}
          {/* progress: scaled rather than resized, so it doesn't trigger layout every frame */}
          <span className="absolute inset-0 origin-left bg-ink/25" style={{ transform: `scaleX(${t / TOTAL})` }} />
        </div>
        <ol className="mt-3 grid grid-cols-3 gap-3 text-sm">
          {PHASES.map((p) => (
            <li key={p.key} className={`transition-colors ${current === p && t > 0 ? "text-ink" : "text-ink-3"}`}>
              <span className="tnum font-mono">{p.seconds.toFixed(1)} s</span> {p.label}
              <span className="mt-0.5 hidden text-xs text-ink-3 sm:block">{p.note}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-4 py-3">
        <div className="flex gap-6">
          <p className="flex items-baseline gap-1.5">
            <span className="label">In the pit lane</span>
            <span className="tnum ml-1 font-mono text-lg font-medium">{t.toFixed(1)}</span>
            <span className="font-mono text-xs text-ink-3">s</span>
          </p>
          <p className="flex items-baseline gap-1.5">
            <span className="label">Stopped</span>
            <span className="tnum ml-1 font-mono text-lg font-medium">{stopClock.toFixed(1)}</span>
            <span className="font-mono text-xs text-ink-3">s</span>
          </p>
        </div>
        <button
          type="button"
          onClick={play}
          disabled={playing}
          className="relative before:absolute before:-inset-1.5 before:content-[''] h-8 min-w-[8.5rem] rounded-full bg-ink px-4 text-xs font-medium text-bg transition-transform duration-150 active:scale-[0.97] disabled:opacity-60"
        >
          {playing ? "Pitting…" : t >= TOTAL ? "Replay pit stop" : "Box, box!"}
        </button>
      </div>
    </div>
  );
}
