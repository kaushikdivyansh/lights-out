"use client";

import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Markers, Phase, SimResult } from "@/lib/track/sim";
import { RichText } from "@/components/RichText";
import { convertSpeed, unitLabel, useSpeedUnit } from "@/components/units";
import { CAR_LENGTH, Car, CarGhost } from "./Car";
import { AeroLight, GAUGE_MAX_KMH, G_CIRCLE_MAX, GCircle, Pedals, SpeedGauge } from "./Telemetry";

export const PHASE_COLOR: Record<Phase, string> = {
  brake: "var(--brake)",
  balance: "var(--coast)",
  throttle: "var(--throttle)",
};

/** For text: darker in light mode so labels stay readable. */
const PHASE_TEXT: Record<Phase, string> = {
  brake: "var(--brake-ink)",
  balance: "var(--coast-ink)",
  throttle: "var(--throttle-ink)",
};

export const PHASE_LABEL: Record<Phase, string> = {
  brake: "Braking",
  balance: "Cornering",
  throttle: "Throttle",
};

const GEAR_FROM_KMH = [0, 95, 135, 170, 205, 240, 275, 305];
const HOLD = 0.9; // seconds the car rests at the end before looping
const TRACE_MAX_KMH = 350;
const GHOST_EVERY = 0.2; // seconds between ghost cars
const ASPECT = 16 / 10;
const FOLLOW_SCALE = 1.25; // the car is drawn a quarter larger than life when following it
const G_TRAIL = 28;
// Metres of track across the frame when following: tight in slow corners, wider at speed.
const ZOOM = { card: [34, 64], hero: [44, 80] } as const;

type Mode = "follow" | "overview" | "ghosts";
const MODES: { key: Mode; label: string }[] = [
  { key: "follow", label: "Follow" },
  { key: "overview", label: "Overview" },
  { key: "ghosts", label: "Ghosts" },
];

export type Step = { key: keyof Markers; title: string; body: string };

type Props = {
  data: SimResult;
  variant?: "card" | "anatomy" | "hero";
  steps?: Step[];
  label: string;
};

type Samples = SimResult["samples"];
type CarState = ReturnType<typeof stateAt>;
type Camera = { x: number; y: number; w: number; scale: number };

export function CornerSim({ data, variant = "card", steps, label }: Props) {
  const { samples, viewBox, markers, duration } = data;
  const [vx, vy, vw, vh] = viewBox;
  const n = samples.t.length;
  const sMax = samples.s[n - 1];
  const hero = variant === "hero";
  const uid = `cs${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const reduced = useReducedMotion();
  const unit = useSpeedUnit();
  // null until the viewer presses play/pause; until then, follow their motion preference.
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !reduced;
  const [inView, setInView] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [mode, setMode] = useState<Mode>(variant === "anatomy" ? "overview" : "follow");

  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const carRef = useRef<SVGGElement>(null);
  const wheelLRef = useRef<SVGGElement>(null);
  const wheelRRef = useRef<SVGGElement>(null);
  const glowRef = useRef<SVGGElement>(null);
  const planRef = useRef<SVGGElement>(null);
  const lineRef = useRef<SVGGElement>(null);
  const runRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGGElement | null)[]>([]);
  const ghostGroupRef = useRef<SVGGElement>(null);
  const ghostRefs = useRef<(SVGGElement | null)[]>([]);
  const miniDotRef = useRef<SVGCircleElement>(null);
  const miniViewRef = useRef<SVGRectElement>(null);
  const arcRef = useRef<SVGPathElement>(null);
  const speedRef = useRef<SVGTextElement>(null);
  const gearRef = useRef<SVGTextElement>(null);
  const throttleRef = useRef<HTMLSpanElement>(null);
  const brakeRef = useRef<HTMLSpanElement>(null);
  const gDotRef = useRef<SVGCircleElement>(null);
  const gTrailRef = useRef<SVGPolylineElement>(null);
  const phaseRef = useRef<HTMLSpanElement>(null);
  const aeroLightRef = useRef<HTMLSpanElement>(null);
  const traceDotRef = useRef<HTMLSpanElement>(null);

  const timeRef = useRef(0);
  const placedRef = useRef(false);
  const modeRef = useRef(mode);
  const unitRef = useRef(unit);
  const runningRef = useRef(false);
  const ghostCountRef = useRef(-1);
  const gTrail = useRef<string[]>([]);
  const aeroRef = useRef(0); // wing position, eased: 0 = Corner Mode, 1 = Straight Mode

  // Short corners are slowed down so the eye can follow them. The label says so.
  const rate = variant === "anatomy" ? 0.5 : hero ? 0.8 : clamp(duration / 6, 0.45, 1);
  const overviewScale = (vw * 0.06) / CAR_LENGTH;

  const cameraFor = useCallback(
    (m: Mode, st: CarState): Camera => {
      if (m !== "follow") return { x: vx + vw / 2, y: vy + vh / 2, w: vw, scale: overviewScale };
      const [min, max] = ZOOM[hero ? "hero" : "card"];
      const w = min + (max - min) * clamp((st.kmh - 60) / 260, 0, 1);
      const ahead = w * 0.16;
      return { x: st.x + Math.cos(st.heading) * ahead, y: st.y + Math.sin(st.heading) * ahead, w, scale: FOLLOW_SCALE };
    },
    [hero, overviewScale, vh, vw, vx, vy],
  );

  // First frame, rendered on the server too. Afterwards the loop owns these attributes.
  const [initial] = useState(() => {
    const st = stateAt(samples, 0);
    const cam = cameraFor(mode, st);
    return { cam, viewBox: viewBoxOf(cam), car: carTransform(st, cam.scale) };
  });
  const camRef = useRef<Camera>({ ...initial.cam });

  const ghosts = useMemo(() => {
    const out: { t: number; transform: string }[] = [];
    for (let t = 0; t <= duration; t += GHOST_EVERY) {
      const st = stateAt(samples, t);
      out.push({ t, transform: `translate(${st.x} ${st.y}) rotate(${deg(st.heading)}) scale(${overviewScale})` });
    }
    return out;
  }, [samples, duration, overviewScale]);

  const draw = useCallback(
    (time: number, dt: number, snap: boolean) => {
      const st = stateAt(samples, Math.min(time, duration));
      const m = modeRef.current;

      // Camera: ease towards the target so zooms and mode switches glide.
      const target = cameraFor(m, st);
      const cam = camRef.current;
      const still = snap || reduced;
      const kPos = still ? 1 : 1 - Math.exp(-dt * 6);
      const kZoom = still ? 1 : 1 - Math.exp(-dt * 3);
      cam.x += (target.x - cam.x) * kPos;
      cam.y += (target.y - cam.y) * kPos;
      cam.w += (target.w - cam.w) * kZoom;
      cam.scale += (target.scale - cam.scale) * kZoom;
      svgRef.current?.setAttribute("viewBox", viewBoxOf(cam));

      // Car.
      const opacity = reduced ? 1 : time > duration ? 1 - (time - duration) / 0.4 : Math.min(1, time / 0.2 + 0.001);
      const car = carRef.current;
      if (car) {
        car.setAttribute("transform", carTransform(st, cam.scale));
        car.style.opacity = String(clamp(opacity, 0, 1));
      }
      const steer = `rotate(${deg(st.steer)})`;
      wheelLRef.current?.setAttribute("transform", steer);
      wheelRRef.current?.setAttribute("transform", steer);
      glowRef.current?.setAttribute("opacity", String(st.brake ** 0.7));
      // The flaps take a few tenths of a second to swing between modes.
      const aeroTarget = samples.aero[st.idx];
      aeroRef.current = still ? aeroTarget : aeroRef.current + (aeroTarget - aeroRef.current) * (1 - Math.exp(-dt * 12));
      car?.style.setProperty("--aero", aeroRef.current.toFixed(3));
      aeroLightRef.current?.setAttribute("data-mode", aeroTarget ? "straight" : "corner");

      // Line widths stay constant on screen while the camera zooms.
      lineRef.current?.setAttribute("stroke-width", String(cam.w * 0.0075));
      const plan = planRef.current;
      if (plan) {
        plan.setAttribute("stroke-width", String(cam.w * 0.004));
        plan.setAttribute("stroke-dasharray", `${cam.w * 0.012} ${cam.w * 0.012}`);
      }
      // The coloured line draws itself behind the car.
      data.phaseRuns.forEach((run, i) => {
        const el = runRefs.current[i];
        if (!el) return;
        const span = samples.s[run.to] - samples.s[run.from];
        const frac = time > duration ? 1 : clamp((st.s - samples.s[run.from]) / (span || 1), 0, 1);
        el.style.strokeDashoffset = String(1 - frac);
      });
      markerRefs.current.forEach((el) => el?.setAttribute("transform", `scale(${cam.w * 0.014})`));

      // Ghost cars: one every 0.2 s. Bunched up = slow, spread out = fast.
      const group = ghostGroupRef.current;
      if (group) {
        const show = m === "ghosts";
        group.setAttribute("visibility", show ? "visible" : "hidden");
        const next = ghosts.findIndex((g) => g.t > time);
        const visible = !show ? 0 : next < 0 ? ghosts.length : next;
        if (visible !== ghostCountRef.current) {
          ghostRefs.current.forEach((el, i) => el?.setAttribute("visibility", i < visible ? "visible" : "hidden"));
          ghostCountRef.current = visible;
        }
      }

      // Minimap: car position and the camera's window.
      miniDotRef.current?.setAttribute("transform", `translate(${st.x} ${st.y})`);
      const view = miniViewRef.current;
      if (view) {
        const h = cam.w / ASPECT;
        view.setAttribute("x", String(cam.x - cam.w / 2));
        view.setAttribute("y", String(cam.y - h / 2));
        view.setAttribute("width", String(cam.w));
        view.setAttribute("height", String(h));
      }

      // Telemetry.
      const color = PHASE_COLOR[st.phase];
      if (speedRef.current) speedRef.current.textContent = String(Math.round(convertSpeed(st.kmh, unitRef.current)));
      if (gearRef.current) gearRef.current.textContent = String(GEAR_FROM_KMH.filter((g) => st.kmh >= g).length);
      if (arcRef.current) {
        arcRef.current.style.strokeDashoffset = String(1 - clamp(st.kmh / GAUGE_MAX_KMH, 0, 1));
        arcRef.current.style.stroke = color;
      }
      if (throttleRef.current) throttleRef.current.style.transform = `scaleY(${st.throttle})`;
      if (brakeRef.current) brakeRef.current.style.transform = `scaleY(${st.brake})`;
      const gx = clamp(st.latG / G_CIRCLE_MAX, -1, 1);
      const gy = clamp(-st.longG / G_CIRCLE_MAX, -1, 1);
      gDotRef.current?.setAttribute("transform", `translate(${gx} ${gy})`);
      if (snap) gTrail.current = [];
      gTrail.current.push(`${gx.toFixed(3)},${gy.toFixed(3)}`);
      if (gTrail.current.length > G_TRAIL) gTrail.current.shift();
      gTrailRef.current?.setAttribute("points", gTrail.current.join(" "));
      if (phaseRef.current) {
        phaseRef.current.textContent = PHASE_LABEL[st.phase];
        phaseRef.current.style.color = PHASE_TEXT[st.phase];
      }
      // The wrapper fills the trace, so translate percentages are fractions of the trace.
      const dot = traceDotRef.current;
      if (dot) {
        dot.style.transform = `translate(${(st.s / sMax) * 100}%, ${100 - (st.kmh / TRACE_MAX_KMH) * 100}%)`;
        dot.style.setProperty("--dot", color);
      }

      if (steps) {
        let active = -1;
        steps.forEach((step, i) => {
          if (st.idx >= markers[step.key]) active = i;
        });
        setActiveStep((prev) => (prev === active ? prev : active));
      }
    },
    [cameraFor, data.phaseRuns, duration, ghosts, markers, reduced, samples, sMax, steps],
  );

  // Only animate while on screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    // With reduced motion, rest the car on the apex rather than at the start.
    if (reduced && !placedRef.current) timeRef.current = samples.t[markers.apex];
    placedRef.current = true;
    draw(timeRef.current, 0, true);
    runningRef.current = playing && inView;
    if (!runningRef.current) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      timeRef.current += dt * rate;
      const wrapped = timeRef.current > duration + HOLD;
      if (wrapped) timeRef.current = 0;
      draw(timeRef.current, dt, wrapped);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      runningRef.current = false;
      cancelAnimationFrame(raf);
    };
  }, [playing, inView, draw, rate, duration, reduced, samples.t, markers.apex]);

  // A new unit shows on the next frame; when paused, redraw now.
  useEffect(() => {
    unitRef.current = unit;
    if (!runningRef.current) draw(timeRef.current, 0, false);
  }, [unit, draw]);

  // Switching camera glides while playing; when paused, jump straight there.
  useEffect(() => {
    modeRef.current = mode;
    ghostCountRef.current = -1;
    if (!runningRef.current) draw(timeRef.current, 0, true);
  }, [mode, draw]);

  const seek = (key: keyof Markers) => {
    timeRef.current = Math.max(0, samples.t[markers[key]] - 0.15);
    draw(timeRef.current, 0, true);
  };

  const figure = (
    <svg
      ref={svgRef}
      viewBox={initial.viewBox}
      // The hero frame changes shape with the screen; slicing keeps the 16:10 camera filling it.
      preserveAspectRatio={hero ? "xMidYMid slice" : undefined}
      className={`block select-none ${hero ? "size-full" : "aspect-[16/10] h-auto w-full"}`}
      role="img"
      aria-label={label}
    >
      <defs>
        <pattern id={`${uid}-stripes`} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="8" height="16" fill="var(--grass-stripe)" />
        </pattern>
        <pattern id={`${uid}-grain`} width="5" height="5" patternUnits="userSpaceOnUse">
          {GRAIN.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.dark ? "black" : "white"} opacity={d.o} />
          ))}
        </pattern>
        <pattern id={`${uid}-gravel`} width="3" height="3" patternUnits="userSpaceOnUse">
          {GRAVEL.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r * 1.6} fill={d.dark ? "black" : "oklch(0.8 0.04 80)"} opacity={d.o * 2.5} />
          ))}
        </pattern>
      </defs>

      {/* grass with mowing stripes */}
      <rect x={vx - 600} y={vy - 600} width={vw + 1200} height={vh + 1200} fill="var(--grass)" />
      <rect x={vx - 600} y={vy - 600} width={vw + 1200} height={vh + 1200} fill={`url(#${uid}-stripes)`} />

      {data.gravel.map((d, i) => (
        <g key={i}>
          <path d={d} fill="var(--gravel)" />
          <path d={d} fill={`url(#${uid}-gravel)`} />
        </g>
      ))}

      {/* white edge lines, asphalt, grain and the darker rubbered-in racing line */}
      <path d={data.centerPath} fill="none" stroke="oklch(0.92 0 0 / 0.8)" strokeWidth={data.halfWidth * 2 + 0.6} strokeLinejoin="round" />
      <path d={data.centerPath} fill="none" stroke="var(--asphalt)" strokeWidth={data.halfWidth * 2} strokeLinejoin="round" />
      <path d={data.centerPath} fill="none" stroke={`url(#${uid}-grain)`} strokeWidth={data.halfWidth * 2} strokeLinejoin="round" />
      <path d={data.linePath} fill="none" stroke="black" strokeOpacity={0.22} strokeWidth={2.2} strokeLinecap="round" />

      <path d={data.kerbs.white} fill="var(--kerb-white)" />
      <path d={data.kerbs.red} fill="var(--kerb-red)" />

      {data.boards.map((b) => (
        <g key={b.label + b.x} transform={`translate(${b.x} ${b.y})`}>
          <rect x="-1.25" y="-0.8" width="2.5" height="1.6" rx="0.2" fill="var(--kerb-white)" stroke="black" strokeOpacity={0.4} strokeWidth="0.1" />
          <text textAnchor="middle" dominantBaseline="central" fontSize="0.95" fontWeight={700} fill="#111" style={{ fontFamily: "var(--font-geist-mono)" }}>
            {b.label}
          </text>
        </g>
      ))}

      {/* the planned line, faint, then the driven line drawing itself in phase colours */}
      <g ref={planRef} fill="none" stroke="oklch(1 0 0 / 0.3)" strokeLinecap="round" strokeWidth={initial.cam.w * 0.004}>
        <path d={data.linePath} />
      </g>
      <g ref={lineRef} fill="none" strokeLinecap="round" strokeWidth={initial.cam.w * 0.0075}>
        {data.phaseRuns.map((run, i) => (
          <path
            key={i}
            ref={(el) => {
              runRefs.current[i] = el;
            }}
            d={run.d}
            stroke={PHASE_COLOR[run.phase]}
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1}
          />
        ))}
      </g>

      <g ref={ghostGroupRef} visibility="hidden" fill="var(--ink)" opacity={0.28}>
        {ghosts.map((g, i) => (
          <g
            key={i}
            ref={(el) => {
              ghostRefs.current[i] = el;
            }}
            transform={g.transform}
            visibility="hidden"
          >
            <CarGhost />
          </g>
        ))}
      </g>

      {steps?.map((step, i) => {
        const on = i === activeStep;
        const at = markers[step.key];
        return (
          <g key={step.key} transform={`translate(${samples.x[at]} ${samples.y[at]})`}>
            <g
              ref={(el) => {
                markerRefs.current[i] = el;
              }}
              transform={`scale(${initial.cam.w * 0.014})`}
            >
              <circle r={1} fill={on ? "var(--ink)" : "var(--bg)"} stroke="var(--ink)" strokeWidth={0.18} style={{ transition: "fill 200ms" }} />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={1.15}
                fontWeight={600}
                fill={on ? "var(--bg)" : "var(--ink)"}
                style={{ fontFamily: "var(--font-geist-mono)", transition: "fill 200ms" }}
              >
                {i + 1}
              </text>
            </g>
          </g>
        );
      })}

      <g ref={carRef} transform={initial.car}>
        <Car uid={uid} leftWheel={wheelLRef} rightWheel={wheelRRef} brakeGlow={glowRef} />
      </g>
    </svg>
  );

  const minimap = mode === "follow" && (
    <div className="pointer-events-none absolute top-3 left-3 w-[26%] max-w-40 overflow-hidden rounded-lg border border-line-strong bg-bg/70 backdrop-blur">
      <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} className="block h-auto w-full" aria-hidden>
        <path d={data.centerPath} fill="none" stroke="var(--asphalt-edge)" strokeWidth={data.halfWidth * 2} strokeLinejoin="round" />
        <path d={data.linePath} fill="none" stroke="oklch(1 0 0 / 0.4)" strokeWidth={vw * 0.007} />
        <rect ref={miniViewRef} fill="oklch(1 0 0 / 0.06)" stroke="var(--ink)" strokeWidth="1" vectorEffect="non-scaling-stroke" rx={vw * 0.01} />
        <circle ref={miniDotRef} r={vw * 0.022} fill="var(--signal)" />
      </svg>
    </div>
  );

  const controls = (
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
  );

  if (hero) {
    return (
      <div ref={rootRef} className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line sm:aspect-[21/9]">
        {figure}
        {minimap}
        <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-2xl border border-line bg-bg/70 py-1.5 pr-3 pl-1.5 backdrop-blur">
          <SpeedGauge arcRef={arcRef} speedRef={speedRef} gearRef={gearRef} unit={unitLabel(unit)} className="w-20" />
          <span className="hidden sm:block">
            <AeroLight lightRef={aeroLightRef} />
          </span>
          {controls}
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={variant === "anatomy" ? "grid gap-6 lg:grid-cols-12 lg:gap-8" : ""}>
      <div className={`self-start overflow-hidden rounded-2xl border border-line bg-surface ${variant === "anatomy" ? "lg:col-span-8" : ""}`}>
        <div className="relative">
          {figure}
          {minimap}
          <div role="group" aria-label="Camera" className="absolute top-3 right-3 flex rounded-full border border-line-strong bg-bg/70 p-0.5 backdrop-blur">
            {MODES.map((m) => {
              const on = mode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setMode(m.key)}
                  className={`relative rounded-full px-2.5 py-1 text-xs font-medium transition-colors duration-150 before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-[''] ${
                    on ? "bg-ink text-bg" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-line px-3 py-3 sm:gap-6 sm:px-4">
          <SpeedGauge arcRef={arcRef} speedRef={speedRef} gearRef={gearRef} unit={unitLabel(unit)} className="w-24 sm:w-28" />
          <Pedals throttleRef={throttleRef} brakeRef={brakeRef} />
          <GCircle dotRef={gDotRef} trailRef={gTrailRef} />
          <div className="ml-auto flex min-w-0 flex-col items-end justify-between gap-3 self-stretch py-1">
            <span ref={phaseRef} className="label" style={{ color: PHASE_TEXT.throttle }}>
              Throttle
            </span>
            <AeroLight lightRef={aeroLightRef} />
            <span className="flex items-center gap-2">
              <span className="label whitespace-nowrap">{rate < 0.99 ? `${rate.toFixed(1)}×` : "1×"}</span>
              {controls}
            </span>
          </div>
        </div>

        <div className="border-t border-line px-4 pt-3 pb-4">
          <span className="label">Speed through the corner</span>
          <div className="relative mt-2 h-14">
            <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
              <line x1="0" x2="1000" y1="100" y2="100" stroke="var(--line)" vectorEffect="non-scaling-stroke" />
              {data.phaseRuns.map((run, i) => (
                <polyline
                  key={i}
                  fill="none"
                  stroke={PHASE_COLOR[run.phase]}
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                  points={samples.s
                    .slice(run.from, run.to + 1)
                    .map((s, j) => `${(s / sMax) * 1000},${100 - (samples.kmh[run.from + j] / TRACE_MAX_KMH) * 100}`)
                    .join(" ")}
                />
              ))}
            </svg>
            <span ref={traceDotRef} aria-hidden className="pointer-events-none absolute inset-0" style={{ "--dot": PHASE_COLOR.throttle } as React.CSSProperties}>
              <span className="absolute top-0 left-0 size-2 -translate-1/2 rounded-full bg-(--dot) ring-2 ring-surface" />
            </span>
          </div>
        </div>
      </div>

      {steps && (
        <ol className="flex flex-col gap-2 lg:col-span-4">
          {steps.map((step, i) => {
            const on = i === activeStep;
            return (
              <li key={step.key}>
                <button
                  type="button"
                  onClick={() => seek(step.key)}
                  aria-current={on ? "step" : undefined}
                  className={`w-full rounded-xl border px-4 py-3.5 text-left transition-colors duration-200 ${
                    on ? "border-line-strong bg-surface-2" : "border-transparent hover:bg-surface"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={`grid size-6 shrink-0 place-items-center rounded-full border font-mono text-[11px] font-semibold transition-colors duration-200 ${
                        on ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className={`font-medium transition-colors ${on ? "text-ink" : "text-ink-2"}`}>{step.title}</span>
                  </span>
                  <span className={`mt-1.5 block pl-9 text-sm leading-relaxed text-pretty ${on ? "text-ink-2" : "text-ink-3"}`}>
                    <RichText text={step.body} plain />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** The car's interpolated state at time t. */
export function stateAt(sm: Samples, t: number) {
  const n = sm.t.length;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sm.t[mid] <= t) lo = mid;
    else hi = mid;
  }
  const span = sm.t[hi] - sm.t[lo];
  const f = span > 0 ? clamp((t - sm.t[lo]) / span, 0, 1) : 0;
  const lerp = (arr: number[]) => arr[lo] + (arr[hi] - arr[lo]) * f;
  let dh = sm.heading[hi] - sm.heading[lo];
  if (dh > Math.PI) dh -= 2 * Math.PI;
  if (dh < -Math.PI) dh += 2 * Math.PI;
  const idx = f < 0.5 ? lo : hi;
  return {
    idx,
    x: lerp(sm.x),
    y: lerp(sm.y),
    heading: sm.heading[lo] + dh * f,
    s: lerp(sm.s),
    kmh: lerp(sm.kmh),
    latG: lerp(sm.latG),
    longG: lerp(sm.longG),
    throttle: lerp(sm.throttle),
    brake: lerp(sm.brake),
    steer: lerp(sm.steer),
    phase: sm.phase[idx],
  };
}

function viewBoxOf(cam: Camera) {
  const h = cam.w / ASPECT;
  return `${cam.x - cam.w / 2} ${cam.y - h / 2} ${cam.w} ${h}`;
}

function carTransform(st: CarState, scale: number) {
  return `translate(${st.x} ${st.y}) rotate(${deg(st.heading)}) scale(${scale})`;
}

/** Deterministic specks for textures, so the server and client render the same thing. */
function specks(count: number, size: number, seed: number) {
  let a = seed;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: count }, () => ({
    x: +(rand() * size).toFixed(2),
    y: +(rand() * size).toFixed(2),
    r: +(0.03 + rand() * 0.06).toFixed(3),
    o: +(0.04 + rand() * 0.08).toFixed(3),
    dark: rand() > 0.55,
  }));
}

const GRAIN = specks(46, 5, 7);
const GRAVEL = specks(36, 3, 11);

function deg(rad: number) {
  return (rad * 180) / Math.PI;
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
