/*
  A tiny lap simulator for single corners.

  1. Build a track centreline from straights and arcs (metres).
  2. Find a racing line: the minimum-curvature path that stays inside the
     track. That is the "outside, inside, outside" line drivers aim for.
  3. Run a quasi-steady-state speed trace over it: grip-limited speed in the
     corners, a forward pass for acceleration and a backward pass for braking.

  It runs on the server at build time; the client only receives numbers.
*/

export type Segment =
  | readonly ["straight", length: number]
  | readonly ["left" | "right", radius: number, degrees: number];

export type Phase = "brake" | "balance" | "throttle";

export type Markers = { brake: number; turnIn: number; apex: number; exit: number };

export type Board = { x: number; y: number; label: string };

export type SimResult = {
  /** viewBox: x, y, width, height (metres, rotated for framing). */
  viewBox: [number, number, number, number];
  halfWidth: number;
  centerPath: string;
  linePath: string;
  /** Kerbs as alternating 1 m blocks, one compound path per colour. */
  kerbs: { red: string; white: string };
  gravel: string[];
  boards: Board[];
  phaseRuns: { phase: Phase; d: string; from: number; to: number }[];
  samples: {
    x: number[];
    y: number[];
    heading: number[];
    s: number[];
    t: number[];
    kmh: number[];
    /** Sideways g, signed: positive while turning right. */
    latG: number[];
    /** Forward g, signed: negative under braking. */
    longG: number[];
    throttle: number[];
    brake: number[];
    /** Front-wheel steering angle in radians (exaggerated for legibility). */
    steer: number[];
    /** 2026 active aero: 1 in Straight Mode (wings opened), 0 in Corner Mode. */
    aero: number[];
    phase: Phase[];
  };
  markers: Markers;
  minKmh: number;
  maxKmh: number;
  maxLatG: number;
  duration: number;
};

const G = 9.81;
// Grip model: a_lat = g * (MU + AERO * v^2). Downforce grows with the square of speed.
const MU = 1.6;
const AERO = 4.0e-4;
const V_TOP = 93; // ~335 km/h
const POWER_TO_MASS = 940; // W/kg, roughly 750 kW over 800 kg
const DRAG = 0.00105; // drag deceleration per (m/s)^2
const FRAME_ASPECT = 16 / 10;
// How strongly a V-shaped line avoids turning away from the middle of a bend.
// Tuned so the two lines come out level in a hairpin onto a long straight, while
// the U line is clearly faster through a fast corner. Neither style always wins.
const V_SHARPNESS = 8;
const V_APEX = 0.55; // where in the bend the turning bunches up (0 entry, 1 exit)
const V_SPREAD = 0.4; // how wide that zone is, as a share of the bend

type Pt = { x: number; y: number };

/**
 * How the driver shapes the corner. "u" is the minimum-curvature line: one
 * round, even arc that carries speed. "v" brakes deeper in a straight line,
 * turns the car sharply around the apex and straightens the exit early, so it
 * can get back on the power sooner.
 */
export type CornerStyle = "u" | "v";

export function simulateCorner(
  segments: readonly Segment[],
  opts: { entryKmh: number; halfWidth?: number; ds?: number; style?: CornerStyle },
): SimResult {
  const halfWidth = opts.halfWidth ?? 6.5;
  const ds = opts.ds ?? 2;

  const center = buildCenterline(segments, ds);
  const { offsets, clamped } = minimumCurvatureLine(center, halfWidth - 1.1, opts.style === "v" ? vWeights(center.curvature) : undefined);

  // Rotate everything so the corner fills a 16:10 frame.
  const rot = bestRotation(center.pts, halfWidth);
  const rotate = (p: Pt): Pt => ({
    x: p.x * Math.cos(rot) - p.y * Math.sin(rot),
    y: p.x * Math.sin(rot) + p.y * Math.cos(rot),
  });

  const cpts = center.pts.map(rotate);
  const normals = center.heading.map((h) => ({ x: -Math.sin(h + rot), y: Math.cos(h + rot) }));
  const line = cpts.map((c, i) => ({
    x: c.x + offsets[i] * normals[i].x,
    y: c.y + offsets[i] * normals[i].y,
  }));

  // Speed trace along the racing line.
  const n = line.length;
  const s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + dist(line[i - 1], line[i]));

  const kappa = smooth(lineCurvature(line, 2), 4);
  const vLim = kappa.map((k) => cornerSpeed(Math.abs(k)));

  // With a style, the tyres share their grip between turning and braking or
  // accelerating (the grip circle): the harder the car corners, the less it can
  // brake or accelerate. That trade-off is what separates a V line from a U.
  // Without one, the original, simpler model is kept so earlier chapters don't change.
  const share = (i: number, speed: number) => {
    if (!opts.style) return 1;
    const lat = speed ** 2 * Math.abs(kappa[i]);
    const max = G * (MU + AERO * speed ** 2);
    return Math.sqrt(Math.max(0.04, 1 - (lat / max) ** 2));
  };

  const v = new Array<number>(n);
  v[0] = Math.min(opts.entryKmh / 3.6, vLim[0]);
  for (let i = 1; i < n; i++) {
    const step = s[i] - s[i - 1];
    const a = Math.max(0, Math.min(G * 1.3 * share(i - 1, v[i - 1]), POWER_TO_MASS / Math.max(v[i - 1], 1)) - DRAG * v[i - 1] ** 2);
    v[i] = Math.min(vLim[i], Math.sqrt(v[i - 1] ** 2 + 2 * a * step), V_TOP);
  }
  for (let i = n - 2; i >= 0; i--) {
    const step = s[i + 1] - s[i];
    const brake = G * (2.0 + 4.5e-4 * v[i + 1] ** 2) * share(i + 1, v[i + 1]);
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * step));
  }

  const t = [0];
  for (let i = 1; i < n; i++) t.push(t[i - 1] + (s[i] - s[i - 1]) / ((v[i] + v[i - 1]) / 2));

  const phase = classifyPhases(v, s);
  const heading = line.map((_, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(n - 1, i + 1)];
    return Math.atan2(b.y - a.y, b.x - a.x);
  });

  // A point at `off` metres from the centreline, `f` of the way from sample i to i + 1.
  const edge = (i: number, f: number, off: number): Pt => {
    const j = Math.min(n - 1, i + 1);
    const lerp = (a: number, b: number) => a + (b - a) * f;
    return {
      x: lerp(cpts[i].x + off * normals[i].x, cpts[j].x + off * normals[j].x),
      y: lerp(cpts[i].y + off * normals[i].y, cpts[j].y + off * normals[j].y),
    };
  };
  const quad = (a: Pt, b: Pt, c: Pt, d: Pt) =>
    `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}L${round(c.x)} ${round(c.y)}L${round(d.x)} ${round(d.y)}Z`;

  // Kerbs: inside every bend, and on the outside where tight corners exit. Real kerbs
  // are short alternating blocks, so lay them as 1 m quads across the track edge.
  const kerbs = { red: "", white: "" };
  let block = 0;
  const kerb = (from: number, to: number, side: number) => {
    const inner = side * (halfWidth - 0.9);
    const outer = side * (halfWidth + 0.35);
    const steps = Math.round(ds);
    for (let i = Math.max(0, from); i < Math.min(n - 1, to); i++) {
      for (let k = 0; k < steps; k++) {
        const f0 = k / steps;
        const f1 = (k + 1) / steps;
        const d = quad(edge(i, f0, inner), edge(i, f1, inner), edge(i, f1, outer), edge(i, f0, outer));
        if (block++ % 2) kerbs.white += d;
        else kerbs.red += d;
      }
    }
  };

  // Gravel traps sit beyond the outside edge of tight corners, where a mistake runs wide.
  const gravel: string[] = [];
  const trap = (from: number, to: number, side: number) => {
    const outer: Pt[] = [];
    const inner: Pt[] = [];
    const a = Math.max(0, from);
    const b = Math.min(n - 1, to);
    for (let i = a; i <= b; i++) {
      const depth = 4 + 12 * Math.sin((Math.PI * (i - a)) / Math.max(1, b - a));
      inner.push(edge(i, 0, side * (halfWidth + 3)));
      outer.push(edge(i, 0, side * (halfWidth + 3 + depth)));
    }
    gravel.push(smoothPath([...inner, ...outer.reverse()]) + "Z");
  };

  // Braking boards count down the metres to a corner on the run-up.
  const boards: Board[] = [];
  const runs = runsOf(center.curvature);
  runs.forEach((arc, r) => {
    if (arc.value === 0) return;
    const side = Math.sign(arc.value);
    const len = arc.to - arc.from;
    const radius = 1 / Math.abs(arc.value);
    kerb(arc.from + Math.round(len * 0.15), arc.to - Math.round(len * 0.15), side);
    if (radius < 120) {
      kerb(arc.to - Math.round(len * 0.3), arc.to + Math.round(10 / ds), -side);
      trap(arc.from + Math.round(len * 0.2), arc.to + Math.round(30 / ds), -side);
    }
    const before = runs[r - 1];
    if (radius < 60 && before?.value === 0) {
      const straight = (before.to - before.from) * ds;
      for (const d of [150, 100, 50]) {
        if (d > straight) continue;
        const p = edge(arc.from - Math.round(d / ds), 0, -side * (halfWidth + 3));
        boards.push({ x: round(p.x), y: round(p.y), label: String(d) });
      }
    }
  });

  const phaseRuns = runsOf(phase).map((r) => {
    const to = Math.min(n - 1, r.to + 1);
    return { phase: r.value, from: r.from, to, d: smoothPath(line.slice(r.from, to + 1)) };
  });

  // Driver inputs and forces, derived from the speed trace.
  const accel = v.map((_, i) => {
    const j = Math.min(n - 1, i + 1);
    const i0 = j === i ? i - 1 : i;
    return (v[j] ** 2 - v[i0] ** 2) / (2 * (s[j] - s[i0]));
  });
  const longG = smooth(accel.map((a) => a / G), 2);
  const brake = accel.map((a, i) => clamp(-a / (G * (2.0 + 4.5e-4 * v[i] ** 2)), 0, 1));
  const throttle = accel.map((a, i) => {
    if (v[i] > V_TOP - 0.5) return 1;
    if (phase[i] === "throttle") return clamp(0.55 + a / 12, 0.55, 1);
    if (phase[i] === "balance") return 0.25;
    return 0;
  });
  const steer = kappa.map((k) => clamp(Math.atan(3.6 * k) * 2.4, -0.55, 0.55));

  const kmh = v.map((x) => x * 3.6);
  const latG = v.map((x, i) => (x * x * kappa[i]) / G);

  // Active aero: the wings open into Straight Mode on fast, straight, full-throttle
  // running and snap back to Corner Mode the moment the driver brakes or lifts.
  // Real tracks fix the zones in advance; we approximate them from the trace.
  const aero: number[] = [];
  for (let i = 0; i < n; i++) {
    const flat = phase[i] === "throttle";
    const open = i > 0 && aero[i - 1] === 1;
    // Open once settled on a straight; stay open through gentle kinks until a lift or brake.
    aero.push(flat && (open ? Math.abs(latG[i]) < 3 : Math.abs(latG[i]) < 1.2 && kmh[i] > 130) ? 1 : 0);
  }
  for (const run of runsOf(aero)) {
    if (run.value === 1 && (run.to - run.from) * ds < 24) aero.fill(0, run.from, run.to + 1);
  }

  return {
    viewBox: frame(cpts, halfWidth),
    halfWidth,
    centerPath: smoothPath(cpts),
    linePath: smoothPath(line),
    kerbs,
    gravel,
    boards,
    phaseRuns,
    samples: {
      x: line.map((p) => round(p.x)),
      y: line.map((p) => round(p.y)),
      heading: heading.map((h) => round(h, 4)),
      s: s.map((x) => round(x)),
      t: t.map((x) => round(x, 3)),
      kmh: kmh.map((x) => round(x, 1)),
      latG: latG.map((x) => round(x)),
      longG: longG.map((x) => round(x)),
      throttle: throttle.map((x) => round(x)),
      brake: brake.map((x) => round(x)),
      steer: steer.map((x) => round(x, 3)),
      aero,
      phase,
    },
    markers: findMarkers(v, kappa, phase, clamped, offsets, center.curvature),
    minKmh: Math.min(...kmh),
    maxKmh: Math.max(...kmh),
    maxLatG: Math.max(...latG.map(Math.abs)),
    duration: t[n - 1],
  };
}

/* ---------- geometry ---------- */

function buildCenterline(segments: readonly Segment[], ds: number) {
  const pts: Pt[] = [{ x: 0, y: 0 }];
  const heading = [0];
  const curvature = [0];
  let x = 0;
  let y = 0;
  let h = 0;

  for (const seg of segments) {
    // SVG y points down, so a right-hander increases the heading angle.
    const [len, k] =
      seg[0] === "straight"
        ? [seg[1], 0]
        : [(seg[1] * seg[2] * Math.PI) / 180, (seg[0] === "right" ? 1 : -1) / seg[1]];
    const steps = Math.max(1, Math.round(len / ds));
    const step = len / steps;
    for (let i = 0; i < steps; i++) {
      const dh = k * step;
      x += step * Math.cos(h + dh / 2);
      y += step * Math.sin(h + dh / 2);
      h += dh;
      pts.push({ x, y });
      heading.push(h);
      curvature.push(k);
    }
  }
  return { pts, heading, curvature };
}

/**
 * Find the racing line: each point may only slide sideways within ±limit.
 *
 * We minimise the sum of squared second differences (a discrete curvature),
 * which gives the classic "outside, inside, outside" line. That alone tends to
 * float a metre or two shy of the inside kerb, so a second pass pins each
 * corner's apex onto the kerb, as real drivers do. Each pass is a
 * box-constrained QP solved with an active-set loop. The system is
 * pentadiagonal, so every solve is O(n).
 */
function minimumCurvatureLine(center: ReturnType<typeof buildCenterline>, limit: number, weights?: number[]) {
  const { pts, heading, curvature } = center;
  const n = pts.length;
  const nx = heading.map((h) => -Math.sin(h));
  const ny = heading.map((h) => Math.cos(h));
  const W = 2;

  // Band storage: A[i][W + (j - i)] for |i - j| <= W.
  const A = Array.from({ length: n }, () => new Float64Array(2 * W + 1));
  const b = new Float64Array(n);
  const addTerm = (ids: number[], coef: number[], dx: number, dy: number, w: number) => {
    for (let a = 0; a < ids.length; a++) {
      const ia = ids[a];
      for (let c = 0; c < ids.length; c++) {
        const ic = ids[c];
        A[ia][W + ic - ia] += w * coef[a] * coef[c] * (nx[ia] * nx[ic] + ny[ia] * ny[ic]);
      }
      b[ia] -= w * coef[a] * (nx[ia] * dx + ny[ia] * dy);
    }
  };
  for (let j = 1; j < n - 1; j++) {
    const dx = pts[j - 1].x - 2 * pts[j].x + pts[j + 1].x;
    const dy = pts[j - 1].y - 2 * pts[j].y + pts[j + 1].y;
    addTerm([j - 1, j, j + 1], [1, -2, 1], dx, dy, weights?.[j] ?? 1);
  }
  for (let i = 0; i < n; i++) A[i][W] += 1e-6;

  const state = new Int8Array(n); // 0 free, ±1 clamped to ±limit
  const pinned = new Uint8Array(n);
  let o = solveActiveSet(A, b, state, pinned, limit, W);

  // Pin each bend's apex: the point where the line comes closest to the inside.
  for (const arc of runsOf(curvature)) {
    if (arc.value === 0) continue;
    const side = Math.sign(arc.value);
    let apex = arc.from;
    for (let i = arc.from; i <= arc.to; i++) if (side * o[i] > side * o[apex]) apex = i;
    if (side * o[apex] > -0.5 * limit) {
      state[apex] = side;
      pinned[apex] = 1;
    }
  }
  o = solveActiveSet(A, b, state, pinned, limit, W);

  return { offsets: Array.from(o), clamped: Array.from(state) };
}

/**
 * Curvature weights for a V-shaped line: turning is cheap in the middle of each
 * bend and grows steadily dearer towards its ends and along the straights, so
 * the optimiser bunches the steering up around the apex.
 */
function vWeights(curvature: number[]) {
  const arcs = runsOf(curvature).filter((r) => r.value !== 0);
  return curvature.map((_, j) => {
    let d = Infinity;
    for (const a of arcs) {
      const mid = a.from + V_APEX * (a.to - a.from);
      d = Math.min(d, Math.abs(j - mid) / Math.max(1, V_SPREAD * (a.to - a.from)));
    }
    return 1 + V_SHARPNESS * Math.min(1.6, d) ** 2;
  });
}

function solveActiveSet(A: Float64Array[], b: Float64Array, state: Int8Array, pinned: Uint8Array, limit: number, W: number) {
  const n = b.length;
  let o = new Float64Array(n);
  for (let iter = 0; iter < 200; iter++) {
    o = solveWithClamps(A, b, state, limit, W);

    let changed = false;
    for (let i = 0; i < n; i++) {
      if (state[i] !== 0) continue;
      const side = o[i] > limit + 1e-6 ? 1 : o[i] < -limit - 1e-6 ? -1 : 0;
      if (side !== 0) {
        state[i] = side;
        changed = true;
      }
    }
    if (changed) continue;

    // Release clamps whose gradient wants to pull the point back inside.
    for (let i = 0; i < n; i++) {
      if (state[i] === 0 || pinned[i]) continue;
      let g = -b[i];
      for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) g += A[i][W + j - i] * o[j];
      if ((state[i] === 1 && g > 1e-9) || (state[i] === -1 && g < -1e-9)) {
        state[i] = 0;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return o;
}

function solveWithClamps(A: Float64Array[], b: Float64Array, state: Int8Array, limit: number, W: number) {
  const n = b.length;
  const out = new Float64Array(n);
  const free: number[] = [];
  for (let i = 0; i < n; i++) {
    if (state[i] === 0) free.push(i);
    else out[i] = state[i] * limit;
  }
  const m = free.length;
  if (m === 0) return out;

  // Build the reduced banded system. Removing rows keeps the bandwidth <= W.
  const M = Array.from({ length: m }, () => new Float64Array(2 * W + 1));
  const r = new Float64Array(m);
  for (let a = 0; a < m; a++) {
    const i = free[a];
    r[a] = b[i];
    for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) {
      const aij = A[i][W + j - i];
      if (state[j] !== 0) r[a] -= aij * out[j];
    }
    for (let c = Math.max(0, a - W); c <= Math.min(m - 1, a + W); c++) {
      const j = free[c];
      if (Math.abs(j - i) <= W) M[a][W + c - a] = A[i][W + j - i];
    }
  }

  // Banded Gaussian elimination (symmetric positive definite, no pivoting).
  for (let k = 0; k < m; k++) {
    const pivot = M[k][W];
    for (let i = k + 1; i <= Math.min(m - 1, k + W); i++) {
      const f = M[i][W + k - i] / pivot;
      if (f === 0) continue;
      for (let j = k; j <= Math.min(m - 1, k + W); j++) M[i][W + j - i] -= f * M[k][W + j - k];
      r[i] -= f * r[k];
    }
  }
  const x = new Float64Array(m);
  for (let i = m - 1; i >= 0; i--) {
    let acc = r[i];
    for (let j = i + 1; j <= Math.min(m - 1, i + W); j++) acc -= M[i][W + j - i] * x[j];
    x[i] = acc / M[i][W];
  }
  for (let a = 0; a < m; a++) out[free[a]] = x[a];
  return out;
}

function lineCurvature(pts: Pt[], k: number) {
  const n = pts.length;
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - k)];
    const b = pts[i];
    const c = pts[Math.min(n - 1, i + k)];
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const denom = dist(a, b) * dist(b, c) * dist(a, c);
    return denom === 0 ? 0 : (2 * cross) / denom;
  });
}

/** Grip-limited speed for a given curvature. Downforce makes big radii flat out. */
function cornerSpeed(kappa: number) {
  if (kappa < 1e-5) return V_TOP;
  const R = 1 / kappa;
  const denom = 1 - R * G * AERO;
  if (denom <= 0) return V_TOP;
  return Math.min(V_TOP, Math.sqrt((R * G * MU) / denom));
}

function classifyPhases(v: number[], s: number[]): Phase[] {
  const n = v.length;
  const raw: Phase[] = v.map((_, i) => {
    const j = Math.min(n - 1, i + 1);
    const i0 = j === i ? i - 1 : i;
    const a = (v[j] ** 2 - v[i0] ** 2) / (2 * (s[j] - s[i0]));
    if (a < -3) return "brake";
    if (a > 1 || v[i] > V_TOP - 0.5) return "throttle";
    return "balance";
  });
  // Drop runs shorter than 5 samples so the colours don't flicker.
  const runs = runsOf(raw);
  for (let r = 1; r < runs.length; r++) {
    if (runs[r].to - runs[r].from < 4) {
      for (let i = runs[r].from; i <= runs[r].to; i++) raw[i] = raw[runs[r].from - 1];
    }
  }
  return raw;
}

function findMarkers(
  v: number[],
  kappa: number[],
  phase: Phase[],
  clamped: number[],
  offsets: number[],
  centerK: number[],
): Markers {
  const n = v.length;
  let vmin = 0;
  for (let i = 1; i < n; i++) if (v[i] < v[vmin]) vmin = i;

  // Apex: the middle of the inside-kerb run nearest the slowest point.
  const inside = Math.sign(centerK[vmin]) || Math.sign(kappa[vmin]) || 1;
  let apex = vmin;
  let best = Infinity;
  for (const run of runsOf(clamped)) {
    if (run.value !== inside) continue;
    const mid = Math.round((run.from + run.to) / 2);
    if (Math.abs(mid - vmin) < best) {
      best = Math.abs(mid - vmin);
      apex = mid;
    }
  }

  let brake = apex;
  while (brake > 0 && phase[brake] !== "brake") brake--;
  while (brake > 0 && phase[brake - 1] === "brake") brake--;

  let turnIn = brake;
  const kApex = Math.abs(kappa[apex]);
  while (turnIn < apex && Math.abs(kappa[turnIn]) < 0.3 * kApex) turnIn++;

  // Track-out: where the line reaches the outside edge again after the apex.
  let exit = apex;
  for (let i = apex; i < Math.min(n, apex + 40); i++) {
    if (-inside * offsets[i] > -inside * offsets[exit] + 0.05) exit = i;
  }

  return { brake, turnIn, apex, exit };
}

/* ---------- framing & paths ---------- */

function bestRotation(pts: Pt[], pad: number) {
  let best = 0;
  let bestScore = -Infinity;
  for (let deg = -70; deg <= 70; deg += 2) {
    const a = (deg * Math.PI) / 180;
    const [, , w, h] = bbox(pts, a, pad);
    const score = Math.min(FRAME_ASPECT / w, 1 / h) * (1 - 0.0015 * Math.abs(deg));
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

function bbox(pts: Pt[], a: number, pad: number): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (const p of pts) {
    const x = p.x * c - p.y * s;
    const y = p.x * s + p.y * c;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return [minX - pad, minY - pad, maxX - minX + 2 * pad, maxY - minY + 2 * pad];
}

function frame(pts: Pt[], halfWidth: number): [number, number, number, number] {
  const [x, y, w, h] = bbox(pts, 0, halfWidth);
  // Pad 10% then grow the short side so the frame is exactly 16:10.
  let fw = w * 1.1;
  let fh = h * 1.1;
  if (fw / fh > FRAME_ASPECT) fh = fw / FRAME_ASPECT;
  else fw = fh * FRAME_ASPECT;
  return [x + w / 2 - fw / 2, y + h / 2 - fh / 2, fw, fh].map((v) => round(v)) as [number, number, number, number];
}

/** Catmull-Rom spline through the points, as SVG cubic Béziers. */
function smoothPath(pts: Pt[]) {
  if (pts.length < 2) return "";
  let d = `M${round(pts[0].x)} ${round(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += `C${round(c1x)} ${round(c1y)} ${round(c2x)} ${round(c2y)} ${round(p2.x)} ${round(p2.y)}`;
  }
  return d;
}

/* ---------- helpers ---------- */

function runsOf<T>(values: T[]) {
  const runs: { value: T; from: number; to: number }[] = [];
  values.forEach((value, i) => {
    const last = runs[runs.length - 1];
    if (last && last.value === value) last.to = i;
    else runs.push({ value, from: i, to: i });
  });
  return runs;
}

function smooth(values: number[], radius: number) {
  return values.map((_, i) => {
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, i - radius); j <= Math.min(values.length - 1, i + radius); j++) {
      sum += values[j];
      count++;
    }
    return sum / count;
  });
}

function dist(a: Pt, b: Pt) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function round(v: number, places = 2) {
  const f = 10 ** places;
  return Math.round(v * f) / f;
}
