"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Car } from "@/components/corners/Car";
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

// The scene: the car is drawn in metres and scaled up; it stops in its box at BOX.
const CAR_SCALE = 3.6;
const BOX = { x: 200, y: 70 };
const LANE = { from: 70, to: 330 };
const FRONT_AXLE = 1.55 * CAR_SCALE;
const REAR_AXLE = -1.85 * CAR_SCALE;
const WHEEL_Y = 0.81 * CAR_SCALE;
const STANDBY = 12.5; // how far either side of the car's path the crew wait

type CrewMember = { x: number; y: number; job: "gun" | "off" | "on" | "jack" | "steady" };

/** Where each of the crew works, relative to the stopped car: three per wheel, two jacks, two holding the car steady. */
const CREW: CrewMember[] = [
  ...[FRONT_AXLE, REAR_AXLE].flatMap((wx) =>
    [-1, 1].flatMap((side) => {
      const wy = side * WHEEL_Y;
      return [
        { x: wx, y: wy + side * 4, job: "gun" as const },
        { x: wx - 3.4, y: wy + side * 6.5, job: "off" as const },
        { x: wx + 3.4, y: wy + side * 6.5, job: "on" as const },
      ];
    }),
  ),
  { x: 12.5, y: 0, job: "jack" },
  { x: -12, y: 0, job: "jack" },
  { x: 0.4, y: -7.5, job: "steady" },
  { x: 0.4, y: 7.5, job: "steady" },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

export function PitStopTimeline() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
  // time into the stop itself, and the release light
  const stopT = Math.min(Math.max(t - STOP_START, 0), PHASES[1].seconds);
  const red = t >= STOP_START - 0.4 && t < STOP_END - 0.25;
  const green = t >= STOP_END - 0.25 && t < STOP_END + 1.5;
  const stopClock = Math.min(Math.max(t - STOP_START, 0), PHASES[1].seconds);
  const current = PHASES.find((_, i) => t < PHASES.slice(0, i + 1).reduce((a, p) => a + p.seconds, 0)) ?? PHASES[2];

  return (
    <div className="max-w-3xl overflow-hidden rounded-2xl border border-line bg-surface">
      {/* framed on the box, so the crew read; the car drives in from the left edge and out on the right */}
      <svg viewBox="105 40 190 58" className="block h-auto w-full select-none" role="img" aria-label="A car driving down the pit lane, stopping in its box while the crew change all four tyres, and leaving">
        <rect width="400" height="110" fill="var(--bg)" />
        {/* the pit wall between the track and the pit lane */}
        <rect x="0" y="45" width="400" height="2.2" fill="var(--kerb-white)" opacity="0.5" />
        <path d="M0 50 C 30 50 40 70 70 70 L330 70 C 360 70 370 50 400 50" fill="none" stroke="var(--asphalt)" strokeWidth="34" />
        <path d={`M${LANE.from} 87 H${LANE.to}`} stroke="var(--kerb-white)" strokeWidth="0.8" strokeDasharray="4 3" opacity="0.6" />
        {/* the team’s box, marked out in white on the lane */}
        <rect x={BOX.x - 15} y={BOX.y - 13} width="30" height="26" rx="1" fill="none" stroke="var(--kerb-white)" strokeOpacity="0.55" strokeWidth="0.5" strokeDasharray="2 1.2" />
        {/* the release light: red while the crew work, green when it’s safe to go */}
        <g transform={`translate(${BOX.x + 21} ${BOX.y + 12})`}>
          <rect x="-2.6" y="-5" width="5.2" height="10" rx="1.2" fill="#111" />
          <circle cy="-2.2" r="1.5" fill="var(--brake)" opacity={red ? 1 : 0.2} />
          <circle cy="2.2" r="1.5" fill="var(--throttle)" opacity={green ? 1 : 0.2} />
        </g>

        {/* the old tyres being carried off, and the new ones coming on */}
        {CREW.filter((c) => c.job === "off").map((c, i) => {
          const wheel = { x: c.x + 3.4, y: c.y - Math.sign(c.y) * 6.5 };
          const k = ease((stopT - 0.35) / 0.55);
          return (
            <Tyre key={`old${i}`} x={BOX.x + wheel.x + (c.x - 6 - wheel.x) * k} y={BOX.y + wheel.y + (c.y + Math.sign(c.y) * 4 - wheel.y) * k} hidden={stopT < 0.35 || t >= STOP_END + 0.6} />
          );
        })}
        {CREW.filter((c) => c.job === "on").map((c, i) => {
          const wheel = { x: c.x - 3.4, y: c.y - Math.sign(c.y) * 6.5 };
          const k = ease((stopT - 1.0) / 0.5);
          return (
            <Tyre
              key={`new${i}`}
              x={BOX.x + c.x + (wheel.x - c.x) * k}
              y={BOX.y + c.y + (wheel.y - c.y) * k}
              fresh
              hidden={stopT >= 1.5 || t >= STOP_END}
            />
          );
        })}

        <g transform={`translate(${LANE.from + along * (LANE.to - LANE.from)} ${BOX.y}) scale(${CAR_SCALE})`}>
          <Car uid={uid} />
        </g>

        {/* the crew wait either side of the car's path, step in as it stops, and step back to let it go */}
        {CREW.map((c, i) => {
          const away = c.job === "jack" ? { x: c.x, y: c.x > 0 ? STANDBY : -STANDBY } : { x: c.x, y: Math.sign(c.y) * STANDBY };
          const k = ease((t - STOP_START + 0.25) / 0.35) * (1 - ease((t - STOP_END + 0.25) / 0.3));
          const x = BOX.x + away.x + (c.x - away.x) * k;
          const y = BOX.y + away.y + (c.y - away.y) * k;
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="1.7" fill="var(--signal)" />
              <circle r="0.9" fill="#111" />
            </g>
          );
        })}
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

/** A tyre seen from above, carried by the crew; new ones show the compound colour. */
function Tyre({ x, y, fresh = false, hidden = false }: { x: number; y: number; fresh?: boolean; hidden?: boolean }) {
  if (hidden) return null;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-1.4" y="-0.7" width="2.8" height="1.4" rx="0.4" fill="#16161a" />
      {fresh && <rect x="-1.4" y="-0.18" width="2.8" height="0.36" fill="var(--tyre-medium)" />}
    </g>
  );
}
