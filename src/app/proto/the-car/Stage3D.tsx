"use client";

import dynamic from "next/dynamic";
import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import { CarFrames, type FramesHandle } from "@/components/car/CarFrames";
import { CarLabels } from "@/components/car/CarLabels";
import { CLIP_FRAMES, FRAMES_PER_STEP, carSteps } from "@/lib/car-parts";
import type { ModelHandle } from "./CarModel3D";

const CarModel3D = dynamic(() => import("./CarModel3D"), { ssr: false });

/*
  PROTOTYPE. The 3D car behind the same handle as the frame player, so the scroll
  story drives either one. Until the model has loaded, the stage shows the current
  step's still frame. With reduced motion it is the frame player itself, which
  then holds each step's still pose.
*/

const still = (theme: "light" | "dark", i: number) => `/car/frames/${theme}/lg/f${String(i).padStart(3, "0")}.webp`;
const FEATHER = {
  maskImage: "linear-gradient(to right, transparent, #000 12%, #000 88%, transparent), linear-gradient(to bottom, transparent, #000 8%, #000 88%, transparent)",
  maskComposite: "intersect",
} as const;

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const mq = matchMedia(REDUCE);
  mq.addEventListener("change", change);
  return () => mq.removeEventListener("change", change);
};

export function Stage3D({ ref }: { ref: React.Ref<FramesHandle> }) {
  // the server can't know, so hydrate as the live stage (which shows a still until it's near) and switch after
  const reduced = useSyncExternalStore(subscribe, () => matchMedia(REDUCE).matches, () => false);
  if (reduced) return <CarFrames ref={ref} />;
  return <Live ref={ref} />;
}

function Live({ ref }: { ref: React.Ref<FramesHandle> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const model = useRef<ModelHandle>(null);
  const want = useRef({ index: 0, aero: 0 });
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false); // the model has faded in over the still
  const [pose, setPose] = useState(0);
  const [labelStep, setLabelStep] = useState<string | null>(null);
  const [side, setSide] = useState(0);

  const show = () => model.current?.pose(want.current.index, want.current.aero);

  useImperativeHandle(ref, () => ({
    frame(index) {
      want.current = { index, aero: 0 };
      // the still under a loading model: the nearest step's pose
      setPose(Math.round(index / FRAMES_PER_STEP) * FRAMES_PER_STEP);
      show();
    },
    clip(stepId, index) {
      const step = carSteps.findIndex((s) => s.id === stepId);
      want.current = { index: step * FRAMES_PER_STEP, aero: Math.max(0, Math.min(1, index / (CLIP_FRAMES - 1))) };
      show();
    },
    labels(stepId) {
      setLabelStep(stepId);
    },
  }));

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => setLive(true), 220);
    return () => clearTimeout(t);
  }, [ready]);

  useEffect(() => {
    const box = boxRef.current!;
    // fetch the model once the stage is within a screen of the viewport
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(box);
    const ro = new ResizeObserver(() => setSide(Math.floor(Math.min(box.clientWidth, box.clientHeight))));
    ro.observe(box);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={boxRef} className="absolute inset-0 grid place-items-center overflow-hidden [container-type:size]">
      <div className="relative size-[min(100cqw,100cqh)]">
        <div className="absolute inset-0" style={FEATHER}>
          {!live &&
            (["light", "dark"] as const).map((theme) => (
              // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP stills
              <img key={theme} src={still(theme, pose)} alt="" className={`${theme === "light" ? "when-light" : "when-dark"} absolute inset-0 size-full`} />
            ))}
          {near && (
            <div className={`absolute inset-0 transition-opacity duration-200 ease-out ${ready ? "opacity-100" : "opacity-0"}`}>
              <CarModel3D
                ref={model}
                onReady={() => {
                  show();
                  setReady(true);
                }}
              />
            </div>
          )}
        </div>
        {ready && <CarLabels step={labelStep} side={side} />}
      </div>
    </div>
  );
}
