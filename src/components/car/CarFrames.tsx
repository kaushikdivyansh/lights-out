"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { currentTheme, onThemeChange } from "@/components/theme";
import { CLIP_FRAMES, FRAMES_PER_STEP, carSteps } from "@/lib/car-parts";
import { CarLabels } from "./CarLabels";

/*
  Plays the car's pre-rendered frames (blender/render_frames.py) on a canvas.
  The parent says which frame it wants with frame(); this draws it if it has
  loaded, or the nearest frame that has. Frames load in the background, the
  ten step poses first, then outwards from wherever the reader is.

  Each frame is opaque, rendered over the page background of one theme, so only
  the current theme's set is fetched. Phones get the 640 px set, wider stages
  the 1200 px one.
*/

export const TOTAL_FRAMES = (carSteps.length - 1) * FRAMES_PER_STEP + 1;
const CONCURRENCY = 6;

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
const url = (theme: Theme, size: Size, name: string) => `/car/frames/${theme}/${size}/${name}.webp`;

/** Load order: the step poses, then the wing clips, then everything else. */
function loadOrder() {
  const poses = carSteps.map((_, i) => frameName(i * FRAMES_PER_STEP));
  const clips = carSteps.flatMap((s) => (s.aeroToggle ? Array.from({ length: CLIP_FRAMES }, (_, k) => `${s.id}-${k}`) : []));
  const rest = Array.from({ length: TOTAL_FRAMES }, (_, i) => frameName(i)).filter((n) => !poses.includes(n));
  return [...poses, ...clips, ...rest];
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
    want: { name: frameName(0), index: 0, fallback: frameName(0) },
    images: new Map<string, HTMLImageElement>(),
    requested: new Set<string>(),
    queue: [] as string[],
    inflight: 0,
    drawn: "",
  }).current;

  const key = (name: string) => `${s.theme}/${s.size}/${name}`;
  const loaded = (name: string) => s.images.has(key(name));

  function paint() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let name = s.want.name;
    if (!loaded(name)) {
      if (name.startsWith("f")) {
        // nearest loaded frame of the scroll sequence
        name = "";
        for (let d = 1; d < TOTAL_FRAMES && !name; d++) {
          for (const i of [s.want.index - d, s.want.index + d]) {
            if (i >= 0 && i < TOTAL_FRAMES && loaded(frameName(i))) name = frameName(i);
          }
        }
      } else {
        name = loaded(s.want.fallback) ? s.want.fallback : "";
      }
    }
    if (!name || key(name) === s.drawn) return;
    const img = s.images.get(key(name))!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    s.drawn = key(name);
    setReady(true);
  }

  function pump() {
    while (s.inflight < CONCURRENCY) {
      // whatever the reader is looking at comes first
      let next = !loaded(s.want.name) && !s.requested.has(key(s.want.name)) ? s.want.name : undefined;
      if (!next) {
        s.queue = s.queue.filter((n) => !s.requested.has(key(n)));
        next = s.queue.shift();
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
      img.onload = () => {
        s.images.set(k, img);
        paint();
        settle();
      };
      // A frame that fails stays marked as requested, so it is not fetched again
      // in a loop; painting falls back to the nearest frame that did load.
      img.onerror = settle;
      img.src = url(s.theme, s.size, next);
    }
  }

  function restart() {
    // let go of another theme's or size's frames: each decoded 1200 px frame is several MB
    const prefix = key("");
    for (const k of s.images.keys()) if (!k.startsWith(prefix)) s.images.delete(k);
    s.queue = loadOrder();
    s.drawn = "";
    pump();
    paint();
  }

  useImperativeHandle(ref, () => ({
    labels(stepId) {
      setLabelStep(stepId);
    },
    frame(index) {
      const i = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(index)));
      s.want = { name: frameName(i), index: i, fallback: frameName(i) };
      pump();
      paint();
    },
    clip(stepId, index) {
      const step = carSteps.findIndex((c) => c.id === stepId);
      const pose = frameName(step * FRAMES_PER_STEP);
      // the 3D stage takes any point along the clip; the frames have only these
      const k = Math.max(0, Math.min(CLIP_FRAMES - 1, Math.round(index)));
      s.want = { name: `${stepId}-${k}`, index: step * FRAMES_PER_STEP, fallback: pose };
      // fetch the rest of this clip ahead of the remaining scroll frames
      s.queue.unshift(...Array.from({ length: CLIP_FRAMES }, (_, k) => `${stepId}-${k}`));
      pump();
      paint();
    },
  }));

  useEffect(() => {
    const box = boxRef.current!;
    const canvas = canvasRef.current!;
    s.theme = currentTheme();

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
            sizes="(min-width: 1024px) 60vw, 100vw"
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
