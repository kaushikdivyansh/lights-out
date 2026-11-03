"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useMemo } from "react";
import labels from "@/lib/car-labels.json";

/*
  Names the parts in each step's pose, with a dot on the part and a leader line
  out to its label. The positions come from Blender (render_frames.py --labels),
  which finds a point on each part the camera can see, through the same camera
  that rendered the frame, so they line up with the picture exactly.
*/

type Anchor = { text: string; x: number; y: number; inFrame: boolean };
type Placed = Anchor & { side: 1 | -1; lx: number; ly: number; x0: number; x1: number };

const OFFSET_X = 0.07; // how far the label sits out from its part, as a share of the frame
const OFFSET_Y = 0.07; // and above it
const ROW_PX = 26; // a label's height plus breathing room
const CHAR_PX = 6.6; // rough width of a character at the label's font size
const PAD_PX = 22; // label padding and border

/** Lay out labels with each one on the given side of its part, and score the result. */
function layout(anchors: Anchor[], sides: (1 | -1)[], sidePx: number, limit = Infinity) {
  const row = ROW_PX / sidePx;
  const labels: Placed[] = anchors.map((a, i) => {
    const side = sides[i];
    const width = (a.text.length * CHAR_PX + PAD_PX) / sidePx;
    // keep the whole label inside the frame
    const lx = side > 0 ? Math.min(a.x + OFFSET_X, 0.97 - width) : Math.max(a.x - OFFSET_X, 0.03 + width);
    return { ...a, side, lx, ly: a.y - OFFSET_Y, x0: side > 0 ? lx : lx - width, x1: side > 0 ? lx + width : lx };
  });
  // Settle labels from the bottom up. One that would sit on a label already placed,
  // or cover another part's dot, moves up above it. Things only clash when they
  // overlap sideways too. (The tolerance matters: a label moved to exactly one row
  // above another can round to a hair under a row and clash with it forever.)
  const dots = labels.map((a) => ({ owner: a, x0: a.x - row / 4, x1: a.x + row / 4, ly: a.y, h: (row * 3) / 4 }));
  const placed: Placed[] = [];
  for (const p of [...labels].sort((a, b) => b.ly - a.ly)) {
    const others = [...placed.map((q) => ({ ...q, h: row })), ...dots.filter((d) => d.owner !== p)];
    for (let tries = 0; tries <= others.length; tries++) {
      const clash = others.find((q) => p.x0 < q.x1 && q.x0 < p.x1 && Math.abs(p.ly - q.ly) < q.h - 1e-6);
      if (!clash) break;
      p.ly = clash.ly - clash.h;
    }
    placed.push(p);
  }
  // if that ran anything off the top, shift everything down to fit
  const top = Math.min(...placed.map((p) => p.ly));
  if (top < row / 2) placed.forEach((p) => (p.ly += row / 2 - top));

  // Score it: leader lines that cross each other or run under a label are what
  // make callouts hard to follow, then long lines, then labels pointing inward
  // over the car rather than out from it. Give up once it can't beat `limit`.
  let cost = 0;
  for (let i = 0; i < placed.length && cost < limit; i++) {
    const p = placed[i];
    cost += Math.hypot(p.lx - p.x, p.ly - p.y) + ((p.x >= 0.5 ? 1 : -1) === p.side ? 0 : 0.1);
    for (let j = 0; j < placed.length; j++) {
      const q = placed[j];
      if (i === j) continue;
      if (crossesBox(p, q.x0, q.x1, q.ly - row * 0.4, q.ly + row * 0.4)) cost += 10;
      if (i < j && crosses(p, q)) cost += 10;
    }
  }
  return { placed, cost };
}

type Leader = { x: number; y: number; lx: number; ly: number };
const turn = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** Whether two leader lines cross. */
function crosses(p: Leader, q: Leader) {
  return (
    turn(p.x, p.y, p.lx, p.ly, q.x, q.y) * turn(p.x, p.y, p.lx, p.ly, q.lx, q.ly) < 0 &&
    turn(q.x, q.y, q.lx, q.ly, p.x, p.y) * turn(q.x, q.y, q.lx, q.ly, p.lx, p.ly) < 0
  );
}

/** Whether the middle of a leader line (not its ends, which touch the dot and its own label) runs through a box. */
function crossesBox(p: Leader, x0: number, x1: number, y0: number, y1: number) {
  // clip the segment's parameter range to the box, one axis at a time
  let lo = 0.05;
  let hi = 0.95;
  for (const [from, d, min, max] of [
    [p.x, p.lx - p.x, x0, x1],
    [p.y, p.ly - p.y, y0, y1],
  ]) {
    if (d === 0) {
      if (from <= min || from >= max) return false;
      continue;
    }
    const a = (min - from) / d;
    const b = (max - from) / d;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (lo >= hi) return false;
  }
  return true;
}

/** Try every left/right choice (a step has at most nine labels) and keep the clearest. */
function place(anchors: Anchor[], sidePx: number): Placed[] {
  const shown = anchors.filter((a) => a.inFrame);
  let best: ReturnType<typeof layout> | undefined;
  for (let mask = 0; mask < 1 << shown.length; mask++) {
    const tried = layout(shown, shown.map((_, i) => ((mask >> i) & 1 ? 1 : -1)), sidePx, best?.cost);
    if (!best || tried.cost < best.cost) best = tried;
  }
  return best?.placed ?? [];
}

export function CarLabels({ step, side }: { step: string | null; side: number }) {
  const reduced = useReducedMotion();
  // worked out once per step and frame size, not on every scroll update
  const placed = useMemo(() => {
    const anchors = step ? (labels as Record<string, Anchor[]>)[step] : undefined;
    return anchors && side > 0 ? place(anchors, side) : [];
  }, [step, side]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <AnimatePresence>
        {step && placed.length > 0 && (
          <motion.div
            key={step}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
              {placed.map((p) => (
                <line
                  key={p.text}
                  x1={p.x * 100}
                  y1={p.y * 100}
                  x2={p.lx * 100}
                  y2={p.ly * 100}
                  stroke="var(--ink-3)"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {placed.map((p, i) => (
              <motion.div key={p.text} className="absolute inset-0" initial={reduced ? false : { opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.025 * i, duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
                <span className="absolute size-1.5 -translate-1/2 rounded-full bg-ink ring-2 ring-bg" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />
                <span
                  className="absolute rounded-full border border-line-strong bg-surface px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-ink shadow-sm"
                  // right-hand labels start at their point; left-hand ones end there
                  style={{ left: `${p.lx * 100}%`, top: `${p.ly * 100}%`, transform: `translate(${p.side < 0 ? "-100%" : "0"}, -50%)` }}
                >
                  {p.text}
                </span>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
