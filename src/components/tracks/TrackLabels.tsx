"use client";

import { useEffect, useRef, useState } from "react";
import type { TrackRender } from "@/lib/tracks";

/*
  Corner numbers and the start line over a track render. Each badge sits on its
  corner, but where corners come close together (Monaco's swimming pool, a
  chicane) the badges would overlap at small sizes, so overlapping ones are
  nudged apart, and off the Start label, just far enough to read. Laid out for
  the frame's actual width.
*/

const ASPECT = 10 / 16;

type Badge = { n: number; x: number; y: number };
/** Where the labels go, as shares of the frame: the still's, or the 3D view's as it turns (start null when hidden). */
export type LabelPoints = Pick<TrackRender, "corners"> & { start: TrackRender["start"] | null };

function layout(render: LabelPoints, w: number, size: number): Badge[] {
  const h = w * ASPECT;
  const badges = render.corners.map((c) => ({ n: c.n, x: c.x * w, y: c.y * h }));
  // the Start label sits above its point; treat it as a box badges keep out of
  const sx = (render.start?.x ?? 0) * w;
  const sy = (render.start?.y ?? 0) * h;
  // no label (hidden behind the track in 3D): an empty box nothing overlaps
  const start = render.start ? { x0: sx - 24, x1: sx + 24, y0: sy - 6 - size - 4, y1: sy - 4 } : { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  const gap = size + 1;
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let i = 0; i < badges.length; i++) {
      for (let j = i + 1; j < badges.length; j++) {
        const a = badges[i];
        const b = badges[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= gap) continue;
        if (d < 0.01) [dx, dy, d] = [1, 0, 1];
        const push = (gap - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
      const a = badges[i];
      const r = size / 2;
      if (a.x + r > start.x0 && a.x - r < start.x1 && a.y + r > start.y0 && a.y - r < start.y1) {
        a.y = start.y1 + r; // below the label, where the track is
        moved = true;
      }
    }
    if (!moved) break;
  }
  return badges;
}

export function TrackLabels({ render }: { render: LabelPoints }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // smaller badges in a small frame
  const size = w < 560 ? 16 : 20;
  const badges = w ? layout(render, w, size) : [];

  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0">
      {badges.map((b) => (
        <span
          key={b.n}
          className="absolute grid -translate-1/2 place-items-center rounded-full bg-ink font-mono font-semibold text-bg tnum"
          style={{ left: b.x, top: b.y, width: size, height: size, fontSize: size < 20 ? 9 : 10 }}
        >
          {b.n}
        </span>
      ))}
      {render.start && (
        <span
          className="absolute -translate-x-1/2 -translate-y-[calc(100%+6px)] rounded-full bg-ink px-2 py-0.5 text-[10px] font-medium whitespace-nowrap text-bg sm:text-[11px]"
          style={{ left: `${render.start.x * 100}%`, top: `${render.start.y * 100}%` }}
        >
          Start
        </span>
      )}
    </div>
  );
}
