"use client";

import { useId, useRef, useState } from "react";
import { Car } from "@/components/corners/Car";
import { stateAt } from "@/components/corners/CornerSim";
import { PlayButton, usePlayback } from "@/components/Playback";
import { SpeedUnitLabel, SpeedValue } from "@/components/units";
import type { SimResult } from "@/lib/track/sim";

/*
  Two drivers, one corner. Both cars start the clip side by side at the same
  speed; one drives a U-shaped line (a round arc that carries speed), the other
  a V (brake deep, turn sharply, straight out). Play it, or scrub the time, and
  watch the gap open and close. Both runs come from the same simulator with the
  same grip, so the difference is only the line.
*/

export type StyleCorner = { id: string; name: string; u: SimResult; v: SimResult };

const STYLES = {
  u: { name: "U-shaped", color: "var(--series-1)", ink: "var(--series-1-ink)", dash: undefined },
  v: { name: "V-shaped", color: "var(--series-2)", ink: "var(--series-2-ink)", dash: "5 4" },
} as const;
type Style = keyof typeof STYLES;

const PLAYBACK = 1.4; // the clip runs a little faster than real time
const CAR_SCALE = 1.7; // drawn larger than life so the cars read at this zoom
const CHART_DASH = "10 7"; // longer than the legend's, since the chart shrinks to about half size on a phone
const CHART = { w: 600, h: 150, padL: 8, padR: 8, padT: 10, padB: 6 };

export function StyleCompare({ corners }: { corners: StyleCorner[] }) {
  const uid = useId().replace(/:/g, "");
  const [cornerId, setCornerId] = useState(corners[0].id);
  // the clip starts just before the braking zone, where the cars come into frame
  const startOf = (c: StyleCorner) => c.u.samples.t[Math.max(0, c.u.markers.brake - 9)];
  const [t, setT] = useState(() => startOf(corners[0]));
  const corner = corners.find((c) => c.id === cornerId)!;
  const end = Math.max(corner.u.duration, corner.v.duration);
  const start = startOf(corner);

  // Play from wherever the scrubber was when Play was pressed, a little faster
  // than real time, and stop at the end.
  const clock = useRef(0);
  const { ref, playing, setPlaying } = usePlayback({
    onFrame: (dt) => {
      clock.current = Math.min(end, clock.current + dt * PLAYBACK);
      setT(clock.current);
      return clock.current < end;
    },
  });

  const pick = (id: string) => {
    setCornerId(id);
    setPlaying(false);
    setT(startOf(corners.find((c) => c.id === id)!));
  };
  const play = () => {
    clock.current = t >= end ? start : t;
    setT(clock.current);
    setPlaying(true);
  };

  const at = { u: stateAt(corner.u.samples, t), v: stateAt(corner.v.samples, t) };
  const ahead: Style | null = Math.abs(at.u.s - at.v.s) < 0.5 ? null : at.u.s > at.v.s ? "u" : "v";
  const gapM = Math.abs(at.u.s - at.v.s);
  const winner: Style | null =
    Math.abs(corner.u.duration - corner.v.duration) < 0.02 ? null : corner.u.duration < corner.v.duration ? "u" : "v";

  const [vx, vy, vw, vh] = cornerFrame(corner);
  const tags = tagsFor(corner);

  // speed against distance, for both lines
  const maxS = Math.max(corner.u.samples.s.at(-1)!, corner.v.samples.s.at(-1)!);
  const maxKmh = Math.max(corner.u.maxKmh, corner.v.maxKmh) * 1.04;
  const cx = (s: number) => CHART.padL + (s / maxS) * (CHART.w - CHART.padL - CHART.padR);
  const cy = (kmh: number) => CHART.padT + (1 - kmh / maxKmh) * (CHART.h - CHART.padT - CHART.padB);
  const trace = (r: SimResult) => r.samples.s.map((s, i) => `${cx(s).toFixed(1)},${cy(r.samples.kmh[i]).toFixed(1)}`).join(" ");

  return (
    <div ref={ref} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Corner" className="flex rounded-full border border-line-strong p-0.5">
          {corners.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === cornerId}
              onClick={() => pick(c.id)}
              className={`relative rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                c.id === cornerId ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-xs text-ink-2">
          {(Object.keys(STYLES) as Style[]).map((k) => (
            <span key={k} className="flex items-center gap-1.5">
              <svg aria-hidden width="20" height="4" className="overflow-visible">
                <line x1="1" x2="19" y1="2" y2="2" stroke={STYLES[k].ink} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={STYLES[k].dash} />
              </svg>
              {STYLES[k].name}
            </span>
          ))}
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`${vx} ${vy} ${vw} ${vh}`}
          className="block aspect-[16/10] h-auto w-full select-none"
          role="img"
          aria-label={`${corner.name}: the U-shaped line is a round arc; the V-shaped line brakes later, turns sharply and leaves the corner straighter.`}
        >
          <rect x={vx - 400} y={vy - 400} width={vw + 800} height={vh + 800} fill="var(--grass)" />
          {corner.u.gravel.map((d, i) => (
            <path key={i} d={d} fill="var(--gravel)" />
          ))}
          <path
            d={corner.u.centerPath}
            fill="none"
            stroke="var(--track-edge)"
            strokeWidth={corner.u.halfWidth * 2 + 0.6}
            strokeLinejoin="round"
          />
          <path d={corner.u.centerPath} fill="none" stroke="var(--asphalt)" strokeWidth={corner.u.halfWidth * 2} strokeLinejoin="round" />
          <path d={corner.u.kerbs.white} fill="var(--kerb-white)" />
          <path d={corner.u.kerbs.red} fill="var(--kerb-red)" />
          {(["u", "v"] as const).map((k) => (
            <path
              key={k}
              d={corner[k].linePath}
              fill="none"
              stroke={STYLES[k].color}
              strokeWidth={vw * 0.0055}
              strokeLinecap="round"
              strokeOpacity={0.9}
            />
          ))}
          {(["u", "v"] as const).map((k) => (
            <g key={k} transform={`translate(${at[k].x} ${at[k].y}) rotate(${(at[k].heading * 180) / Math.PI}) scale(${CAR_SCALE})`}>
              <circle r={3.4} fill={STYLES[k].color} opacity={0.45} />
              <Car uid={`${uid}-${k}`} />
            </g>
          ))}
        </svg>
        {/* U and V on the lines themselves, so the pair reads without telling blue from orange */}
        {(["u", "v"] as const).map((k) => (
          <span
            key={k}
            aria-hidden
            className="pointer-events-none absolute grid size-5 place-items-center rounded-full font-mono text-[11px] font-semibold text-rubber ring-2 ring-(--asphalt)"
            style={{
              left: `${((tags[k].x - vx) / vw) * 100}%`,
              top: `${((tags[k].y - vy) / vh) * 100}%`,
              background: STYLES[k].color,
              transform: `translate(-50%, -50%) translate(${tags[k].nx * 14}px, ${tags[k].ny * 14}px)`,
            }}
          >
            {k.toUpperCase()}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <PlayButton playing={playing} ended={t >= end} onClick={playing ? () => setPlaying(false) : play} labels={{ play: "Play", pause: "Pause", replay: "Replay" }} />
        <input
          type="range"
          min={start}
          max={end}
          step={0.05}
          value={t}
          onChange={(e) => {
            setPlaying(false);
            setT(Number(e.target.value));
          }}
          aria-label="Time through the corner"
          aria-valuetext={`${(t - start).toFixed(1)} seconds`}
          className="h-11 min-w-40 flex-1 accent-[var(--ink)]"
        />
        {/* fixed width on wider screens, so the scrubber doesn't stretch as this text changes */}
        <p className="w-full text-sm text-ink-2 tnum sm:w-56 sm:text-right" aria-live={playing ? "off" : "polite"}>
          {t >= end
            ? winner
              ? `${STYLES[winner].name} is quicker by ${Math.abs(corner.u.duration - corner.v.duration).toFixed(2)} s`
              : "Dead level at the line"
            : ahead
              ? `${STYLES[ahead].name} ahead by ${gapM.toFixed(0)} m`
              : "Side by side"}
        </p>
      </div>

      {/* speed along the lap for both lines, with each car's current spot */}
      <div className="border-t border-line px-4 py-4">
        <p className="label">
          Speed through the corner (<SpeedUnitLabel />)
        </p>
        <svg viewBox={`0 0 ${CHART.w} ${CHART.h}`} className="mt-2 block h-auto w-full" aria-hidden>
          <line x1={CHART.padL} x2={CHART.w - CHART.padR} y1={CHART.h - CHART.padB} y2={CHART.h - CHART.padB} stroke="var(--line-strong)" />
          {(["u", "v"] as const).map((k) => (
            <polyline key={k} points={trace(corner[k])} fill="none" stroke={STYLES[k].ink} strokeWidth={2} strokeLinejoin="round" strokeDasharray={STYLES[k].dash && CHART_DASH} />
          ))}
          {(["u", "v"] as const).map((k) => (
            <circle key={k} cx={cx(at[k].s)} cy={cy(at[k].kmh)} r={4} fill={STYLES[k].ink} stroke="var(--surface)" strokeWidth={1.5} />
          ))}
        </svg>
        <p aria-hidden className="mt-1 flex justify-between text-xs text-ink-3">
          <span>entry</span>
          <span>down the next straight</span>
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm">
          {(["u", "v"] as const).map((k) => (
            <div key={k} className="bg-surface p-3">
              <dt className="flex items-center gap-1.5 text-xs text-ink-3">
                <span aria-hidden className="size-2 rounded-full" style={{ background: STYLES[k].ink }} />
                {STYLES[k].name}
              </dt>
              <dd className="mt-1 tnum">
                Slowest <SpeedValue kmh={corner[k].minKmh} /> <SpeedUnitLabel /> · {corner[k].duration.toFixed(2)} s
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/**
 * Frame the corner itself, from just before the braking point to a little past
 * the exit, rather than the whole run of straights, so the two lines read apart.
 */
function cornerFrame(c: StyleCorner): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of [c.u, c.v]) {
    const { x, y } = r.samples;
    for (let i = Math.max(0, r.markers.brake - 6); i <= Math.min(x.length - 1, r.markers.exit + 18); i++) {
      minX = Math.min(minX, x[i]);
      maxX = Math.max(maxX, x[i]);
      minY = Math.min(minY, y[i]);
      maxY = Math.max(maxY, y[i]);
    }
  }
  const pad = c.u.halfWidth + 6;
  let w = maxX - minX + 2 * pad;
  let h = maxY - minY + 2 * pad;
  if (w / h > 16 / 10) h = w / (16 / 10);
  else w = h * (16 / 10);
  return [(minX + maxX) / 2 - w / 2, (minY + maxY) / 2 - h / 2, w, h];
}

// worked out once per corner, not on every frame of playback
const tagCache = new WeakMap<StyleCorner, ReturnType<typeof lineTags>>();
function tagsFor(c: StyleCorner) {
  let t = tagCache.get(c);
  if (!t) tagCache.set(c, (t = lineTags(c)));
  return t;
}

/**
 * Where to tag each line: the spot in the corner where the two lines are
 * furthest apart, with each tag nudged outward along the gap so they never
 * meet. nx/ny is that outward direction for the tag on the screen.
 */
function lineTags(c: StyleCorner) {
  const { u, v } = c;
  const from = (r: SimResult) => Math.max(0, r.markers.brake - 4);
  const to = (r: SimResult) => Math.min(r.samples.x.length - 1, r.markers.exit + 8);
  let best = { i: from(u), j: from(v), d: -1 };
  for (let i = from(u); i <= to(u); i++) {
    let near = { j: from(v), d: Infinity };
    for (let j = from(v); j <= to(v); j++) {
      const d = Math.hypot(u.samples.x[i] - v.samples.x[j], u.samples.y[i] - v.samples.y[j]);
      if (d < near.d) near = { j, d };
    }
    if (near.d > best.d) best = { i, j: near.j, d: near.d };
  }
  const dx = (v.samples.x[best.j] - u.samples.x[best.i]) / best.d;
  const dy = (v.samples.y[best.j] - u.samples.y[best.i]) / best.d;
  return {
    u: { x: u.samples.x[best.i], y: u.samples.y[best.i], nx: -dx, ny: -dy },
    v: { x: v.samples.x[best.j], y: v.samples.y[best.j], nx: dx, ny: dy },
  };
}
