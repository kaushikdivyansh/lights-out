"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { currentTheme, onThemeChange } from "@/components/theme";
import { CLIP_FRAMES, FRAMES_PER_STEP, carSteps } from "@/lib/car-parts";
import { SPLIT_SIZES } from "@/lib/media";
import { CarLabels } from "./CarLabels";

/*
  Plays the car's pre-rendered frames (blender/render_frames.py) on a canvas.
  The parent says where in the sequence it is with frame(), any point between
  two frames included; this draws that point as the two frames either side,
  blended by how far between them it is, so the car moves in a dissolve rather
  than in jumps. It also eases towards a new point over a tenth of a second
  (not with reduced motion), so one notch of a scroll wheel plays through the
  frames in between instead of skipping them. If a frame hasn't loaded, the
  nearest one that has stands in. Frames load by need (see candidates()), and
  each is decoded before it counts as loaded, so drawing it never stalls a
  scroll.

  Each frame is opaque, rendered over the page background of one theme, so only
  the current theme's set is fetched. Phones get the 640 px set, wider stages
  the 1200 px one.
*/

export const TOTAL_FRAMES = (carSteps.length - 1) * FRAMES_PER_STEP + 1;
const CONCURRENCY = 6;
const EASE_S = 0.1; // time constant of the easing towards the scroll position
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

type Theme = "light" | "dark";
type Size = "sm" | "lg";

export type FramesHandle = {
  /** Show frame `index` of the scroll sequence. */
  frame: (index: number) => void;
  /** Show frame `index` of a step's wing clip (0 = Corner Mode). */
  clip: (stepId: string, index: number) => void;
  /** Name the parts of this step's pose, or null to hide the labels. */
  labels: (stepId: string | null) => void;
};

const frameName = (i: number) => `f${String(i).padStart(3, "0")}`;
const url = (theme: Theme, size: Size, name: string) => `/car/frames/${theme}/${size}/${name}.webp?v=${process.env.FRAMES_VERSION}`;
const clipFrames = (stepId: string) => Array.from({ length: CLIP_FRAMES }, (_, k) => `${stepId}-${k}`);

const POSES = carSteps.map((_, i) => frameName(i * FRAMES_PER_STEP));
/** Every third frame: enough to scroll through, with the blending. Step poses are among them. */
const coarse = (i: number) => i % 3 === 0;

/** The frames of the stretch from step `g`'s pose to the next, every third one first; with `thin`, only those. */
function stretch(g: number, thin: boolean) {
  const all = Array.from({ length: FRAMES_PER_STEP + 1 }, (_, k) => g * FRAMES_PER_STEP + k);
  return [...all.filter(coarse), ...(thin ? [] : all.filter((i) => !coarse(i)))].map(frameName);
}

/** A data-saving or slow connection, where only every third frame is fetched. Not every browser says. */
function slowConnection() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || /2g|3g/.test(c.effectiveType ?? ""));
}

export function CarFrames({ ref }: { ref: React.Ref<FramesHandle> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [labelStep, setLabelStep] = useState<string | null>(null);
  const [side, setSide] = useState(0);
  // Everything the loader and painter share lives in one mutable object, so a
  // scroll update never re-renders React.
  const s = useRef({
    theme: "light" as Theme,
    size: "lg" as Size,
    // where the parent wants to be: a point in the scroll sequence, or in a wing clip
    want: { clip: null as string | null, index: 0 },
    shown: -1, // the point of the scroll sequence on screen, easing towards want.index; -1 before the first
    start: -1, // the first point asked for; the reader has scrolled once the parent asks for another
    scrolled: false,
    thin: false, // only every third frame (slowConnection)
    raf: 0,
    last: 0,
    images: new Map<string, HTMLImageElement>(),
    requested: new Set<string>(),
    inflight: 0,
    drawn: "",
  }).current;

  const key = (name: string) => `${s.theme}/${s.size}/${name}`;
  const loaded = (name: string) => s.images.has(key(name));

  /** The nearest loaded frame of the scroll sequence to `index`, or "". */
  function nearest(index: number) {
    const i = Math.round(index);
    for (let d = 0; d < TOTAL_FRAMES; d++) {
      for (const j of d ? [i - d, i + d] : [i]) {
        if (j >= 0 && j < TOTAL_FRAMES && loaded(frameName(j))) return frameName(j);
      }
    }
    return "";
  }

  /** The two frames either side of the point on screen, and how far towards the second it is. */
  function pair(): [string, string, number] {
    if (s.want.clip) {
      const step = carSteps.findIndex((c) => c.id === s.want.clip);
      const pose = frameName(step * FRAMES_PER_STEP);
      const k = Math.max(0, Math.min(CLIP_FRAMES - 1, s.want.index));
      const a = `${s.want.clip}-${Math.floor(k)}`;
      const b = `${s.want.clip}-${Math.ceil(k)}`;
      if (loaded(a) && loaded(b)) return [a, b, k - Math.floor(k)];
      const either = loaded(a) ? a : loaded(b) ? b : loaded(pose) ? pose : "";
      return [either, either, 0];
    }
    const i = Math.max(0, Math.min(TOTAL_FRAMES - 1, s.shown));
    const a = frameName(Math.floor(i));
    const b = frameName(Math.ceil(i));
    if (loaded(a) && loaded(b)) return [a, b, i - Math.floor(i)];
    const near = nearest(i);
    return [near, near, 0];
  }

  function paint() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const [a, b, t] = pair();
    if (!a) return;
    // within a 64th of a frame is the frame itself: no need to redraw for that
    const mix = Math.round(t * 64) / 64;
    const drawn = `${key(a)}|${key(b)}|${mix}`;
    if (drawn === s.drawn) return;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = 1;
    ctx.drawImage(s.images.get(key(mix < 1 ? a : b))!, 0, 0, canvas.width, canvas.height);
    if (mix > 0 && mix < 1) {
      ctx.globalAlpha = mix;
      ctx.drawImage(s.images.get(key(b))!, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    }
    s.drawn = drawn;
    setReady(true);
  }

  /** Ease the point on screen towards the one wanted, a frame of animation at a time. */
  function glide(now: number) {
    s.raf = 0;
    const dt = Math.min(0.1, (now - s.last) / 1000);
    s.last = now;
    const gap = s.want.index - s.shown;
    s.shown = Math.abs(gap) < 0.02 ? s.want.index : s.shown + gap * (1 - Math.exp(-dt / EASE_S));
    paint();
    if (s.shown !== s.want.index && !s.want.clip) s.raf = requestAnimationFrame(glide);
  }

  /** The frames the reader is about to need, ahead of the rest of the queue. */
  function wanted() {
    if (s.want.clip) return [Math.floor(s.want.index), Math.ceil(s.want.index)].map((k) => `${s.want.clip}-${k}`);
    const i = Math.max(0, Math.min(TOTAL_FRAMES - 1, s.want.index));
    return [frameName(Math.floor(i)), frameName(Math.ceil(i))];
  }

  /**
    What to fetch, most needed first: the frames on screen, the step poses, and every third frame
    of the stretch ahead, so the first scroll doesn't fall back to the next pose. A reader who
    never scrolls stops there. Once they scroll: the wing clips and frames of the steps around
    them, then every third frame of the rest, onwards from where they are. The frames between
    those are only fetched around the reader, and not at all on a slow connection. With reduced
    motion the car only ever holds a pose or plays a clip, so nothing else is fetched.
  */
  function* candidates() {
    yield* wanted();
    yield* POSES;
    const still = matchMedia(REDUCED_MOTION).matches;
    const step = s.want.clip ? carSteps.findIndex((c) => c.id === s.want.clip) : Math.floor(s.want.index / FRAMES_PER_STEP);
    if (!still && step < carSteps.length - 1) yield* stretch(step, true);
    if (!s.scrolled) return;
    const near = [step, step + 1, step - 1];
    for (const i of near) if (carSteps[i]?.aeroToggle) yield* clipFrames(carSteps[i].id);
    if (still) return;
    for (const g of near) if (g >= 0 && g < carSteps.length - 1) yield* stretch(g, s.thin);
    if (s.thin) return;
    const here = step * FRAMES_PER_STEP;
    for (let i = 0; i < TOTAL_FRAMES; i += 3) yield frameName((here + i) % (TOTAL_FRAMES - 1));
  }

  function pump() {
    while (s.inflight < CONCURRENCY) {
      let next: string | undefined;
      for (const n of candidates()) {
        if (!loaded(n) && !s.requested.has(key(n))) {
          next = n;
          break;
        }
      }
      if (!next) return;
      const k = key(next);
      s.requested.add(k);
      s.inflight++;
      const img = new Image();
      const settle = () => {
        s.inflight--;
        pump();
      };
      img.src = url(s.theme, s.size, next);
      // decoded off the main thread before it counts as loaded, so the first draw of it is quick.
      // A frame that fails stays marked as requested, so it is not fetched again in a loop;
      // painting falls back to the nearest frame that did load.
      img
        .decode()
        .then(() => {
          s.images.set(k, img);
          paint();
        })
        .catch(() => {})
        .finally(settle);
    }
  }

  function restart() {
    // let go of another theme's or size's frames: each decoded 1200 px frame is several MB
    const prefix = key("");
    for (const k of s.images.keys()) if (!k.startsWith(prefix)) s.images.delete(k);
    s.drawn = "";
    pump();
    paint();
  }

  useImperativeHandle(ref, () => ({
    labels(stepId) {
      setLabelStep(stepId);
    },
    frame(index) {
      const i = Math.max(0, Math.min(TOTAL_FRAMES - 1, index));
      const wasClip = s.want.clip;
      s.want = { clip: null, index: i };
      if (s.start < 0) s.start = i;
      else if (i !== s.start) s.scrolled = true;
      pump();
      // the first frame, the way back from a wing clip, and reduced motion go straight there
      if (s.shown < 0 || wasClip || matchMedia(REDUCED_MOTION).matches) {
        s.shown = i;
        paint();
        return;
      }
      if (!s.raf) {
        s.last = performance.now();
        s.raf = requestAnimationFrame(glide);
      }
    },
    clip(stepId, index) {
      // the wing clip is already animated by the parent, so no easing; just blend its frames
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      // the rest of this clip comes next (candidates())
      s.scrolled = true;
      s.want = { clip: stepId, index: Math.max(0, Math.min(CLIP_FRAMES - 1, index)) };
      pump();
      paint();
    },
  }));

  useEffect(() => {
    const box = boxRef.current!;
    const canvas = canvasRef.current!;
    s.theme = currentTheme();
    s.thin = slowConnection();

    // The frames are square: CSS fits the largest square in the stage, and the canvas draws it at device pixels.
    const fit = () => {
      const side = Math.floor(Math.min(box.clientWidth, box.clientHeight));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      setSide(side);
      canvas.width = canvas.height = Math.round(side * dpr);
      const size: Size = side * dpr > 760 ? "lg" : "sm";
      const changed = size !== s.size;
      s.size = size;
      s.drawn = "";
      if (changed) restart();
      else paint();
    };
    s.size = Math.min(box.clientWidth, box.clientHeight) * Math.min(window.devicePixelRatio || 1, 2) > 760 ? "lg" : "sm";
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    fit();
    restart();

    const off = onThemeChange(() => {
      const theme = currentTheme();
      if (theme === s.theme) return;
      s.theme = theme;
      setReady(false);
      restart();
    });
    return () => {
      ro.disconnect();
      off();
      cancelAnimationFrame(s.raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once; the loader state lives in `s`
  }, []);

  const poster = (theme: Theme) => `${url(theme, "sm", "f000")} 640w, ${url(theme, "lg", "f000")} 1200w`;

  return (
    <div ref={boxRef} className="absolute inset-0 grid place-items-center overflow-hidden [container-type:size]">
      {/* The first pose, shown until the canvas has a frame (and without JavaScript).
          Plain <img>: these are pre-sized WebPs that need no optimisation. */}
      {!ready &&
        (["light", "dark"] as const).map((theme) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={theme}
            src={url(theme, "lg", "f000")}
            srcSet={poster(theme)}
            sizes={SPLIT_SIZES}
            alt=""
            className={`${theme === "light" ? "when-light" : "when-dark"} absolute inset-0 size-full object-contain`}
          />
        ))}
      {/* sized in CSS, so it is full size before the script runs: a 300×150 canvas then growing was a layout shift */}
      <div className="relative size-[min(100cqw,100cqh)]">
        <canvas
          ref={canvasRef}
          aria-hidden
          // no fade: the poster and the first painted frame are the same picture
          className={`size-full ${ready ? "" : "invisible"}`}
          style={{
            // feather the edges so the ground shadow and parts cut off by the frame fade out
            maskImage: "linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(to bottom, transparent, #000 8%, #000 88%, transparent)",
            maskComposite: "intersect",
          }}
        />
        {ready && <CarLabels step={labelStep} side={side} />}
      </div>
    </div>
  );
}
