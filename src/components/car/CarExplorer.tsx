"use client";

import { Menu } from "@base-ui/react/menu";
import { ChevronUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { MENU_ITEM, MENU_LABEL, MENU_POPUP, MENU_POSITIONER, menuDot } from "@/components/menu-styles";
import { RichText } from "@/components/RichText";
import { CLIP_FRAMES, FRAMES_PER_STEP, carSteps } from "@/lib/car-parts";
import { SPLIT_MEDIA } from "@/lib/media";
import { CarFrames, type FramesHandle } from "./CarFrames";
import { Segmented } from "@/components/Segmented";

/*
  Scrollytelling: the text steps scroll normally while the car stays pinned
  beside them (above them on a phone held upright). A step stays the active one
  until its text has scrolled out of view, so its part labels stay on the car for
  as long as it can be read. Then the next step takes over, and the car plays the
  frames into its pose over a short stretch of scrolling, so scrolling back and
  forth scrubs the car apart and together. Nothing is hijacked: scrolling is
  ordinary page scrolling.
*/

/**
  Where text goes out of view: under the site header beside the car, under the pinned car
  on an upright phone. Taken from where the stage pins, so it holds before it has pinned too.
*/
function viewTop(stage: HTMLElement | null) {
  if (!stage) return 0;
  const pinned = parseFloat(getComputedStyle(stage).top) || 0;
  return window.matchMedia(SPLIT_MEDIA).matches ? pinned : pinned + stage.offsetHeight;
}

/** How much scrolling (a share of the space the text shows in) the car takes to reach the next pose. */
const MOVE = 0.35;
/**
  The car must be there before its step is read, so where the steps sit close (a phone turned sideways)
  it takes no more scrolling than the space between them, less what keeps the step's top in view.
*/
const CLEAR = 24;
const CLIP_MS = 400;

export function CarExplorer() {
  const reduced = useReducedMotion() ?? false;
  const [active, setActive] = useState(0);
  const [straightMode, setStraightMode] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const textRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frames = useRef<FramesHandle>(null);
  // the frame the scroll position asks for, and whether that is a step's pose
  const scrollFrame = useRef({ index: 0, atPose: true });
  const clipValue = useRef(0);
  // a wing mode chosen on a step that is not active yet, applied once it is
  const [pendingMode, setPendingMode] = useState<{ step: number; straight: boolean } | null>(null);

  // Map the scroll position to the active step and a frame of the sequence.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = viewTop(stageRef.current);
      const bottoms = textRefs.current.map((el) => el?.getBoundingClientRect().bottom ?? Infinity);
      // a step is active once every step before it has left the view
      let step = 0;
      while (step < bottoms.length - 1 && bottoms[step] < top) step++;
      // how far the car has come from the last pose to this one
      let t = 1;
      if (step > 0 && !reduced) {
        const gap = (textRefs.current[step]?.getBoundingClientRect().top ?? Infinity) - bottoms[step - 1];
        const move = Math.max(1, Math.min((window.innerHeight - top) * MOVE, gap - CLEAR));
        t = Math.min(1, (top - bottoms[step - 1]) / move);
      }
      const index = (step === 0 ? 0 : step - 1 + t) * FRAMES_PER_STEP;
      const atPose = t === 1;
      scrollFrame.current = { index, atPose };
      setActive((a) => (a === step ? a : step));
      // a wing set to Straight Mode before the car got here (a jump that landed short) shows once it arrives
      if (atPose && carSteps[step].aeroToggle && clipValue.current > 0) {
        frames.current?.clip(carSteps[step].id, clipValue.current * (CLIP_FRAMES - 1));
      } else {
        frames.current?.frame(index);
      }
      // name the parts only while the step's pose holds; they'd trail behind a moving car
      frames.current?.labels(atPose ? carSteps[step].id : null);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);

  // A new step starts in Corner Mode, as the real car does under braking, unless
  // the reader picked a mode on it before it became active.
  const [prevActive, setPrevActive] = useState(active);
  if (prevActive !== active) {
    setPrevActive(active);
    // (scrolling there passes through the steps in between, so wait for it)
    if (pendingMode?.step === active) {
      setStraightMode(pendingMode.straight);
      setPendingMode(null);
    } else {
      setStraightMode(false);
    }
  }

  /*
    Go to a step: its text just inside the top of the view. The steps are spaced so that by
    then the step before has left the view and the car is holding this step's pose.
  */
  const goTo = (stepIndex: number) => {
    const text = textRefs.current[stepIndex];
    if (!text) return;
    const by = text.getBoundingClientRect().top - viewTop(stageRef.current) - 16;
    window.scrollTo({ top: window.scrollY + by, behavior: reduced ? "auto" : "smooth" });
  };

  const chooseMode = (stepIndex: number, straight: boolean) => {
    if (stepIndex === active) {
      setStraightMode(straight);
      return;
    }
    // Go to that step first, so the car shows its wing.
    setPendingMode({ step: stepIndex, straight });
    goTo(stepIndex);
  };

  const step = carSteps[active];

  // Play the active step's wing clip towards the chosen mode.
  useEffect(() => {
    if (!step.aeroToggle) {
      clipValue.current = 0;
      return;
    }
    const target = straightMode ? 1 : 0;
    const from = clipValue.current;
    if (from === target) return;
    const show = (v: number) => {
      clipValue.current = v;
      // any point along the clip: the frame player blends between its eight frames
      if (scrollFrame.current.atPose) frames.current?.clip(step.id, v * (CLIP_FRAMES - 1));
      if (v === 0) frames.current?.frame(scrollFrame.current.index);
    };
    if (reduced) {
      show(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / CLIP_MS);
      const eased = 1 - (1 - p) ** 3;
      show(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [straightMode, step, reduced]);

  // the text column: up to 24rem, and under half the width on a sideways phone so the car gets the rest
  return (
    <div className="split:grid split:grid-cols-[minmax(0,min(24rem,45%))_1fr] split:gap-10">
      {/* the pinned stage: first in the DOM so it sits on top on a phone */}
      <div
        ref={stageRef}
        className="sticky top-14 z-10 -mx-4 h-[46svh] border-b border-line bg-bg sm:-mx-6 split:order-2 split:mx-0 split:h-[calc(100svh-3.5rem)] split:border-b-0"
      >
        <CarFrames ref={frames} />
        {/* the step being read, and every part to jump to: the story's index */}
        <Menu.Root modal={false}>
          {/* a backing of the page colour keeps the label readable where the car runs under it (on a sideways phone the
              car's square fills the stage's height); over plain page it doesn't show */}
          <Menu.Trigger
            aria-label={`Part ${active + 1} of ${carSteps.length}: ${step.title}. Jump to another part`}
            className="label tnum absolute bottom-2 left-1 flex h-11 items-center gap-2.5 rounded-full bg-bg/80 px-3 backdrop-blur-sm hover:bg-surface-2 hover:text-ink data-popup-open:bg-surface-2 data-popup-open:text-ink sm:left-3 split:bottom-5 split:-left-3"
          >
            {String(active + 1).padStart(2, "0")} / {String(carSteps.length).padStart(2, "0")} · {step.title}
            <ChevronUp size={12} className="shrink-0" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" sideOffset={8} align="start" collisionPadding={12} className={MENU_POSITIONER}>
              <Menu.Popup className={`${MENU_POPUP} max-h-[var(--available-height)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain`}>
                <Menu.Group>
                  <Menu.GroupLabel className={MENU_LABEL}>The parts</Menu.GroupLabel>
                  {carSteps.map((s, i) => (
                    <Menu.Item key={s.id} onClick={() => goTo(i)} className={`${MENU_ITEM} ${i === active ? "text-ink" : ""}`}>
                      <span aria-hidden className={menuDot(i === active ? "here" : i < active ? "done" : "ahead")} />
                      <span className="label tnum">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>

      <ol className="relative split:order-1">
        {carSteps.map((s, i) => {
          const on = i === active;
          return (
            <li key={s.id} className="flex min-h-[78svh] items-center py-10 first:pt-14 last:min-h-[90svh]">
              {/* the steps not being read step back to the faint ink, which still reads at 4.5:1 (an opacity fade didn't) */}
              <div
                ref={(el) => {
                  textRefs.current[i] = el;
                }}
              >
                <p className="label tnum">{String(i + 1).padStart(2, "0")}</p>
                <h2 className={`mt-3 font-display text-3xl font-semibold tracking-[-0.01em] transition-colors duration-300 ${on ? "text-ink" : "text-ink-3"}`}>
                  {s.title}
                </h2>
                <p className={`mt-4 leading-relaxed text-pretty transition-colors duration-300 ${on ? "text-ink-2" : "text-ink-3"}`}>
                  <RichText text={s.body} />
                </p>
                {s.aeroToggle && (
                  <Segmented
                    label="Wing mode"
                    value={on && straightMode}
                    onChange={(value) => chooseMode(i, value)}
                    options={[
                      { value: false, label: "Corner Mode" },
                      { value: true, label: "Straight Mode" },
                    ]}
                    // keep a focused toggle clear of the pinned car on a phone
                    className="mt-6 scroll-mt-[calc(46svh+5rem)] scroll-mb-8 split:scroll-mt-24"
                    itemClassName="px-3.5"
                  />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
