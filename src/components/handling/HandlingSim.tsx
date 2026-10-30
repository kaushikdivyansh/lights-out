"use client";

import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { CAR_LENGTH, Car, WHEELS } from "@/components/corners/Car";
import { stateAt } from "@/components/corners/CornerSim";
import type { SimResult } from "@/lib/track/sim";

/*
  One corner, driven three ways. The base lap comes from the corner simulator;
  understeer and oversteer are then layered on top as a teaching model, not a
  physics model:
  - Understeer: the front tyres saturate, so the car runs wide of the line even
    though the driver adds steering.
  - Oversteer: the rear tyres saturate, so the car's body rotates past its path
    and the driver counter-steers to catch it.
  `balance` slides continuously between them: -1 understeer, 0 neutral, +1 oversteer.
*/

const RATE = 0.55; // playback speed
const HOLD = 1.2; // seconds to rest at the end, so the skid marks can be read
const WIDE_M = 9; // how far a full understeer runs wide
const SPIN = 0.5; // radians of body rotation in a full oversteer
const WHEEL_RATIO = 6; // steering wheel turns this much more than the tyres (exaggerated)

type Props = { data: SimResult; label: string };

function smoothstep(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** One skid line per wheel: front-left, front-right, rear-left, rear-right. */
function freshSkids() {
  return { paths: ["", "", "", ""], was: [false, false, false, false] };
}

export function HandlingSim({ data, label }: Props) {
  const { samples, viewBox } = data;
  const [vx, vy, vw, vh] = viewBox;
  const n = samples.t.length;
  const duration = samples.t[n - 1];
  const uid = `hs${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const reduced = useReducedMotion();

  // Front wing: more wing = more front grip = towards oversteer.
  const [wing, setWing] = useState(0.15);
  const balance = (wing - 0.5) * 2;
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !reduced;
  const [inView, setInView] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const carRef = useRef<SVGGElement>(null);
  const wheelLRef = useRef<SVGGElement>(null);
  const wheelRRef = useRef<SVGGElement>(null);
  const glowRef = useRef<SVGGElement>(null);
  const skidRef = useRef<SVGPathElement>(null);
  const steeringRef = useRef<SVGGElement>(null);
  const frontBarRef = useRef<HTMLSpanElement>(null);
  const rearBarRef = useRef<HTMLSpanElement>(null);
  const frontTagRef = useRef<HTMLSpanElement>(null);
  const rearTagRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef(0);
  const balanceRef = useRef(balance);
  const skids = useRef(freshSkids());

  // How "in the corner" each sample is, and two memories of it: one that builds
  // through the corner and fades on the exit (running wide), one that peaks
  // around the apex and exit (rotation).
  const shape = useMemo(() => {
    // How sharply the line bends at each sample. Only the heart of the corner
    // counts: the line also bends gently on the run-up, and at speed that alone
    // would look like a corner if we went by g-force.
    const { heading, s } = samples;
    const bend = heading.map((_, i) => {
      const j = Math.min(n - 1, i + 1);
      const k = Math.max(0, i - 1);
      let d = heading[j] - heading[k];
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      return d / Math.max(1e-6, s[j] - s[k]);
    });
    const maxBend = Math.max(...bend.map(Math.abs)) || 1;
    const corner = bend.map((b) => smoothstep(0.35, 0.8, Math.abs(b) / maxBend));
    const side = Math.sign(bend[bend.findIndex((b) => Math.abs(b) === maxBend)]) || 1;
    const memory = (lengthM: number) => {
      const out: number[] = [];
      let acc = 0;
      corner.forEach((c, i) => {
        const ds = i ? samples.s[i] - samples.s[i - 1] : 0;
        const k = Math.exp(-ds / lengthM);
        acc = acc * k + c * (1 - k);
        out.push(acc);
      });
      const peak = Math.max(...out) || 1;
      return out.map((v) => v / peak);
    };
    return { corner, side, wide: memory(28), rot: memory(10) };
  }, [samples, n]);

  const carScale = (vw * 0.075) / CAR_LENGTH; // drawn larger than life so the slide is visible

  const draw = useCallback(
    (time: number) => {
      const st = stateAt(samples, Math.min(time, duration));
      const i = st.idx;
      const b = balanceRef.current;
      const under = Math.max(0, -b);
      const over = Math.max(0, b);
      const { side } = shape;
      const wide = shape.wide[i];
      const rot = shape.rot[i];
      const c = shape.corner[i];

      // Position: understeer pushes the car outward, away from the line.
      const out = -side * (under * WIDE_M * wide + over * 2.5 * rot);
      const nx = -Math.sin(st.heading);
      const ny = Math.cos(st.heading);
      const x = st.x + nx * out;
      const y = st.y + ny * out;

      // Heading: oversteer rotates the body into the corner, past where it's going.
      const heading = st.heading + side * (over * SPIN * rot - under * 0.06 * wide);
      // Steering: more lock in understeer, opposite lock (counter-steer) in oversteer.
      const steer = st.steer * (1 + 1.3 * under * wide) * (1 - over * rot) - side * over * 0.45 * rot;

      // How much grip each end is using. 1 = at the limit and sliding.
      const base = 0.35 + 0.6 * c;
      const front = Math.min(1, base + 0.7 * under * wide) * (1 - 0.25 * over * rot);
      const rear = Math.min(1, base + 0.7 * over * rot) * (1 - 0.25 * under * wide);
      const frontSlides = front > 0.97;
      const rearSlides = rear > 0.97;

      const deg = (r: number) => (r * 180) / Math.PI;
      carRef.current?.setAttribute("transform", `translate(${x} ${y}) rotate(${deg(heading)}) scale(${carScale})`);
      const wheel = `rotate(${deg(steer)})`;
      wheelLRef.current?.setAttribute("transform", wheel);
      wheelRRef.current?.setAttribute("transform", wheel);
      glowRef.current?.setAttribute("opacity", String(st.brake ** 0.7));
      steeringRef.current?.setAttribute("transform", `rotate(${deg(steer) * WHEEL_RATIO})`);

      // Skid marks: each sliding wheel extends its own line; a new slide starts a new one.
      const sk = skids.current;
      if (time <= duration) {
        const wheels = [
          [frontSlides, WHEELS.front.x, -WHEELS.front.y],
          [frontSlides, WHEELS.front.x, WHEELS.front.y],
          [rearSlides, WHEELS.rear.x, -WHEELS.rear.y],
          [rearSlides, WHEELS.rear.x, WHEELS.rear.y],
        ] as const;
        wheels.forEach(([sliding, wx, wy], k) => {
          if (sliding) {
            const lx = wx * carScale;
            const ly = wy * carScale;
            const px = x + lx * Math.cos(heading) - ly * Math.sin(heading);
            const py = y + lx * Math.sin(heading) + ly * Math.cos(heading);
            sk.paths[k] += `${sk.was[k] ? "L" : "M"}${px.toFixed(2)} ${py.toFixed(2)}`;
          }
          sk.was[k] = sliding;
        });
      }
      skidRef.current?.setAttribute("d", sk.paths.join(""));

      const bar = (el: HTMLSpanElement | null, v: number, slides: boolean) => {
        if (!el) return;
        el.style.transform = `scaleX(${v})`;
        el.style.background = slides ? "var(--brake)" : "var(--ink-2)";
      };
      bar(frontBarRef.current, front, frontSlides);
      bar(rearBarRef.current, rear, rearSlides);
      if (frontTagRef.current) frontTagRef.current.style.visibility = frontSlides ? "visible" : "hidden";
      if (rearTagRef.current) rearTagRef.current.style.visibility = rearSlides ? "visible" : "hidden";
    },
    [carScale, duration, samples, shape],
  );

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Balance changes take effect from the next lap; when paused, redraw now.
  useEffect(() => {
    balanceRef.current = balance;
    if (!playing || !inView) draw(timeRef.current);
  }, [balance, playing, inView, draw]);

  useEffect(() => {
    // With reduced motion, rest on the moment the slide is biggest.
    if (reduced && timeRef.current === 0) {
      const peak = shape.rot.indexOf(Math.max(...shape.rot));
      timeRef.current = samples.t[peak];
    }
    draw(timeRef.current);
    if (!playing || !inView) return;
    let raf = 0;
    let last = -1;
    const tick = (now: number) => {
      if (last < 0) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      timeRef.current += dt * RATE;
      if (timeRef.current > duration + HOLD) {
        timeRef.current = 0;
        skids.current = freshSkids();
      }
      draw(timeRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, inView, draw, duration, reduced, samples.t, shape.rot]);

  const preset = (w: number) => {
    setWing(w);
    // Start the lap again so the new behaviour shows from the turn-in.
    timeRef.current = 0;
    skids.current = freshSkids();
    // If paused, show the reset now (picking the current preset again changes no state).
    if (!playing || !inView) {
      balanceRef.current = (w - 0.5) * 2;
      draw(0);
    }
  };

  const mode = balance < -0.25 ? "under" : balance > 0.25 ? "over" : "neutral";

  return (
    <div ref={rootRef} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div role="group" aria-label="Car behaviour" className="flex rounded-full border border-line-strong p-0.5">
          {(
            [
              [0.15, "Understeer", "under"],
              [0.5, "Balanced", "neutral"],
              [0.85, "Oversteer", "over"],
            ] as const
          ).map(([w, text, key]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => preset(w)}
              className={`relative rounded-full px-3 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                mode === key ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setChoice(!playing)}
          aria-label={playing ? "Pause animation" : "Play animation"}
          className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-ink-2 transition-[color,transform] duration-150 before:absolute before:-inset-1.5 before:content-[''] hover:text-ink active:scale-[0.94]"
        >
          {playing ? (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <rect x="1.5" y="1" width="2.4" height="8" rx="0.6" fill="currentColor" />
              <rect x="6.1" y="1" width="2.4" height="8" rx="0.6" fill="currentColor" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
              <path d="M2.5 1.2v7.6a.5.5 0 0 0 .76.43l6.1-3.8a.5.5 0 0 0 0-.86l-6.1-3.8A.5.5 0 0 0 2.5 1.2Z" fill="currentColor" />
            </svg>
          )}
        </button>
      </div>

      <div className="relative">
        <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className="block aspect-[16/10] h-auto w-full select-none" role="img" aria-label={label}>
          <defs>
            <pattern id={`${uid}-stripes`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="8" height="16" fill="var(--grass-stripe)" />
            </pattern>
          </defs>
          <rect x={vx - 50} y={vy - 50} width={vw + 100} height={vh + 100} fill="var(--grass)" />
          <rect x={vx - 50} y={vy - 50} width={vw + 100} height={vh + 100} fill={`url(#${uid}-stripes)`} />
          {data.gravel.map((d, i) => (
            <path key={i} d={d} fill="var(--gravel)" />
          ))}
          <path d={data.centerPath} fill="none" stroke="oklch(0.92 0 0 / 0.8)" strokeWidth={data.halfWidth * 2 + 0.6} strokeLinejoin="round" />
          <path d={data.centerPath} fill="none" stroke="var(--asphalt)" strokeWidth={data.halfWidth * 2} strokeLinejoin="round" />
          <path d={data.kerbs.white} fill="var(--kerb-white)" />
          <path d={data.kerbs.red} fill="var(--kerb-red)" />
          {/* the line the driver is aiming for */}
          <path d={data.linePath} fill="none" stroke="oklch(1 0 0 / 0.55)" strokeWidth={vw * 0.004} strokeDasharray={`${vw * 0.012} ${vw * 0.01}`} strokeLinecap="round" />
          <path ref={skidRef} fill="none" stroke="black" strokeOpacity={0.45} strokeWidth={0.45} strokeLinecap="round" strokeLinejoin="round" />
          <g ref={carRef} transform={`translate(${samples.x[0]} ${samples.y[0]}) rotate(${(samples.heading[0] * 180) / Math.PI}) scale(${carScale})`}>
            <Car uid={uid} leftWheel={wheelLRef} rightWheel={wheelRRef} brakeGlow={glowRef} />
          </g>
        </svg>

        {/* the driver's hands: watch for opposite lock in oversteer */}
        <div className="pointer-events-none absolute right-3 bottom-3 flex flex-col items-center gap-1 rounded-xl border border-line bg-bg/70 px-3 py-2 backdrop-blur">
          <svg viewBox="-24 -16 48 32" className="w-16" aria-hidden>
            <g ref={steeringRef}>
              <path d="M-21 -6 Q-22 -13 -14 -13 H14 Q22 -13 21 -6 L19 8 Q18 13 12 13 H-12 Q-18 13 -19 8 Z" fill="var(--surface-2)" stroke="var(--ink-2)" strokeWidth="1.5" />
              <rect x="-9" y="-7" width="18" height="10" rx="2" fill="var(--bg)" stroke="var(--ink-3)" strokeWidth="0.8" />
              <rect x="-1" y="-15" width="2" height="5" rx="1" fill="var(--signal)" />
            </g>
          </svg>
          <span className="label text-[10px]">Steering</span>
        </div>
      </div>

      <div className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
        {(
          [
            ["Front tyres", frontBarRef, frontTagRef],
            ["Rear tyres", rearBarRef, rearTagRef],
          ] as const
        ).map(([name, barRef, tagRef]) => (
          <div key={name} className="flex flex-col gap-1.5">
            <span className="flex items-baseline justify-between">
              <span className="label">{name}: grip used</span>
              <span ref={tagRef} className="label text-brake-ink" style={{ visibility: "hidden" }}>
                Sliding
              </span>
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2">
              <span ref={barRef} className="block h-full origin-left rounded-full" style={{ transform: "scaleX(0.35)", background: "var(--ink-2)" }} />
            </span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1 border-t border-line p-4">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${uid}-wing`} className="label">
            Front wing angle
          </label>
          <span className="label">{wing < 0.4 ? "Less front grip" : wing > 0.6 ? "More front grip" : "Balanced"}</span>
        </div>
        <input
          id={`${uid}-wing`}
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={wing}
          onChange={(e) => setWing(Number(e.target.value))}
          aria-valuetext={mode === "under" ? "Understeer" : mode === "over" ? "Oversteer" : "Balanced"}
          className="h-11 w-full cursor-pointer accent-[var(--ink)]"
        />
        <div className="flex justify-between">
          <span className="label">Understeer</span>
          <span className="label">Oversteer</span>
        </div>
      </div>
    </div>
  );
}
